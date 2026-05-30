import sys
import pytest


def test_config_loads_env(monkeypatch):
    monkeypatch.setenv("SHARED_DIR", "/fake/shared")
    monkeypatch.setenv("WORKSPACE_DIR", "/fake/workspace")
    for key in list(sys.modules.keys()):
        if key == "config" or key.startswith("config."):
            del sys.modules[key]
    from config import settings
    assert settings.shared_dir == "/fake/shared"
    assert settings.workspace_dir == "/fake/workspace"


def test_config_defaults(monkeypatch):
    monkeypatch.setenv("SHARED_DIR", "/s")
    monkeypatch.setenv("WORKSPACE_DIR", "/w")
    for key in list(sys.modules.keys()):
        if key == "config" or key.startswith("config."):
            del sys.modules[key]
    from config import settings
    assert settings.port == 8000
    assert settings.lib_version == "v1.0"
    assert settings.prompts_version == "v1.0"
