import json
import secrets
from pathlib import Path

import portalocker


def login(employee_id: str, users_file: Path) -> str:
    users_file = Path(users_file)
    users_file.parent.mkdir(parents=True, exist_ok=True)
    token = secrets.token_hex(16)
    with open(users_file, "a+") as f:
        portalocker.lock(f, portalocker.LOCK_EX)
        f.seek(0)
        data = json.loads(f.read() or "{}")
        data[employee_id] = {"token": token}
        f.seek(0)
        f.truncate()
        f.write(json.dumps(data))
    return token


def verify_token(employee_id: str, token: str, users_file: Path) -> bool:
    users_file = Path(users_file)
    if not users_file.exists():
        return False
    with open(users_file, "r") as f:
        data = json.loads(f.read() or "{}")
    return data.get(employee_id, {}).get("token") == token
