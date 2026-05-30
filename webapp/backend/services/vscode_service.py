import json
import shutil
from pathlib import Path
from urllib.parse import quote


def generate_workspace(campaign_dir: str, lib_dir: str) -> dict:
    return {
        "folders": [
            {"path": str(campaign_dir)},
            {"path": str(lib_dir)},
        ],
        "settings": {
            "github.copilot.chat.codeGeneration.instructions": [
                {"file": ".github/copilot-instructions.md"}
            ],
            "python.defaultInterpreterPath": "python",
            "jupyter.notebookFileRoot": "${workspaceFolder}",
        },
    }


def save_workspace(workspace: dict, campaign_dir: Path) -> Path:
    campaign_dir = Path(campaign_dir)
    ws_path = campaign_dir / "campaign.code-workspace"
    ws_path.write_text(json.dumps(workspace, ensure_ascii=False, indent=2))
    return ws_path


def copy_github_prompts(shared_dir: str, campaign_dir: Path, prompts_version: str) -> None:
    src = Path(shared_dir) / ".github" / prompts_version
    dst = Path(campaign_dir) / ".github"
    if src.exists():
        shutil.copytree(str(src), str(dst), dirs_exist_ok=True)
    else:
        dst.mkdir(parents=True, exist_ok=True)


def get_launch_url(workspace_path: str) -> str:
    """Return vscode:// URL scheme to open workspace (Windows + macOS compatible)."""
    return f"vscode://file/{quote(workspace_path, safe='/:')}"
