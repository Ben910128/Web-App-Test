# api/notebook.py
import json
from pathlib import Path
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from config import settings
from services.session_manager import get_session
from services.notebook_generator import generate_skeleton
from services.vscode_service import generate_workspace, save_workspace, copy_github_prompts, get_launch_url

router = APIRouter(prefix="/api/notebook")

def _sessions_dir():
    base = Path(settings.workspace_dir) if settings.workspace_dir else Path("data")
    return base / "sessions"

class StructureConfirmRequest(BaseModel):
    file_list: list[str]
    campaign_dir: str

@router.post("/sessions/{session_id}/generate")
def generate_notebook_skeleton(session_id: str, req: StructureConfirmRequest):
    try:
        session = get_session(session_id, sessions_dir=_sessions_dir())
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Session not found")

    pseudo_path = _sessions_dir() / session_id / "pseudocode.md"
    pseudocode = pseudo_path.read_text(encoding="utf-8") if pseudo_path.exists() else ""

    campaign_dir = Path(req.campaign_dir)
    if not campaign_dir.exists():
        raise HTTPException(status_code=404, detail="Campaign directory not found")

    prg_dir = campaign_dir / "Prg"
    generate_skeleton(
        pseudocode=pseudocode,
        output_dir=prg_dir,
        file_list=req.file_list,
    )

    # Copy pseudocode.md to Prg/
    if pseudocode:
        (prg_dir / "pseudocode.md").write_text(pseudocode, encoding="utf-8")

    # Generate VS Code workspace
    lib_dir = Path(settings.shared_dir) / "lib" / settings.lib_version if settings.shared_dir else campaign_dir / "../lib/v1.0"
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
