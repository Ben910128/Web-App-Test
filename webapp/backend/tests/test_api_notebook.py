import json
import pytest
from fastapi.testclient import TestClient
from pathlib import Path


@pytest.fixture
def client_with_session_and_pseudocode(tmp_path, monkeypatch):
    monkeypatch.setenv("SHARED_DIR", str(tmp_path / "shared"))
    monkeypatch.setenv("WORKSPACE_DIR", str(tmp_path / "workspace"))
    (tmp_path / "workspace").mkdir()
    import sys
    for k in list(sys.modules.keys()):
        if k in ("config", "main") or k.startswith("api.") or k.startswith("services."):
            del sys.modules[k]
    from main import app
    from services.session_manager import create_session, save_pseudocode
    from services.campaign_service import create_campaign_directory
    from config import settings
    from pathlib import Path
    sessions_dir = Path(settings.workspace_dir) / "sessions"
    sid = create_session("EMP001", sessions_dir=sessions_dir)
    save_pseudocode(sid, "## Step 1\n- Extract customers", sessions_dir=sessions_dir)
    campaign_dir = tmp_path / "CAMP_202601_001"
    create_campaign_directory(campaign_dir, employee_id="EMP001",
                              campaign_id="CAMP_202601_001",
                              lib_version="v1.0", prompts_version="v1.0")
    return TestClient(app), sid, campaign_dir


def test_generate_skeleton_creates_notebooks(client_with_session_and_pseudocode):
    client, sid, campaign_dir = client_with_session_and_pseudocode
    resp = client.post(
        f"/api/notebook/sessions/{sid}/generate",
        json={
            "file_list": ["11_stg_customer.ipynb"],
            "campaign_dir": str(campaign_dir),
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["notebooks_generated"] == 3  # 00_init + 11_stg + 99_master
    assert (campaign_dir / "Prg" / "00_init.ipynb").exists()
    assert (campaign_dir / "Prg" / "11_stg_customer.ipynb").exists()
    assert "launch_url" in body
