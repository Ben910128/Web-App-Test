from datetime import datetime


def compute_diff(old: dict, new: dict) -> dict:
    """Compare two parsed field dicts. Returns {changed, added, removed} lists of field names."""
    old_keys = set(old.keys())
    new_keys = set(new.keys())

    changed = [
        k for k in old_keys & new_keys
        if old[k].get("confirmed_value") != new[k].get("confirmed_value")
    ]
    added = list(new_keys - old_keys)
    removed = list(old_keys - new_keys)

    return {
        "changed": changed,
        "added": added,
        "removed": removed,
        "has_changes": bool(changed or added or removed),
        "computed_at": datetime.now().isoformat(),
    }


def apply_diff_highlights(fields: dict, diff: dict) -> dict:
    """Annotate each field with its diff status for frontend highlighting."""
    result = {}
    for name, field in fields.items():
        status = "unchanged"
        if name in diff.get("changed", []):
            status = "changed"   # yellow highlight
        elif name in diff.get("added", []):
            status = "added"     # green highlight
        result[name] = {**field, "diff_status": status}
    for name in diff.get("removed", []):
        result[name] = {"diff_status": "removed", "confirmed_value": None}
    return result
