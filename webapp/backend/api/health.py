from pathlib import Path

from fastapi import APIRouter

from config import settings
from services.dict_service import _instance as dict_instance

router = APIRouter(prefix="/api")


def _ping_llm() -> bool:
    if not settings.llm_api_url:
        return False
    try:
        import requests
        resp = requests.post(
            settings.llm_api_url,
            json={"model": "deepseek-chat", "messages": [{"role": "user", "content": "hi"}], "max_tokens": 1},
            headers={"Authorization": f"Bearer {settings.llm_api_key}", "Content-Type": "application/json"},
            timeout=5.0,
        )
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
