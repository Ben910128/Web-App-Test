import json
import tempfile
from pathlib import Path

from fastapi import APIRouter, Form, HTTPException, UploadFile
from pydantic import BaseModel

from config import settings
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
from services.word_parser import split_by_headings

router = APIRouter(prefix="/api/documents")

# Heading keywords for section detection. ⚠ Placeholder — confirm with business.
HEADING_KEYWORDS = ["业务逻辑", "目标人群", "活动规则", "数据要求"]

# Field map: {name: (section, table_idx, row_idx, col_idx)}. ⚠ Placeholder — confirm with business.
FIELD_MAP: dict = {}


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
    finally:
        tmp_path.unlink(missing_ok=True)

    # Store raw sections as text summary for display
    sections_summary = {k: f"{len(v)} table(s)" for k, v in sections.items()}

    sid = create_session(employee_id, sessions_dir=_sessions_dir())

    # Save docx content and parsed summary to draft
    draft = {
        "fields": {},
        "sections_summary": sections_summary,
        "parse_errors": [],
        "filename": file.filename,
    }
    save_draft(sid, draft, sessions_dir=_sessions_dir())

    return {
        "session_id": sid,
        "employee_id": employee_id,
        "sections": sections_summary,
        "fields": {},
        "parse_errors": [],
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

    # Determine next sequence number by counting existing campaigns
    existing = list_user_campaigns(_workspace_dir(), employee_id)
    seq = len(existing) + 1
    campaign_id = make_campaign_id(seq)
    campaign_dir = _workspace_dir() / campaign_id

    meta = create_campaign_directory(
        campaign_dir,
        employee_id=employee_id,
        campaign_id=campaign_id,
        lib_version=settings.lib_version,
        prompts_version=settings.prompts_version,
    )

    # Write parsed.json to Doc/
    draft = session.get("draft", {})
    parsed_data = {
        "campaign_id": campaign_id,
        "employee_id": employee_id,
        "fields": draft.get("fields", {}),
        "sections_summary": draft.get("sections_summary", {}),
        "parse_errors": draft.get("parse_errors", []),
    }
    (campaign_dir / "Doc" / "parsed.json").write_text(
        json.dumps(parsed_data, ensure_ascii=False, indent=2)
    )

    update_stage(session_id, "reviewing", sessions_dir=_sessions_dir())

    return {
        "campaign_id": campaign_id,
        "campaign_dir": str(campaign_dir),
        "session_id": session_id,
    }
