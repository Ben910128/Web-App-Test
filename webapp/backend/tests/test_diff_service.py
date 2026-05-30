def test_compute_diff_no_changes():
    from services.diff_service import compute_diff
    old = {"a": {"confirmed_value": 1}, "b": {"confirmed_value": 2}}
    new = {"a": {"confirmed_value": 1}, "b": {"confirmed_value": 2}}
    diff = compute_diff(old, new)
    assert diff["has_changes"] is False
    assert diff["changed"] == []
    assert diff["added"] == []
    assert diff["removed"] == []


def test_compute_diff_changed():
    from services.diff_service import compute_diff
    old = {"a": {"confirmed_value": 1}}
    new = {"a": {"confirmed_value": 99}}
    diff = compute_diff(old, new)
    assert "a" in diff["changed"]
    assert diff["has_changes"] is True


def test_compute_diff_added():
    from services.diff_service import compute_diff
    old = {"a": {"confirmed_value": 1}}
    new = {"a": {"confirmed_value": 1}, "b": {"confirmed_value": 2}}
    diff = compute_diff(old, new)
    assert "b" in diff["added"]
    assert diff["has_changes"] is True


def test_compute_diff_removed():
    from services.diff_service import compute_diff
    old = {"a": {"confirmed_value": 1}, "b": {"confirmed_value": 2}}
    new = {"a": {"confirmed_value": 1}}
    diff = compute_diff(old, new)
    assert "b" in diff["removed"]
    assert diff["has_changes"] is True


def test_apply_diff_highlights():
    from services.diff_service import apply_diff_highlights
    fields = {"a": {"confirmed_value": 99}, "b": {"confirmed_value": 2}}
    diff = {"changed": ["a"], "added": [], "removed": ["c"]}
    result = apply_diff_highlights(fields, diff)
    assert result["a"]["diff_status"] == "changed"
    assert result["b"]["diff_status"] == "unchanged"
    assert result["c"]["diff_status"] == "removed"
