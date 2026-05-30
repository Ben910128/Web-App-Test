import json
import uuid
from datetime import datetime
from pathlib import Path

import portalocker

STAGES = ["parsing", "reviewing", "analysis", "structure", "done"]


def create_session(employee_id: str, sessions_dir: Path) -> str:
    sessions_dir = Path(sessions_dir)
    sid = str(uuid.uuid4())
    session_dir = sessions_dir / sid
    session_dir.mkdir(parents=True)
    data = {
        "id": sid,
        "employee_id": employee_id,
        "stage": "parsing",
        "chat_history": [],
        "draft": {},
        "created_at": datetime.now().isoformat(),
    }
    (session_dir / "session.json").write_text(json.dumps(data, ensure_ascii=False))
    return sid


def get_session(sid: str, sessions_dir: Path) -> dict:
    sessions_dir = Path(sessions_dir)
    path = sessions_dir / sid / "session.json"
    if not path.exists():
        raise FileNotFoundError(f"Session not found: {sid}")
    return json.loads(path.read_text())


def _update_session(sid: str, sessions_dir: Path, updater) -> None:
    path = Path(sessions_dir) / sid / "session.json"
    with open(path, "r+") as f:
        portalocker.lock(f, portalocker.LOCK_EX)
        data = json.loads(f.read())
        updater(data)
        f.seek(0)
        f.truncate()
        f.write(json.dumps(data, ensure_ascii=False))


def update_stage(sid: str, stage: str, sessions_dir: Path) -> None:
    if stage not in STAGES:
        raise ValueError(f"Invalid stage '{stage}'. Must be one of: {STAGES}")
    _update_session(sid, sessions_dir, lambda d: d.update({"stage": stage}))


def append_chat(sid: str, role: str, content: str, sessions_dir: Path) -> None:
    def _append(data):
        data["chat_history"].append({
            "role": role,
            "content": content,
            "ts": datetime.now().isoformat(),
        })
    _update_session(sid, sessions_dir, _append)


def save_draft(sid: str, draft: dict, sessions_dir: Path) -> None:
    _update_session(sid, sessions_dir, lambda d: d.update({"draft": draft}))


def save_pseudocode(sid: str, content: str, sessions_dir: Path) -> None:
    path = Path(sessions_dir) / sid / "pseudocode.md"
    path.write_text(content, encoding="utf-8")
