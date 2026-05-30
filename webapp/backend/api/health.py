from pathlib import Path

from fastapi import APIRouter

from config import settings

router = APIRouter(prefix="/api")


@router.get("/health")
def health_check():
    checks = {
        "shared_dir": bool(settings.shared_dir) and Path(settings.shared_dir).exists(),
        "workspace_dir": bool(settings.workspace_dir) and Path(settings.workspace_dir).exists(),
    }
    ok = all(checks.values())
    return {"status": "ok" if ok else "degraded", "checks": checks}
