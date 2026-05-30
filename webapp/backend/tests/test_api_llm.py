import pytest
from fastapi.testclient import TestClient


@pytest.fixture
def client_with_session(tmp_path, monkeypatch):
    monkeypatch.setenv("SHARED_DIR", str(tmp_path / "shared"))
    monkeypatch.setenv("WORKSPACE_DIR", str(tmp_path / "workspace"))
    workspace = tmp_path / "workspace"
    workspace.mkdir()
    import sys
    for k in list(sys.modules.keys()):
        if k in ("config", "main") or k.startswith("api.") or k.startswith("services."):
            del sys.modules[k]
    from main import app
    from services.session_manager import create_session, save_draft
    from services.user_service import login
    from config import settings
    from pathlib import Path

    users_file = workspace / "users.json"
    token = login("EMP001", users_file=users_file)

    sessions_dir = Path(settings.workspace_dir) / "sessions"
    sid = create_session("EMP001", sessions_dir=sessions_dir)
    save_draft(sid, {
        "fields": {"campaign_name": {"value": "test", "field_type": "text"}},
        "sections_summary": {},
    }, sessions_dir=sessions_dir)

    headers = {"Authorization": f"Bearer {token}"}
    return TestClient(app), sid, headers


def test_summarize_endpoint_returns_summary(client_with_session, monkeypatch):
    client, sid, headers = client_with_session
    import services.llm_service as llm
    monkeypatch.setattr(llm, "chat", lambda **kwargs: "This campaign targets VIP customers.")
    resp = client.post(f"/api/llm/sessions/{sid}/summarize", headers=headers)
    assert resp.status_code == 200
    assert "summary" in resp.json()


def test_summarize_rejects_unauthenticated(client_with_session):
    client, sid, _ = client_with_session
    resp = client.post(f"/api/llm/sessions/{sid}/summarize")
    assert resp.status_code == 401


def test_summarize_rejects_wrong_session(client_with_session, monkeypatch, tmp_path):
    client, _, headers = client_with_session
    # Create a session owned by a different user
    import sys
    for k in list(sys.modules.keys()):
        if k in ("config",) or k.startswith("services."):
            del sys.modules[k]
    from services.session_manager import create_session
    from config import settings
    from pathlib import Path
    sessions_dir = Path(settings.workspace_dir) / "sessions"
    other_sid = create_session("EMP999", sessions_dir=sessions_dir)
    resp = client.post(f"/api/llm/sessions/{other_sid}/summarize", headers=headers)
    assert resp.status_code == 403


def test_suggest_tables_endpoint(client_with_session, monkeypatch):
    client, sid, headers = client_with_session
    import services.llm_service as llm
    monkeypatch.setattr(llm, "chat", lambda **kwargs: "Suggested: customer_base, order_detail")
    resp = client.post(f"/api/llm/sessions/{sid}/suggest-tables", headers=headers)
    assert resp.status_code == 200
    assert "suggestion" in resp.json()


def test_save_pseudocode_endpoint(client_with_session):
    client, sid, headers = client_with_session
    resp = client.post(
        f"/api/llm/sessions/{sid}/pseudocode",
        json={"content": "## Step 1\n- Extract data"},
        headers=headers,
    )
    assert resp.status_code == 200
    assert resp.json()["saved"] is True


def test_dictionary_tables_endpoint(client_with_session):
    client, _, headers = client_with_session
    resp = client.get("/api/dictionary/tables?q=test")
    assert resp.status_code == 200
    assert isinstance(resp.json(), list)
