# 附录 · lib 函数代码示例

## db.py

```python
import duckdb
from pathlib import Path

def get_connection(db_path: Path) -> duckdb.DuckDBPyConnection:
    """
    创建并配置 DuckDB 连接

    Args:
        db_path: result.db 的路径

    Returns:
        配置好的 DuckDB 连接
    """
    conn = duckdb.connect(str(db_path))
    conn.execute("SET memory_limit = '4GB'")
    conn.execute("SET threads = 4")
    conn.execute("SET timezone = 'Asia/Shanghai'")
    conn.execute(f"SET temp_directory = '{db_path.parent / 'Log' / 'duckdb_tmp'}'")
    (db_path.parent / "Log" / "duckdb_tmp").mkdir(parents=True, exist_ok=True)
    return conn
```

## parquet.py

```python
import shutil
from pathlib import Path

def sync_parquet(
    tables: list[str],
    server_dir: Path,
    local_dir: Path,
    force: bool = False,
    logger=None
) -> dict:
    """
    从共享盘同步 Parquet 文件到本地

    Args:
        tables: 需要同步的表名列表
        server_dir: 共享盘 Parquet 根目录
        local_dir: 本地 Input/DB/ 目录
        force: 是否强制同步（忽略时间戳）
        logger: 日志对象

    Returns:
        {"synced": [...], "skipped": [...], "missing": [...]}
    """
    local_dir.mkdir(parents=True, exist_ok=True)
    result = {"synced": [], "skipped": [], "missing": []}

    for table in tables:
        src_dir  = server_dir / table
        src_file = server_dir / f"{table}.parquet"

        if src_dir.is_dir():
            _sync_partitioned(src_dir, local_dir / table, force, logger, result, table)
        elif src_file.exists():
            _sync_single(src_file, local_dir / f"{table}.parquet", force, logger, result, table)
        else:
            _log(logger, f"⚠️  {table} 在服务器上不存在")
            result["missing"].append(table)

    return result

def register_parquet_views(
    conn,
    tables: list[str],
    local_dir: Path,
    logger=None
):
    """
    注册 Parquet 文件为 DuckDB 视图，自动判断分区/单文件

    Args:
        conn: DuckDB 连接
        tables: 需要注册的表名列表
        local_dir: 本地 Input/DB/ 目录
        logger: 日志对象
    """
    for table in tables:
        table_dir  = local_dir / table
        table_file = local_dir / f"{table}.parquet"

        if table_dir.is_dir():
            conn.execute(f"""
                CREATE OR REPLACE VIEW {table} AS
                SELECT * FROM read_parquet(
                    '{table_dir}/**/*.parquet',
                    hive_partitioning = true
                )
            """)
            _log(logger, f"✓ 注册分区视图 {table}")
        elif table_file.exists():
            conn.execute(f"""
                CREATE OR REPLACE VIEW {table} AS
                SELECT * FROM read_parquet('{table_file}')
            """)
            _log(logger, f"✓ 注册视图 {table}")
        else:
            _log(logger, f"⚠️  {table} 不存在，请先运行 sync_parquet")

def _sync_partitioned(src, dest, force, logger, result, table):
    dest.mkdir(parents=True, exist_ok=True)
    for partition in src.rglob("*.parquet"):
        rel = partition.relative_to(src)
        dest_file = dest / rel
        dest_file.parent.mkdir(parents=True, exist_ok=True)
        if not force and dest_file.exists():
            if partition.stat().st_mtime <= dest_file.stat().st_mtime:
                continue
        shutil.copy2(partition, dest_file)
    result["synced"].append(table)
    _log(logger, f"✓ {table} 同步完成（分区表）")

def _sync_single(src, dest, force, logger, result, table):
    if not force and dest.exists():
        if src.stat().st_mtime <= dest.stat().st_mtime:
            result["skipped"].append(table)
            _log(logger, f"✓ {table} 已是最新，跳过")
            return
    shutil.copy2(src, dest)
    result["synced"].append(table)
    _log(logger, f"✓ {table} 同步完成")

def _log(logger, msg):
    if logger:
        logger.info(msg)
    else:
        print(msg)
```

## logger.py

