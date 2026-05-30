import json
from pathlib import Path


def _make_cell(cell_type: str, source: list, **kwargs) -> dict:
    base = {
        "cell_type": cell_type,
        "metadata": {},
        "source": source,
    }
    if cell_type == "code":
        base["execution_count"] = None
        base["outputs"] = []
    base.update(kwargs)
    return base


def _init_notebook(file_list: list) -> dict:
    """00_init.ipynb — complete setup template."""
    cells = [
        _make_cell("markdown", ["# Initialization\n", "Setup DuckDB connection and register Parquet views."]),
        _make_cell("code", [
            "import sys\n",
            "sys.path.insert(0, '../lib/v1.0')\n",
            "from db import get_connection\n",
            "from parquet import register_parquet_views\n",
            "from logger import get_logger\n",
            "\n",
            "conn = get_connection('result.db')\n",
            "register_parquet_views(conn)\n",
            "logger = get_logger(__name__)\n",
            "logger.info('Initialization complete')",
        ]),
    ]
    return {"nbformat": 4, "nbformat_minor": 5, "metadata": {"kernelspec": {"display_name": "Python 3", "language": "python", "name": "python3"}}, "cells": cells}


def _master_notebook(file_list: list) -> dict:
    """99_master.ipynb — orchestrator that runs all notebooks in order."""
    run_cells = []
    for fname in sorted(file_list):
        run_cells.append(_make_cell("code", [
            "import subprocess\n",
            f"result = subprocess.run(['jupyter', 'nbconvert', '--to', 'notebook', '--execute', '{fname}'], capture_output=True, text=True)\n",
            f"print(f'Running {fname}:', result.returncode)\n",
            "if result.returncode != 0:\n",
            "    print(result.stderr)\n",
            "    raise RuntimeError(f'Notebook execution failed: {fname}')",
        ]))

    cells = [
        _make_cell("markdown", ["# Master Controller\n", "Runs all campaign notebooks in order."]),
    ] + run_cells

    return {"nbformat": 4, "nbformat_minor": 5, "metadata": {"kernelspec": {"display_name": "Python 3", "language": "python", "name": "python3"}}, "cells": cells}


def _business_notebook(filename: str, pseudocode: str) -> dict:
    """Business notebook with TODO cell (for Copilot) and Dry Run verification cell."""
    stem = Path(filename).stem
    cells = [
        _make_cell("markdown", [f"# {stem}\n", "Business logic notebook."]),
        _make_cell("markdown", ["## Pseudocode Reference\n", f"```\n{pseudocode[:500]}...\n```"]),
        _make_cell("code", [
            "# TODO: Implement the following logic based on pseudocode above.\n",
            "# Use: conn (DuckDB connection), logger\n",
            "# Input tables are already registered as views.\n",
            "#\n",
            f"# File: {filename}\n",
            "# Copilot: read pseudocode above and implement SQL logic using conn.execute()\n",
            "\n",
            "pass  # Remove this line after implementation",
        ]),
        _make_cell("markdown", ["## Dry Run Verification"]),
        _make_cell("code", [
            "# Dry Run: verify output before writing to production\n",
            "# Check row counts, sample data, and nulls\n",
            f"# TODO: Replace 'output_table' with the actual output table name from {stem}\n",
            "\n",
            "output_table = 'output_table'  # TODO: set correct table name\n",
            "count = conn.execute(f'SELECT COUNT(*) FROM {{output_table}}').fetchone()[0]\n",
            "print(f'Row count: {{count}}')\n",
            "sample = conn.execute(f'SELECT * FROM {{output_table}} LIMIT 5').df()\n",
            "print(sample)\n",
            "assert count > 0, 'dry_run failed: output table is empty'",
        ]),
    ]

    return {"nbformat": 4, "nbformat_minor": 5, "metadata": {"kernelspec": {"display_name": "Python 3", "language": "python", "name": "python3"}}, "cells": cells}


def generate_skeleton(pseudocode: str, output_dir: Path, file_list: list) -> None:
    """Generate Jupyter Notebook skeletons from pseudocode and file list.

    Always creates 00_init.ipynb and 99_master.ipynb as fixed templates.
    Business notebooks get TODO cells with Copilot instructions.
    """
    output_dir = Path(output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)

    (output_dir / "00_init.ipynb").write_text(
        json.dumps(_init_notebook(file_list), ensure_ascii=False, indent=2)
    )

    for filename in file_list:
        nb_path = output_dir / filename
        nb_path.parent.mkdir(parents=True, exist_ok=True)
        nb_path.write_text(
            json.dumps(_business_notebook(filename, pseudocode), ensure_ascii=False, indent=2)
        )

    (output_dir / "99_master.ipynb").write_text(
        json.dumps(_master_notebook(file_list), ensure_ascii=False, indent=2)
    )
