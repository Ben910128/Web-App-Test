from pathlib import Path

from fastapi import APIRouter

from config import settings
from services.dict_service import _instance as dict_instance

router = APIRouter(prefix="/api")


def _ping_llm() -> bool:
    if not settings.llm_api_url:
        return False
    try:
        import httpx
        resp = httpx.get(settings.llm_api_url.replace("/chat/completions", "/models"),
                         timeout=3.0, headers={"Authorization": f"Bearer {settings.llm_api_key}"})
        return resp.status_code < 500
    except Exception:
        return False


@router.get("/health")
def health_check():
    checks = {
        "shared_dir": bool(settings.shared_dir) and Path(settings.shared_dir).exists(),
        "workspace_dir": bool(settings.workspace_dir) and Path(settings.workspace_dir).exists(),
        "llm_api": _ping_llm(),
        "data_dictionary": dict_instance.is_loaded(),
    }
    ok = all(checks.values())
    return {"status": "ok" if ok else "degraded", "checks": checks}
