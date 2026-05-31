import json
import re
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException

from api.deps import get_current_employee_id
from config import settings
from services.campaign_service import list_user_campaigns

router = APIRouter(prefix="/api")

_CAMPAIGN_ID_RE = re.compile(r"^[A-Za-z0-9_-]+$")


@router.get("/tasks")
def get_tasks(employee_id: str = Depends(get_current_employee_id)):
    """List campaigns for the authenticated user only."""
    workspace = Path(settings.workspace_dir) if settings.workspace_dir else Path("data")
    campaigns = list_user_campaigns(workspace, employee_id)
    return campaigns


@router.patch("/{campaign_id}/hide")
def hide_campaign(
    campaign_id: str,
    employee_id: str = Depends(get_current_employee_id),
):
    """Soft-delete: mark campaign as hidden in metadata.json. Data is preserved."""
    if not _CAMPAIGN_ID_RE.match(campaign_id):
        raise HTTPException(status_code=400, detail="Invalid campaign_id")
    if not settings.workspace_dir:
        raise HTTPException(status_code=500, detail="WORKSPACE_DIR not configured")

    workspace = Path(settings.workspace_dir).resolve()
    campaign_dir = (workspace / campaign_id).resolve()
    if not str(campaign_dir).startswith(str(workspace)):
        raise HTTPException(status_code=400, detail="Invalid campaign_id")

    meta_path = campaign_dir / "metadata.json"
    if not meta_path.exists():
        raise HTTPException(status_code=404, detail="Campaign not found")

    try:
        meta = json.loads(meta_path.read_text())
    except Exception:
        raise HTTPException(status_code=403, detail="Access denied")

    if meta.get("employee_id") != employee_id:
        raise HTTPException(status_code=403, detail="Access denied")

    meta["hidden"] = True
    meta_path.write_text(json.dumps(meta, ensure_ascii=False, indent=2))
    return {"hidden": True, "campaign_id": campaign_id}
