import json
import pytest
from pathlib import Path


@pytest.fixture
def sample_pseudocode():
    return """## Step 1: Extract customer base
- Source: customer_base (partition: month)
- Filter: vip_level IN (1, 2, 3), is_active = True
- Output: stg_customer (customer_id, vip_level, region)

## Step 2: Calculate metrics
- Join: stg_customer + order_detail ON customer_id
- Aggregate: COUNT(order_id) AS order_count GROUP BY customer_id
- Output: int_customer_metrics

## Step 3: Output final table
- Source: int_customer_metrics
- Filter: order_count >= 1
- Output: mart_campaign_result
"""


def test_generate_creates_init_notebook(tmp_path, sample_pseudocode):
    from services.notebook_generator import generate_skeleton
    generate_skeleton(
        pseudocode=sample_pseudocode,
        output_dir=tmp_path,
        file_list=["11_stg_customer.ipynb"],
    )
    assert (tmp_path / "00_init.ipynb").exists()


def test_generate_creates_master_notebook(tmp_path, sample_pseudocode):
    from services.notebook_generator import generate_skeleton
    generate_skeleton(
        pseudocode=sample_pseudocode,
        output_dir=tmp_path,
        file_list=["11_stg_customer.ipynb"],
    )
    assert (tmp_path / "99_master.ipynb").exists()


def test_generate_creates_business_notebooks(tmp_path, sample_pseudocode):
    from services.notebook_generator import generate_skeleton
    file_list = ["11_stg_customer.ipynb", "21_int_metrics.ipynb"]
    generate_skeleton(pseudocode=sample_pseudocode, output_dir=tmp_path, file_list=file_list)
    for name in file_list:
        assert (tmp_path / name).exists()


def test_business_notebook_has_todo_cells(tmp_path, sample_pseudocode):
    from services.notebook_generator import generate_skeleton
    generate_skeleton(
        pseudocode=sample_pseudocode,
        output_dir=tmp_path,
        file_list=["11_stg_customer.ipynb"],
    )
    nb = json.loads((tmp_path / "11_stg_customer.ipynb").read_text())
    assert nb["nbformat"] == 4
    sources = [" ".join(c["source"]) for c in nb["cells"]]
    assert any("TODO" in s for s in sources)


def test_business_notebook_has_dry_run_cells(tmp_path, sample_pseudocode):
    from services.notebook_generator import generate_skeleton
    generate_skeleton(
        pseudocode=sample_pseudocode,
        output_dir=tmp_path,
        file_list=["11_stg_customer.ipynb"],
    )
    nb = json.loads((tmp_path / "11_stg_customer.ipynb").read_text())
    sources = [" ".join(c["source"]) for c in nb["cells"]]
    assert any("Dry Run" in s or "dry_run" in s.lower() for s in sources)


def test_init_notebook_has_lib_imports(tmp_path, sample_pseudocode):
    from services.notebook_generator import generate_skeleton
    generate_skeleton(
        pseudocode=sample_pseudocode,
        output_dir=tmp_path,
        file_list=["11_stg_customer.ipynb"],
    )
    nb = json.loads((tmp_path / "00_init.ipynb").read_text())
    sources = " ".join(" ".join(c["source"]) for c in nb["cells"])
    assert "import" in sources


def test_master_notebook_has_run_all(tmp_path, sample_pseudocode):
    from services.notebook_generator import generate_skeleton
    generate_skeleton(
        pseudocode=sample_pseudocode,
        output_dir=tmp_path,
        file_list=["11_stg_customer.ipynb", "21_int_metrics.ipynb"],
    )
    nb = json.loads((tmp_path / "99_master.ipynb").read_text())
    sources = " ".join(" ".join(c["source"]) for c in nb["cells"])
    assert "11_stg_customer" in sources or "nbformat" in sources
