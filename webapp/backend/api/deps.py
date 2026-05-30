"""Shared FastAPI dependencies for authentication."""
from pathlib import Path

from fastapi import Header, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from config import settings
from services.user_service import verify_token

_bearer = HTTPBearer(auto_error=False)


def _users_file() -> Path:
    base = Path(settings.workspace_dir) if settings.workspace_dir else Path("data")
    return base / "users.json"


def get_current_employee_id(
    authorization: str = Header(default=None),
) -> str:
    """Extract and verify Bearer token from Authorization header.

    Returns the authenticated employee_id. Raises 401 on missing/invalid token.
    """
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid Authorization header")
    token = authorization.removeprefix("Bearer ").strip()
    if not token:
        raise HTTPException(status_code=401, detail="Missing token")

    users_file = _users_file()
    if not users_file.exists():
        raise HTTPException(status_code=401, detail="No users registered")

    import json
    data = json.loads(users_file.read_text())
    for emp_id, info in data.items():
        if info.get("token") == token:
            return emp_id

    raise HTTPException(status_code=401, detail="Invalid token")
