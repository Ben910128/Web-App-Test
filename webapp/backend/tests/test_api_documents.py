import io
import json
import pytest
from pathlib import Path
from fastapi.testclient import TestClient
from docx import Document as DocxDocument


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("SHARED_DIR", str(tmp_path / "shared"))
    monkeypatch.setenv("WORKSPACE_DIR", str(tmp_path / "workspace"))
    (tmp_path / "workspace").mkdir()
    import sys
    for k in list(sys.modules.keys()):
        if k in ("config", "main") or k.startswith("api.") or k.startswith("services."):
            del sys.modules[k]
    from main import app
    return TestClient(app)


@pytest.fixture
def sample_docx_bytes(tmp_path):
    doc = DocxDocument()
    doc.add_paragraph("业务逻辑")
    t = doc.add_table(rows=2, cols=2)
    t.cell(0, 0).text = "字段"
    t.cell(0, 1).text = "值"
    t.cell(1, 0).text = "名称"
    t.cell(1, 1).text = "测试活动"
    path = tmp_path / "test.docx"
    doc.save(str(path))
    return path.read_bytes()


def test_upload_document_returns_session_id(client, sample_docx_bytes):
    resp = client.post(
        "/api/documents/upload",
        files={"file": ("test.docx", sample_docx_bytes, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")},
        data={"employee_id": "EMP001"},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert "session_id" in body
    assert body["employee_id"] == "EMP001"


def test_upload_document_returns_parsed_fields(client, sample_docx_bytes):
    resp = client.post(
        "/api/documents/upload",
        files={"file": ("test.docx", sample_docx_bytes, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")},
        data={"employee_id": "EMP001"},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert "sections" in body or "fields" in body


def test_update_field(client, sample_docx_bytes):
    upload = client.post(
        "/api/documents/upload",
        files={"file": ("test.docx", sample_docx_bytes, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")},
        data={"employee_id": "EMP001"},
    )
    sid = upload.json()["session_id"]
    resp = client.patch(
        f"/api/documents/sessions/{sid}/fields/campaign_name",
        json={"value": "新活动名称"},
    )
    assert resp.status_code == 200


def test_confirm_parsed(client, sample_docx_bytes, tmp_path):
    upload = client.post(
        "/api/documents/upload",
        files={"file": ("test.docx", sample_docx_bytes, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")},
        data={"employee_id": "EMP001"},
    )
    sid = upload.json()["session_id"]
    resp = client.post(f"/api/documents/sessions/{sid}/confirm")
    assert resp.status_code == 200
    body = resp.json()
    assert "campaign_id" in body


def test_confirm_saves_docx_with_original_filename(client, sample_docx_bytes, monkeypatch):
    import os
    workspace = os.environ.get("WORKSPACE_DIR", "data")
    uploaded_name = "活动需求_v2.docx"

    upload = client.post(
        "/api/documents/upload",
        files={"file": (uploaded_name, sample_docx_bytes, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")},
        data={"employee_id": "EMP001"},
    )
    assert upload.status_code == 200
    sid = upload.json()["session_id"]

    confirm = client.post(f"/api/documents/sessions/{sid}/confirm")
    assert confirm.status_code == 200
    campaign_id = confirm.json()["campaign_id"]

    # Must keep the original filename, not rename to original.docx
    docx_path = Path(workspace) / campaign_id / "Doc" / uploaded_name
    assert docx_path.exists(), f"Expected {uploaded_name} in Doc/, not found"
    assert docx_path.stat().st_size > 0
    assert not (Path(workspace) / campaign_id / "Doc" / "original.docx").exists()


def test_confirm_saves_parsed_json_to_doc_folder(client, sample_docx_bytes, monkeypatch):
    import os
    workspace = os.environ.get("WORKSPACE_DIR", "data")

    upload = client.post(
        "/api/documents/upload",
        files={"file": ("test.docx", sample_docx_bytes, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")},
        data={"employee_id": "EMP001"},
    )
    sid = upload.json()["session_id"]
    confirm = client.post(f"/api/documents/sessions/{sid}/confirm")
    campaign_id = confirm.json()["campaign_id"]

    parsed_path = Path(workspace) / campaign_id / "Doc" / "parsed.json"
    assert parsed_path.exists()
    data = json.loads(parsed_path.read_text())
    assert data["campaign_id"] == campaign_id
