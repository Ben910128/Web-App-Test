import json
import re
import shutil
from datetime import datetime
from pathlib import Path

SUBDIRS = [
    "Doc", "Input/DB", "Input/Offline",
    "Log", "Out", "Prg/src", "Prg/SAS", "bak",
]


def make_campaign_id(sequence: int) -> str:
    """Generate campaign ID using placeholder formula CAMP_YYYYMM_NNN.

    ⚠ Final formula pending business confirmation (see docs/08_dev_guide/02_pending.md).
    """
    month = datetime.now().strftime("%Y%m")
    return f"CAMP_{month}_{sequence:03d}"


def sanitize_dirname(name: str) -> str:
    return re.sub(r'[\\/:*?"<>|]', '_', name).strip()


def create_campaign_directory(
    campaign_dir: Path,
    employee_id: str = "",
    campaign_id: str = "",
    lib_version: str = "v1.0",
    prompts_version: str = "v1.0",
) -> dict:
    """Create campaign directory tree. Rolls back all created dirs on any failure."""
    campaign_dir = Path(campaign_dir)
    created = []
    try:
        campaign_dir.mkdir(parents=True)
        created.append(campaign_dir)
        for subdir in SUBDIRS:
            path = campaign_dir / subdir
            path.mkdir(parents=True)
            created.append(path)

        meta = {
            "campaign_id": campaign_id,
            "employee_id": employee_id,
            "lib_version": lib_version,
            "prompts_version": prompts_version,
            "created_at": datetime.now().isoformat(),
            "stage": "parsing",
        }
        (campaign_dir / "metadata.json").write_text(
            json.dumps(meta, ensure_ascii=False, indent=2)
        )
        return meta
    except Exception as e:
        for path in reversed(created):
            if path.exists():
                shutil.rmtree(path, ignore_errors=True)
        raise RuntimeError(f"Campaign directory creation failed: {e}")


def create_backup(campaign_dir: Path, version: int) -> Path:
    """Backup current campaign content before a version update. Keeps 3 latest backups."""
    campaign_dir = Path(campaign_dir)
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    bak_dir = campaign_dir / "bak" / f"v{version}_{timestamp}"
    bak_dir.mkdir(parents=True)

    skip = {"bak", "Input"}
    for item in campaign_dir.iterdir():
        if item.name in skip:
            continue
        dest = bak_dir / item.name
        if item.is_dir():
            shutil.copytree(item, dest)
        else:
            shutil.copy2(item, dest)

    versions = sorted(
        (campaign_dir / "bak").iterdir(),
        key=lambda p: p.stat().st_mtime,
        reverse=True,
    )
    for old in versions[3:]:
        shutil.rmtree(old)

    return bak_dir


def list_user_campaigns(workspace_path: Path, employee_id: str) -> list:
    workspace_path = Path(workspace_path)
    campaigns = []
    for meta_file in workspace_path.glob("*/metadata.json"):
        try:
            meta = json.loads(meta_file.read_text(encoding="utf-8"))
            if meta.get("employee_id") == employee_id and not meta.get("hidden", False):
                campaigns.append(meta)
        except Exception:
            continue
    return sorted(campaigns, key=lambda x: x.get("created_at", ""), reverse=True)
