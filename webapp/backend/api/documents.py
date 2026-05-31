import json
import re
import shutil
import tempfile
from pathlib import Path

from fastapi import APIRouter, Depends, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel

from api.deps import get_current_employee_id

from config import settings
from word_config.field_map import FIELD_MAP
from word_config.headings import HEADING_KEYWORDS, RICH_TEXT_SECTIONS
from services.campaign_service import (
    create_campaign_directory,
    list_user_campaigns,
    make_campaign_id,
)
from services.session_manager import (
    create_session,
    get_session,
    save_draft,
    update_stage,
)
from services.word_parser import extract_all_fields, parse_rich_text_section, split_by_headings

router = APIRouter(prefix="/api/documents")


def _sessions_dir() -> Path:
    base = Path(settings.workspace_dir) if settings.workspace_dir else Path("data")
    return base / "sessions"


def _workspace_dir() -> Path:
    return Path(settings.workspace_dir) if settings.workspace_dir else Path("data")


class FieldUpdateRequest(BaseModel):
    value: object


@router.post("/upload")
async def upload_document(
    file: UploadFile,
    employee_id: str = Form(...),
):
    if not file.filename or not file.filename.endswith(".docx"):
        raise HTTPException(status_code=400, detail="Only .docx files are supported")

    content = await file.read()

    # Save to temp file for parsing
    with tempfile.NamedTemporaryFile(suffix=".docx", delete=False) as tmp:
        tmp.write(content)
        tmp_path = Path(tmp.name)

    try:
        sections, doc = split_by_headings(str(tmp_path), HEADING_KEYWORDS)
        fields, parse_errors = extract_all_fields(doc, sections, FIELD_MAP)
        # Parse rich text sections (business rules, output requirements, etc.)
        rich_text = {}
        for section_name, cfg in RICH_TEXT_SECTIONS.items():
            try:
                blocks = parse_rich_text_section(
                    doc, doc.element.body,
                    start_keyword=cfg["start"],
                    end_keyword=cfg.get("end"),
                )
                if blocks:
                    rich_text[section_name] = blocks
            except Exception:
                pass
    finally:
        tmp_path.unlink(missing_ok=True)

    # Fill in empty entries for every known FIELD_MAP key that wasn't extracted,
    # so the review form always shows the complete list of fields.
    for field_name in FIELD_MAP:
        if field_name not in fields:
            fields[field_name] = {
                "field_type": "text",
                "original_value": None,
                "confirmed_value": None,
                "is_corrected": False,
            }

    sections_summary = {k: f"{len(v)} table(s)" for k, v in sections.items()}

    sid = create_session(employee_id, sessions_dir=_sessions_dir())

    # Persist original .docx in session dir using its original filename
    safe_filename = Path(file.filename).name  # strip any directory components
    (_sessions_dir() / sid / safe_filename).write_bytes(content)

    draft = {
        "fields": fields,
        "sections_summary": sections_summary,
        "parse_errors": parse_errors,
        "filename": file.filename,
        "rich_text": rich_text,
    }
    save_draft(sid, draft, sessions_dir=_sessions_dir())

    return {
        "session_id": sid,
        "employee_id": employee_id,
        "sections": sections_summary,
        "fields": fields,
        "parse_errors": parse_errors,
        "rich_text": rich_text,
    }


@router.patch("/sessions/{session_id}/fields/{field_name}")
def update_field(session_id: str, field_name: str, body: FieldUpdateRequest):
    try:
        session = get_session(session_id, sessions_dir=_sessions_dir())
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Session not found")

    draft = session.get("draft", {})
    fields = draft.get("fields", {})
    if field_name not in fields:
        fields[field_name] = {"field_type": "text", "original_value": None, "is_corrected": True}
    fields[field_name]["confirmed_value"] = body.value
    fields[field_name]["is_corrected"] = True
    draft["fields"] = fields
    save_draft(session_id, draft, sessions_dir=_sessions_dir())
    return {"session_id": session_id, "field_name": field_name, "updated": True}


@router.post("/sessions/{session_id}/confirm")
def confirm_parsed(session_id: str):
    try:
        session = get_session(session_id, sessions_dir=_sessions_dir())
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Session not found")

    employee_id = session["employee_id"]

    # Determine next sequence number by scanning disk (not filtered list),
    # so hidden campaigns don't cause sequence collisions.
    import re as _re
    from datetime import datetime as _dt
    month = _dt.now().strftime("%Y%m")
    workspace = _workspace_dir()
    existing_seqs = []
    if workspace.exists():
        for d in workspace.iterdir():
            if d.is_dir():
                m = _re.match(rf"CAMP_{month}_(\d+)", d.name)
                if m:
                    existing_seqs.append(int(m.group(1)))
    seq = max(existing_seqs, default=0) + 1
    campaign_id = make_campaign_id(seq)
    campaign_dir = workspace / campaign_id

    meta = create_campaign_directory(
        campaign_dir,
        employee_id=employee_id,
        campaign_id=campaign_id,
        lib_version=settings.lib_version,
        prompts_version=settings.prompts_version,
    )

    draft = session.get("draft", {})

    # Copy original .docx to Doc/ keeping the original filename
    original_filename = draft.get("filename", "original.docx")
    src_docx = _sessions_dir() / session_id / Path(original_filename).name
    if src_docx.exists():
        shutil.copy2(src_docx, campaign_dir / "Doc" / src_docx.name)

    # Write parsed.json to Prg/
    parsed_data = {
        "campaign_id": campaign_id,
        "employee_id": employee_id,
        "fields": draft.get("fields", {}),
        "sections_summary": draft.get("sections_summary", {}),
        "parse_errors": draft.get("parse_errors", []),
        "rich_text": draft.get("rich_text", {}),
    }
    (campaign_dir / "Prg" / "parsed.json").write_text(
        json.dumps(parsed_data, ensure_ascii=False, indent=2)
    )

    update_stage(session_id, "reviewing", sessions_dir=_sessions_dir())

    # Persist session_id in metadata.json so the review page can resume analysis
    meta["session_id"] = session_id
    (campaign_dir / "metadata.json").write_text(
        json.dumps(meta, ensure_ascii=False, indent=2)
    )

    return {
        "campaign_id": campaign_id,
        "campaign_dir": str(campaign_dir),
        "session_id": session_id,
    }


