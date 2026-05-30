import json
import pytest
from pathlib import Path


def test_create_campaign_directory_creates_subdirs(tmp_path):
    from services.campaign_service import create_campaign_directory
    campaign_dir = tmp_path / "CAMP_202601_001"
    create_campaign_directory(campaign_dir)
    for subdir in ["Doc", "Input/DB", "Input/Offline", "Log", "Out", "Prg/src", "bak"]:
        assert (campaign_dir / subdir).exists(), f"Missing: {subdir}"


def test_create_campaign_directory_creates_metadata(tmp_path):
    from services.campaign_service import create_campaign_directory, make_campaign_id
    campaign_id = make_campaign_id(1)
    campaign_dir = tmp_path / campaign_id
    meta = create_campaign_directory(campaign_dir, employee_id="EMP001",
                                     campaign_id=campaign_id,
                                     lib_version="v1.0", prompts_version="v1.0")
    assert (campaign_dir / "metadata.json").exists()
    assert meta["employee_id"] == "EMP001"
    assert meta["campaign_id"] == campaign_id


def test_create_campaign_directory_rollback_on_failure(tmp_path, monkeypatch):
    from services.campaign_service import create_campaign_directory
    import services.campaign_service as cs
    call_count = [0]
    real_mkdir = Path.mkdir
    def fake_mkdir(self, **kwargs):
        call_count[0] += 1
        if call_count[0] >= 3:
            raise OSError("simulated failure")
        real_mkdir(self, **kwargs)
    monkeypatch.setattr(Path, "mkdir", fake_mkdir)
    campaign_dir = tmp_path / "CAMP_bad"
    with pytest.raises(RuntimeError):
        create_campaign_directory(campaign_dir, employee_id="EMP001",
                                  campaign_id="CAMP_bad",
                                  lib_version="v1.0", prompts_version="v1.0")
    assert not campaign_dir.exists()


def test_make_campaign_id_format():
    from services.campaign_service import make_campaign_id
    cid = make_campaign_id(1)
    # CAMP_YYYYMM_NNN format
    assert cid.startswith("CAMP_")
    parts = cid.split("_")
    assert len(parts) == 3
    assert len(parts[1]) == 6  # YYYYMM
    assert len(parts[2]) == 3  # NNN


def test_sanitize_dirname():
    from services.campaign_service import sanitize_dirname
    assert sanitize_dirname('test/name:bad?') == 'test_name_bad_'
    assert sanitize_dirname('good_name') == 'good_name'


def test_create_backup_retains_3_versions(tmp_path):
    from services.campaign_service import create_campaign_directory, create_backup
    campaign_dir = tmp_path / "CAMP_202601_001"
    create_campaign_directory(campaign_dir, employee_id="EMP001",
                              campaign_id="CAMP_202601_001",
                              lib_version="v1.0", prompts_version="v1.0")
    (campaign_dir / "Doc" / "test.txt").write_text("v1")

    for i in range(1, 5):
        create_backup(campaign_dir, version=i)

    bak_versions = list((campaign_dir / "bak").iterdir())
    assert len(bak_versions) == 3


def test_list_user_campaigns(tmp_path):
    from services.campaign_service import create_campaign_directory, list_user_campaigns
    for i in range(1, 3):
        cid = f"CAMP_202601_00{i}"
        d = tmp_path / cid
        create_campaign_directory(d, employee_id="EMP001",
                                  campaign_id=cid,
                                  lib_version="v1.0", prompts_version="v1.0")
    campaigns = list_user_campaigns(tmp_path, "EMP001")
    assert len(campaigns) == 2
