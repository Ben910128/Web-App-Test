from typing import Optional


def date_filter(
    col: str,
    start: Optional[str],
    end: Optional[str],
    date_type: str = "natural_month",
) -> str:
    """Build a SQL date range filter expression.

    date_type: 'natural_month' uses first/last day of given months.
    Returns SQL WHERE clause fragment (without 'WHERE').
    """
    if not start and not end:
        return "1=1"
    parts = []
    if start:
        parts.append(f"{col} >= DATE '{start}'")
    if end:
        parts.append(f"{col} < DATE '{end}' + INTERVAL 1 DAY")
    return " AND ".join(parts)


def status_filter(col: str, statuses: list, exclude: bool = False) -> str:
    """Build a SQL IN/NOT IN filter for a status column.

    Returns SQL WHERE clause fragment.
    """
    if not statuses:
        return "1=1"
    quoted = ", ".join(f"'{s}'" for s in statuses)
    op = "NOT IN" if exclude else "IN"
    return f"{col} {op} ({quoted})"
