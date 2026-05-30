import json
import pytest
from pathlib import Path


def test_create_session_returns_id(tmp_path):
    from services.session_manager import create_session
    sid = create_session("EMP001", sessions_dir=tmp_path)
    assert sid is not None
    assert len(sid) > 0


def test_create_session_writes_file(tmp_path):
    from services.session_manager import create_session
    sid = create_session("EMP001", sessions_dir=tmp_path)
    assert (tmp_path / sid / "session.json").exists()


def test_get_session_returns_data(tmp_path):
    from services.session_manager import create_session, get_session
    sid = create_session("EMP001", sessions_dir=tmp_path)
    session = get_session(sid, sessions_dir=tmp_path)
    assert session["employee_id"] == "EMP001"
    assert session["stage"] == "parsing"
    assert session["chat_history"] == []


def test_update_stage(tmp_path):
    from services.session_manager import create_session, update_stage, get_session
    sid = create_session("EMP001", sessions_dir=tmp_path)
    update_stage(sid, "reviewing", sessions_dir=tmp_path)
    session = get_session(sid, sessions_dir=tmp_path)
    assert session["stage"] == "reviewing"


def test_update_invalid_stage_raises(tmp_path):
    from services.session_manager import create_session, update_stage
    sid = create_session("EMP001", sessions_dir=tmp_path)
    with pytest.raises(ValueError):
        update_stage(sid, "bad_stage", sessions_dir=tmp_path)


def test_append_chat(tmp_path):
    from services.session_manager import create_session, append_chat, get_session
    sid = create_session("EMP001", sessions_dir=tmp_path)
    append_chat(sid, role="user", content="hello", sessions_dir=tmp_path)
    session = get_session(sid, sessions_dir=tmp_path)
    assert len(session["chat_history"]) == 1
    assert session["chat_history"][0]["role"] == "user"
    assert session["chat_history"][0]["content"] == "hello"


def test_append_multiple_chat_messages(tmp_path):
    from services.session_manager import create_session, append_chat, get_session
    sid = create_session("EMP001", sessions_dir=tmp_path)
    append_chat(sid, role="user", content="q1", sessions_dir=tmp_path)
    append_chat(sid, role="assistant", content="a1", sessions_dir=tmp_path)
    session = get_session(sid, sessions_dir=tmp_path)
    assert len(session["chat_history"]) == 2
    assert session["chat_history"][1]["role"] == "assistant"


def test_save_and_get_draft(tmp_path):
    from services.session_manager import create_session, save_draft, get_session
    sid = create_session("EMP001", sessions_dir=tmp_path)
    draft = {"fields": {"campaign_name": {"value": "test", "field_type": "text"}}}
    save_draft(sid, draft, sessions_dir=tmp_path)
    session = get_session(sid, sessions_dir=tmp_path)
    assert session["draft"] == draft


def test_save_pseudocode(tmp_path):
    from services.session_manager import create_session, save_pseudocode
    sid = create_session("EMP001", sessions_dir=tmp_path)
    save_pseudocode(sid, "## Step 1\n- do something", sessions_dir=tmp_path)
    pseudo_path = tmp_path / sid / "pseudocode.md"
    assert pseudo_path.exists()
    assert pseudo_path.read_text() == "## Step 1\n- do something"


def test_get_nonexistent_session_raises(tmp_path):
    from services.session_manager import get_session
    with pytest.raises(FileNotFoundError):
        get_session("nonexistent-id", sessions_dir=tmp_path)
