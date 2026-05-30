from pathlib import Path

from fastapi import APIRouter, Query

from config import settings
from services.campaign_service import list_user_campaigns

router = APIRouter(prefix="/api")


@router.get("/tasks")
def get_tasks(employee_id: str = Query(...)):
    workspace = Path(settings.workspace_dir) if settings.workspace_dir else Path("data")
    campaigns = list_user_campaigns(workspace, employee_id)
    return campaigns
