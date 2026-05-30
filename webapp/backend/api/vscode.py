import os
import re
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, field_validator

from api.deps import get_current_employee_id
from config import settings
from services.campaign_service import list_user_campaigns
from services.vscode_service import (
    copy_github_prompts,
    generate_workspace,
    get_launch_url,
    save_workspace,
)

router = APIRouter(prefix="/api/vscode")

_CAMPAIGN_ID_RE = re.compile(r"^[A-Za-z0-9_-]+$")


class LaunchRequest(BaseModel):
    campaign_id: str  # Accept ID, not a raw path

    @field_validator("campaign_id")
    @classmethod
    def validate_campaign_id(cls, v: str) -> str:
        if not _CAMPAIGN_ID_RE.match(v):
            raise ValueError("campaign_id must contain only alphanumerics, underscores, or hyphens")
        return v


@router.post("/launch")
def launch_vscode(
    req: LaunchRequest,
    employee_id: str = Depends(get_current_employee_id),
):
    """Launch VS Code for a campaign. Path is resolved server-side from campaign_id."""
    if not settings.workspace_dir:
        raise HTTPException(status_code=500, detail="WORKSPACE_DIR not configured")

    workspace_root = Path(settings.workspace_dir).resolve()
    campaign_dir = (workspace_root / req.campaign_id).resolve()

    # Prevent path traversal — resolved path must be inside workspace root
    if not str(campaign_dir).startswith(str(workspace_root) + os.sep):
        raise HTTPException(status_code=400, detail="Invalid campaign_id")

    if not campaign_dir.is_dir():
        raise HTTPException(status_code=404, detail="Campaign directory not found")

    # Verify the authenticated user owns this campaign
    campaigns = list_user_campaigns(workspace_root, employee_id)
    owned_ids = {c["campaign_id"] for c in campaigns}
    if req.campaign_id not in owned_ids:
        raise HTTPException(status_code=403, detail="Access denied")

    lib_dir = (
        Path(settings.shared_dir) / "lib" / settings.lib_version
        if settings.shared_dir
        else workspace_root / "lib" / settings.lib_version
    )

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
