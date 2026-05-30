def join_tables(
    left: str,
    right: str,
    on: str,
    join_type: str = "LEFT",
    alias_left: str = "l",
    alias_right: str = "r",
) -> str:
    """Build a SQL JOIN expression.

    Returns the FROM + JOIN clause (without SELECT).
    """
    return f"{left} AS {alias_left} {join_type} JOIN {right} AS {alias_right} ON {on}"


def aggregate_by(
    source: str,
    group_cols: list,
    agg_exprs: list,
) -> str:
    """Build a SELECT ... GROUP BY query.

    group_cols: list of column names to group by
    agg_exprs: list of 'FUNC(col) AS alias' strings
    Returns full SELECT statement.
    """
    select_cols = group_cols + agg_exprs
    select_clause = ", ".join(select_cols)
    group_clause = ", ".join(group_cols)
    return f"SELECT {select_clause} FROM {source} GROUP BY {group_clause}"
