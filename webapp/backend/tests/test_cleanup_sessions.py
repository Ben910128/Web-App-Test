import json
from datetime import datetime, timedelta
from pathlib import Path
import pytest


def _make_session(sessions_dir: Path, sid: str, created_at: datetime):
    d = sessions_dir / sid
    d.mkdir()
    (d / "session.json").write_text(json.dumps({
        "id": sid,
        "employee_id": "EMP001",
        "stage": "done",
        "chat_history": [],
        "created_at": created_at.isoformat(),
    }))
    return d


def test_cleanup_archives_old_sessions(tmp_path):
    from scripts.cleanup_sessions import cleanup_sessions
    sessions = tmp_path / "sessions"
    archive = tmp_path / "archive"
    sessions.mkdir()

    old_date = datetime.now() - timedelta(days=200)
    recent_date = datetime.now() - timedelta(days=10)

    _make_session(sessions, "old-session", old_date)
    _make_session(sessions, "recent-session", recent_date)

    result = cleanup_sessions(sessions, archive)
    assert "old-session" in result["archived"]
    assert "recent-session" not in result["archived"]
    assert not (sessions / "old-session").exists()
    assert (sessions / "recent-session").exists()


def test_cleanup_dry_run_does_not_delete(tmp_path):
    from scripts.cleanup_sessions import cleanup_sessions
    sessions = tmp_path / "sessions"
    archive = tmp_path / "archive"
    sessions.mkdir()
    old_date = datetime.now() - timedelta(days=200)
    _make_session(sessions, "old-session", old_date)

    result = cleanup_sessions(sessions, archive, dry_run=True)
    assert "old-session" in result["archived"]
    assert (sessions / "old-session").exists()  # not actually deleted
    assert result["dry_run"] is True