```python
import logging
import logging.handlers
from pathlib import Path

def get_logger(log_path: Path) -> logging.Logger:
    """
    创建同时输出到文件和控制台的日志对象

    Args:
        log_path: 日志文件路径

    Returns:
        配置好的 Logger
    """
    log_path.parent.mkdir(parents=True, exist_ok=True)
    logger = logging.getLogger(str(log_path))
    logger.setLevel(logging.INFO)

    if logger.handlers:
        return logger

    fmt = logging.Formatter(
        "%(asctime)s | %(levelname)-8s | %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S"
    )

    file_handler = logging.FileHandler(log_path, encoding="utf-8")
    file_handler.setFormatter(fmt)

    console_handler = logging.StreamHandler()
    console_handler.setFormatter(logging.Formatter("%(message)s"))

    logger.addHandler(file_handler)
    logger.addHandler(console_handler)
    return logger
```

## sql_extract.py

```python
def build_date_filter(
    date_col: str,
    date_type: str,
    start_date: str = None,
    end_date: str = None
) -> str:
    """
    生成日期过滤 SQL 片段

    Args:
        date_col: 日期字段名
        date_type: natural_quarter / rolling_90 / custom
        start_date: 自定义开始日期（date_type=custom 时使用）
        end_date: 自定义结束日期（date_type=custom 时使用）

    Returns:
        WHERE 子句片段（不含 WHERE 关键字）
    """
    if date_type == "natural_quarter":
        return f"""
            {date_col} >= DATE_TRUNC('quarter', CURRENT_DATE - INTERVAL '3 months')
            AND {date_col} <  DATE_TRUNC('quarter', CURRENT_DATE)
        """
    elif date_type == "rolling_90":
        return f"""
            {date_col} >= CURRENT_DATE - INTERVAL '90 days'
            AND {date_col} <  CURRENT_DATE
        """
    elif date_type == "custom":
        return f"""
            {date_col} >= '{start_date}'
            AND {date_col} <  '{end_date}'
        """
    raise ValueError(f"未知的 date_type: {date_type}")

def build_status_filter(status_col: str, status_list: list[str]) -> str:
    """
    生成状态枚举过滤 SQL 片段

    Args:
        status_col: 状态字段名
        status_list: 允许的状态值列表

    Returns:
        WHERE 子句片段
    """
    statuses = ", ".join(f"'{s}'" for s in status_list)
    return f"{status_col} IN ({statuses})"
```

## sql_transform.py

```python
def join_tables(
    left_table: str,
    right_table: str,
    join_key: str,
    join_type: str = "INNER",
    select_cols: list[str] = None
) -> str:
    """
    生成 JOIN SQL

    Args:
        left_table: 左表名
        right_table: 右表名
        join_key: 关联键字段名
        join_type: JOIN 类型（INNER / LEFT / RIGHT）
        select_cols: 输出字段列表，None 表示 SELECT *

    Returns:
        完整的 SELECT ... FROM ... JOIN ... SQL
    """
    cols = ", ".join(select_cols) if select_cols else "*"
    return f"""
        SELECT {cols}
        FROM {left_table}
        {join_type} JOIN {right_table}
            ON {left_table}.{join_key} = {right_table}.{join_key}
    """

def aggregate_by(
    source_table: str,
    group_cols: list[str],
    agg_exprs: dict[str, str],
    having: str = None
) -> str:
    """
    生成聚合 SQL

    Args:
        source_table: 数据来源表名
        group_cols: GROUP BY 字段列表
        agg_exprs: 聚合表达式字典 {"别名": "聚合函数"}
        having: HAVING 子句（不含 HAVING 关键字），可选

    Returns:
        完整的聚合 SQL

    Example:
        aggregate_by("int_vip_orders", ["salesperson_id"],
                     {"total": "SUM(amount)", "cnt": "COUNT(*)"})
    """
    group_str = ", ".join(group_cols)
    agg_str   = ",\n    ".join(f"{expr} AS {alias}" for alias, expr in agg_exprs.items())
    having_clause = f"HAVING {having}" if having else ""

    return f"""
        SELECT
            {group_str},
            {agg_str}
        FROM {source_table}
        GROUP BY {group_str}
        {having_clause}
    """
```
