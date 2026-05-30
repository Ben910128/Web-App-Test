import json
import pytest
from pathlib import Path


def test_generate_workspace_has_folders(tmp_path):
    from services.vscode_service import generate_workspace
    ws = generate_workspace(
        campaign_dir=str(tmp_path / "CAMP_001"),
        lib_dir=str(tmp_path / "lib" / "v1.0"),
    )
    assert "folders" in ws
    assert len(ws["folders"]) == 2


def test_generate_workspace_has_copilot_instructions(tmp_path):
    from services.vscode_service import generate_workspace
    ws = generate_workspace(
        campaign_dir=str(tmp_path / "CAMP_001"),
        lib_dir=str(tmp_path / "lib" / "v1.0"),
    )
    settings = ws.get("settings", {})
    assert "github.copilot.chat.codeGeneration.instructions" in settings


def test_save_workspace_file(tmp_path):
    from services.vscode_service import generate_workspace, save_workspace
    campaign_dir = tmp_path / "CAMP_001"
    campaign_dir.mkdir()
    ws = generate_workspace(str(campaign_dir), str(tmp_path / "lib"))
    save_workspace(ws, campaign_dir)
    ws_file = campaign_dir / "campaign.code-workspace"
    assert ws_file.exists()
    data = json.loads(ws_file.read_text())
    assert "folders" in data


def test_copy_github_prompts(tmp_path):
    from services.vscode_service import copy_github_prompts
    # Setup fake shared .github
    shared = tmp_path / "shared" / ".github" / "v1.0"
    shared.mkdir(parents=True)
    (shared / "copilot-instructions.md").write_text("# Copilot Instructions")
    (shared / "01-fill-notebook.md").write_text("# Fill Notebook")
    campaign_dir = tmp_path / "CAMP_001"
    campaign_dir.mkdir()
    copy_github_prompts(
        shared_dir=str(tmp_path / "shared"),
        campaign_dir=campaign_dir,
        prompts_version="v1.0",
    )
    assert (campaign_dir / ".github" / "copilot-instructions.md").exists()
    assert (campaign_dir / ".github" / "01-fill-notebook.md").exists()


def test_get_vscode_launch_url():
    from services.vscode_service import get_launch_url
    url = get_launch_url("/Users/test/CAMP_001/campaign.code-workspace")
    assert url.startswith("vscode://")
    assert "CAMP_001" in url
