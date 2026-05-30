import os
from pathlib import Path

import duckdb


def sync_parquet(
    source_dir: str,
    dest_dir: str,
    table_name: str,
    partition_type: str = "single",
    partition_col: str = "",
) -> int:
    """Sync Parquet files from source to destination.

    For 'hive' partition type: copies only new/changed partition directories.
    For 'single' type: copies if source is newer than destination.
    Returns number of files synced.
    """
    import shutil

    source = Path(source_dir)
    dest = Path(dest_dir)
    dest.mkdir(parents=True, exist_ok=True)
    synced = 0

    if partition_type == "hive" and partition_col:
        for partition_dir in source.glob(f"{partition_col}=*"):
            dest_partition = dest / partition_dir.name
            if not dest_partition.exists():
                shutil.copytree(str(partition_dir), str(dest_partition))
                synced += 1
            else:
                src_mtime = max(f.stat().st_mtime for f in partition_dir.rglob("*.parquet") if f.exists())
                dst_mtime = max(
                    (f.stat().st_mtime for f in dest_partition.rglob("*.parquet") if f.exists()),
                    default=0,
                )
                if src_mtime > dst_mtime:
                    shutil.rmtree(str(dest_partition))
                    shutil.copytree(str(partition_dir), str(dest_partition))
                    synced += 1
    else:
        for src_file in source.glob("*.parquet"):
            dst_file = dest / src_file.name
            if not dst_file.exists() or src_file.stat().st_mtime > dst_file.stat().st_mtime:
                shutil.copy2(str(src_file), str(dst_file))
                synced += 1

    return synced


def register_parquet_views(
    conn: duckdb.DuckDBPyConnection,
    parquet_dir: str,
    table_name: str,
    partition_type: str = "single",
) -> None:
    """Register Parquet files as DuckDB views.

    Uses hive_partitioning for partitioned tables.
    """
    parquet_path = Path(parquet_dir)

    if partition_type == "hive":
        glob_path = str(parquet_path / "**" / "*.parquet")
        conn.execute(
            f"CREATE OR REPLACE VIEW {table_name} AS "
            f"SELECT * FROM read_parquet('{glob_path}', hive_partitioning=true)"
        )
    else:
        glob_path = str(parquet_path / "*.parquet")
        conn.execute(
            f"CREATE OR REPLACE VIEW {table_name} AS "
            f"SELECT * FROM read_parquet('{glob_path}')"
        )
