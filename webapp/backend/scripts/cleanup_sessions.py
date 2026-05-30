#!/usr/bin/env python3
"""Archive sessions older than 6 months into zip files. Never auto-deletes."""
import shutil
import sys
from datetime import datetime, timedelta
from pathlib import Path


def cleanup_sessions(sessions_dir: Path, archive_dir: Path, dry_run: bool = False) -> dict:
    sessions_dir = Path(sessions_dir)
    archive_dir = Path(archive_dir)
    cutoff = datetime.now() - timedelta(days=180)

    archived = []
    errors = []

    for session_path in sessions_dir.iterdir():
        if not session_path.is_dir():
            continue
        try:
            session_json = session_path / "session.json"
            if not session_json.exists():
                continue
            import json
            data = json.loads(session_json.read_text())
            created_at = datetime.fromisoformat(data.get("created_at", ""))
            if created_at < cutoff:
                zip_name = f"{session_path.name}_{created_at.strftime('%Y%m%d')}"
                zip_path = archive_dir / zip_name
                if not dry_run:
                    archive_dir.mkdir(parents=True, exist_ok=True)
                    shutil.make_archive(str(zip_path), "zip", str(session_path))
                    shutil.rmtree(str(session_path))
                archived.append(session_path.name)
        except Exception as e:
            errors.append({"session": session_path.name, "error": str(e)})

    return {"archived": archived, "errors": errors, "dry_run": dry_run}


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description="Archive old sessions")
    parser.add_argument("sessions_dir")
    parser.add_argument("archive_dir")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    result = cleanup_sessions(Path(args.sessions_dir), Path(args.archive_dir), dry_run=args.dry_run)
    print(f"Archived: {len(result['archived'])} sessions")
    if result["errors"]:
        print(f"Errors: {result['errors']}")
