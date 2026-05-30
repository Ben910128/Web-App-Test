import pytest


def test_login_creates_token(tmp_path):
    from services.user_service import login
    token = login("EMP001", users_file=tmp_path / "users.json")
    assert token is not None
    assert len(token) == 32  # secrets.token_hex(16) = 32 hex chars


def test_login_returns_new_token_each_time(tmp_path):
    from services.user_service import login
    users_file = tmp_path / "users.json"
    token1 = login("EMP001", users_file=users_file)
    token2 = login("EMP001", users_file=users_file)
    assert token1 != token2


def test_verify_correct_token(tmp_path):
    from services.user_service import login, verify_token
    users_file = tmp_path / "users.json"
    token = login("EMP001", users_file=users_file)
    assert verify_token("EMP001", token, users_file=users_file) is True


def test_verify_wrong_token(tmp_path):
    from services.user_service import login, verify_token
    users_file = tmp_path / "users.json"
    login("EMP001", users_file=users_file)
    assert verify_token("EMP001", "wrongtoken", users_file=users_file) is False


def test_verify_unknown_user(tmp_path):
    from services.user_service import verify_token
    assert verify_token("NOBODY", "token", users_file=tmp_path / "users.json") is False


def test_multiple_users(tmp_path):
    from services.user_service import login, verify_token
    users_file = tmp_path / "users.json"
    t1 = login("EMP001", users_file=users_file)
    t2 = login("EMP002", users_file=users_file)
    assert verify_token("EMP001", t1, users_file=users_file) is True
    assert verify_token("EMP002", t2, users_file=users_file) is True
    assert verify_token("EMP001", t2, users_file=users_file) is False