_CAMPAIGN_ID_RE = re.compile(r"^[A-Za-z0-9_-]+$")


def _resolve_campaign(campaign_id: str, employee_id: str) -> Path:
    """Resolve and validate a campaign directory, checking ownership."""
    if not _CAMPAIGN_ID_RE.match(campaign_id):
        raise HTTPException(status_code=400, detail="Invalid campaign_id")
    if not settings.workspace_dir:
        raise HTTPException(status_code=500, detail="WORKSPACE_DIR not configured")
    workspace = Path(settings.workspace_dir).resolve()
    campaign_dir = (workspace / campaign_id).resolve()
    if not str(campaign_dir).startswith(str(workspace)):
        raise HTTPException(status_code=400, detail="Invalid campaign_id")
    if not campaign_dir.is_dir():
        raise HTTPException(status_code=404, detail="Campaign not found")
    # Ownership check via metadata.json
    # Fail closed: metadata.json must exist and match the caller
    meta_path = campaign_dir / "metadata.json"
    if not meta_path.exists():
        raise HTTPException(status_code=403, detail="Access denied")
    try:
        meta = json.loads(meta_path.read_text())
    except (OSError, json.JSONDecodeError):
        raise HTTPException(status_code=403, detail="Access denied")
    if meta.get("employee_id") != employee_id:
        raise HTTPException(status_code=403, detail="Access denied")
    return campaign_dir


class CampaignFieldsUpdate(BaseModel):
    fields: dict


def _find_parsed_json(campaign_dir: Path) -> "Path | None":
    """Locate parsed.json: check Prg/ first, fall back to Doc/ for legacy campaigns."""
    for subdir in ("Prg", "Doc"):
        p = campaign_dir / subdir / "parsed.json"
        if p.exists():
            return p
    return None


@router.patch("/campaigns/{campaign_id}/parsed")
def update_campaign_parsed(
    campaign_id: str,
    body: CampaignFieldsUpdate,
    employee_id: str = Depends(get_current_employee_id),
):
    """Overwrite the fields in parsed.json. Always writes to Prg/; migrates from Doc/ if needed."""
    campaign_dir = _resolve_campaign(campaign_id, employee_id)
    prg_path = campaign_dir / "Prg" / "parsed.json"
    existing = _find_parsed_json(campaign_dir)

    if existing is None:
        raise HTTPException(status_code=404, detail="parsed.json not found")

    data = json.loads(existing.read_text(encoding="utf-8"))
    data["fields"] = body.fields

    # Always write to Prg/ going forward (migrate legacy Doc/ silently)
    prg_path.parent.mkdir(parents=True, exist_ok=True)
    prg_path.write_text(json.dumps(data, ensure_ascii=False, indent=2))
    return {"saved": True}


@router.get("/campaigns/{campaign_id}/parsed")
def get_campaign_parsed(
    campaign_id: str,
    employee_id: str = Depends(get_current_employee_id),
):
    """Return parsed.json plus session_id from metadata for an existing campaign."""
    campaign_dir = _resolve_campaign(campaign_id, employee_id)
    parsed_path = _find_parsed_json(campaign_dir)
    if parsed_path is None:
        raise HTTPException(status_code=404, detail="parsed.json not found")
    data = json.loads(parsed_path.read_text(encoding="utf-8"))
    # Attach session_id so the frontend can navigate to the analysis page
    try:
        meta = json.loads((campaign_dir / "metadata.json").read_text())
        data["session_id"] = meta.get("session_id", "")
    except (OSError, json.JSONDecodeError):
        data["session_id"] = ""
    return data


@router.get("/campaigns/{campaign_id}/docx")
def get_campaign_docx(
    campaign_id: str,
    employee_id: str = Depends(get_current_employee_id),
):
    """Serve the original Word document from Doc/."""
    campaign_dir = _resolve_campaign(campaign_id, employee_id)
    doc_dir = campaign_dir / "Doc"
    docx_files = list(doc_dir.glob("*.docx"))
    if not docx_files:
        raise HTTPException(status_code=404, detail="No Word document found in Doc/")
    # Return the first .docx (there should only be one)
    docx_path = docx_files[0]
    return FileResponse(
        path=str(docx_path),
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        filename=docx_path.name,
    )
