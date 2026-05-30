from pathlib import Path

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from config import settings
from services.vscode_service import (
    copy_github_prompts,
    generate_workspace,
    get_launch_url,
    save_workspace,
)

router = APIRouter(prefix="/api/vscode")


class LaunchRequest(BaseModel):
    campaign_dir: str


@router.post("/launch")
def launch_vscode(req: LaunchRequest):
    campaign_dir = Path(req.campaign_dir)
    if not campaign_dir.exists():
        raise HTTPException(status_code=404, detail="Campaign directory not found")

    lib_dir = Path(settings.shared_dir) / "lib" / settings.lib_version if settings.shared_dir else campaign_dir / "../lib/v1.0"

    ws = generate_workspace(str(campaign_dir), str(lib_dir))
    ws_path = save_workspace(ws, campaign_dir)

    if settings.shared_dir:
        copy_github_prompts(
            shared_dir=settings.shared_dir,
            campaign_dir=campaign_dir,
            prompts_version=settings.prompts_version,
        )

    url = get_launch_url(str(ws_path))
    return {"launch_url": url, "workspace_path": str(ws_path)}
