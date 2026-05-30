import os
import re
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, field_validator

from api.deps import get_current_employee_id
from config import settings
from services.campaign_service import list_user_campaigns
from services.notebook_generator import generate_skeleton
from services.session_manager import get_session
from services.vscode_service import (
    copy_github_prompts,
    generate_workspace,
    get_launch_url,
    save_workspace,
)

router = APIRouter(prefix="/api/notebook")

_CAMPAIGN_ID_RE = re.compile(r"^[A-Za-z0-9_-]+$")
_NOTEBOOK_FILE_RE = re.compile(r"^[A-Za-z0-9_.-]+\.ipynb$")


def _sessions_dir() -> Path:
    base = Path(settings.workspace_dir) if settings.workspace_dir else Path("data")
    return base / "sessions"


class StructureConfirmRequest(BaseModel):
    campaign_id: str  # resolved server-side; never accept raw paths from client
    file_list: list[str]

    @field_validator("campaign_id")
    @classmethod
    def validate_campaign_id(cls, v: str) -> str:
        if not _CAMPAIGN_ID_RE.match(v):
            raise ValueError("campaign_id must contain only alphanumerics, underscores, or hyphens")
        return v

    @field_validator("file_list")
    @classmethod
    def validate_file_list(cls, files: list) -> list:
        for f in files:
            if not _NOTEBOOK_FILE_RE.match(f) or ".." in f or "/" in f or "\\" in f:
                raise ValueError(f"Invalid notebook filename: {f!r}")
        return files


@router.post("/sessions/{session_id}/generate")
def generate_notebook_skeleton(
    session_id: str,
    req: StructureConfirmRequest,
    employee_id: str = Depends(get_current_employee_id),
):
    # Verify session exists and belongs to caller
    try:
        session = get_session(session_id, sessions_dir=_sessions_dir())
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Session not found")
    if session.get("employee_id") != employee_id:
        raise HTTPException(status_code=403, detail="Access denied")

    # Resolve campaign_dir server-side and prevent path traversal
    if not settings.workspace_dir:
        raise HTTPException(status_code=500, detail="WORKSPACE_DIR not configured")
    workspace_root = Path(settings.workspace_dir).resolve()
    campaign_dir = (workspace_root / req.campaign_id).resolve()
    if not str(campaign_dir).startswith(str(workspace_root) + os.sep):
        raise HTTPException(status_code=400, detail="Invalid campaign_id")
    if not campaign_dir.is_dir():
        raise HTTPException(status_code=404, detail="Campaign directory not found")

    # Verify caller owns this campaign
    owned = {c["campaign_id"] for c in list_user_campaigns(workspace_root, employee_id)}
    if req.campaign_id not in owned:
        raise HTTPException(status_code=403, detail="Access denied")

    pseudo_path = _sessions_dir() / session_id / "pseudocode.md"
    pseudocode = pseudo_path.read_text(encoding="utf-8") if pseudo_path.exists() else ""

    prg_dir = campaign_dir / "Prg"
    generate_skeleton(pseudocode=pseudocode, output_dir=prg_dir, file_list=req.file_list)

    if pseudocode:
        (prg_dir / "pseudocode.md").write_text(pseudocode, encoding="utf-8")

    lib_dir = (
        Path(settings.shared_dir) / "lib" / settings.lib_version
        if settings.shared_dir
        else workspace_root / "lib" / settings.lib_version
    )
    ws = generate_workspace(str(campaign_dir), str(lib_dir))
    ws_path = save_workspace(ws, campaign_dir)

    if settings.shared_dir:
        copy_github_prompts(settings.shared_dir, campaign_dir, settings.prompts_version)

    launch_url = get_launch_url(str(ws_path))

    return {
        "session_id": session_id,
        "notebooks_generated": len(req.file_list) + 2,
        "prg_dir": str(prg_dir),
        "launch_url": launch_url,
    }
