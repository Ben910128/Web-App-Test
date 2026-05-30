from pathlib import Path

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from config import settings
from services.user_service import login, verify_token

router = APIRouter(prefix="/api/auth")


class LoginRequest(BaseModel):
    employee_id: str


class LoginResponse(BaseModel):
    employee_id: str
    token: str


def _users_file() -> Path:
    base = Path(settings.workspace_dir) if settings.workspace_dir else Path("data")
    return base / "users.json"


@router.post("/login", response_model=LoginResponse)
def do_login(req: LoginRequest):
    if not req.employee_id.strip():
        raise HTTPException(status_code=400, detail="employee_id is required")
    token = login(req.employee_id.strip(), users_file=_users_file())
    return LoginResponse(employee_id=req.employee_id.strip(), token=token)
