import pytest
from fastapi.testclient import TestClient
from pathlib import Path


@pytest.fixture
def client_with_session_and_pseudocode(tmp_path, monkeypatch):
    monkeypatch.setenv("SHARED_DIR", str(tmp_path / "shared"))
    monkeypatch.setenv("WORKSPACE_DIR", str(tmp_path / "workspace"))
    workspace = tmp_path / "workspace"
    workspace.mkdir()
    import sys
    for k in list(sys.modules.keys()):
        if k in ("config", "main") or k.startswith("api.") or k.startswith("services."):
            del sys.modules[k]
    from main import app
    from services.session_manager import create_session, save_pseudocode
    from services.campaign_service import create_campaign_directory
    from services.user_service import login
    from config import settings

    users_file = workspace / "users.json"
    token = login("EMP001", users_file=users_file)

    sessions_dir = workspace / "sessions"
    sid = create_session("EMP001", sessions_dir=sessions_dir)
    save_pseudocode(sid, "## Step 1\n- Extract customers", sessions_dir=sessions_dir)

    # Campaign must live INSIDE workspace_dir so the server resolves it correctly
    campaign_dir = workspace / "CAMP_202601_001"
    create_campaign_directory(campaign_dir, employee_id="EMP001",
                              campaign_id="CAMP_202601_001",
                              lib_version="v1.0", prompts_version="v1.0")

    auth_headers = {"Authorization": f"Bearer {token}"}
    return TestClient(app), sid, campaign_dir, auth_headers


def test_generate_skeleton_creates_notebooks(client_with_session_and_pseudocode):
    client, sid, campaign_dir, headers = client_with_session_and_pseudocode
    resp = client.post(
        f"/api/notebook/sessions/{sid}/generate",
        json={
            "campaign_id": "CAMP_202601_001",
            "file_list": ["11_stg_customer.ipynb"],
        },
        headers=headers,
    )
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["notebooks_generated"] == 3  # 00_init + 11_stg + 99_master
    assert (campaign_dir / "Prg" / "00_init.ipynb").exists()
    assert (campaign_dir / "Prg" / "11_stg_customer.ipynb").exists()
    assert "launch_url" in body


def test_generate_skeleton_rejects_unauthenticated(client_with_session_and_pseudocode):
    client, sid, _, _ = client_with_session_and_pseudocode
    resp = client.post(
        f"/api/notebook/sessions/{sid}/generate",
        json={"campaign_id": "CAMP_202601_001", "file_list": ["11_stg_customer.ipynb"]},
    )
    assert resp.status_code == 401


def test_generate_skeleton_rejects_invalid_filename(client_with_session_and_pseudocode):
    client, sid, _, headers = client_with_session_and_pseudocode
    resp = client.post(
        f"/api/notebook/sessions/{sid}/generate",
        json={"campaign_id": "CAMP_202601_001", "file_list": ["../../evil.ipynb"]},
        headers=headers,
    )
    assert resp.status_code == 422


def test_generate_skeleton_rejects_path_traversal_campaign(client_with_session_and_pseudocode):
    client, sid, _, headers = client_with_session_and_pseudocode
    resp = client.post(
        f"/api/notebook/sessions/{sid}/generate",
        json={"campaign_id": "../../../etc", "file_list": ["11_stg_x.ipynb"]},
        headers=headers,
    )
    assert resp.status_code == 422  # field_validator rejects non-alphanumeric
