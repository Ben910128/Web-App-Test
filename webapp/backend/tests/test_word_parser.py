import pytest
from pathlib import Path


def test_split_by_headings_finds_sections(sample_docx):
    from services.word_parser import split_by_headings
    sections, doc = split_by_headings(str(sample_docx), ["业务逻辑", "目标人群"])
    assert "业务逻辑" in sections
    assert "目标人群" in sections


def test_split_by_headings_unknown_keyword_returns_empty(sample_docx):
    from services.word_parser import split_by_headings
    sections, doc = split_by_headings(str(sample_docx), ["不存在的标题"])
    assert "不存在的标题" not in sections


def test_split_by_headings_collects_tables(sample_docx):
    from services.word_parser import split_by_headings
    sections, doc = split_by_headings(str(sample_docx), ["业务逻辑", "目标人群"])
    assert len(sections["业务逻辑"]) >= 1


def test_get_cell_control_value_plain_text(sample_docx):
    from docx import Document
    from services.word_parser import get_cell_control_value, split_by_headings
    sections, doc = split_by_headings(str(sample_docx), ["业务逻辑"])
    from docx.table import Table
    tbl = Table(sections["业务逻辑"][0], doc)
    dtype, value = get_cell_control_value(tbl.cell(0, 1))
    assert dtype == "text"
    assert value == "值A"


def test_get_cell_control_value_checkbox_checked(sample_docx):
    from docx import Document
    from services.word_parser import get_cell_control_value, split_by_headings
    sections, doc = split_by_headings(str(sample_docx), ["业务逻辑"])
    from docx.table import Table
    tbl = Table(sections["业务逻辑"][0], doc)
    dtype, value = get_cell_control_value(tbl.cell(1, 1))
    assert dtype == "checkbox"
    assert value is True


def test_get_cell_control_value_dropdown(sample_docx):
    from docx import Document
    from services.word_parser import get_cell_control_value, split_by_headings
    sections, doc = split_by_headings(str(sample_docx), ["业务逻辑"])
    from docx.table import Table
    tbl = Table(sections["业务逻辑"][0], doc)
    dtype, value = get_cell_control_value(tbl.cell(2, 1))
    assert dtype == "dropdown"
    assert value == "自然月"


def test_extract_all_fields_returns_fields_and_errors(sample_docx):
    from docx import Document
    from services.word_parser import split_by_headings, extract_all_fields
    sections, doc = split_by_headings(str(sample_docx), ["业务逻辑", "目标人群"])
    field_map = {
        "include_refund": ("业务逻辑", 0, 1, 1),
        "date_range_type": ("业务逻辑", 0, 2, 1),
    }
    fields, errors = extract_all_fields(doc, sections, field_map)
    assert "include_refund" in fields
    assert fields["include_refund"]["field_type"] == "checkbox"
    assert fields["date_range_type"]["field_type"] == "dropdown"
    assert errors == []


def test_extract_all_fields_records_error_for_bad_index(sample_docx):
    from services.word_parser import split_by_headings, extract_all_fields
    sections, doc = split_by_headings(str(sample_docx), ["业务逻辑"])
    field_map = {
        "nonexistent": ("业务逻辑", 99, 0, 0),
    }
    fields, errors = extract_all_fields(doc, sections, field_map)
    assert len(errors) == 1
    assert errors[0]["field"] == "nonexistent"
    assert errors[0]["severity"] == "warning"


def test_parse_rich_text_section_paragraph(sample_docx):
    from docx import Document
    from services.word_parser import parse_rich_text_section
    doc = Document(str(sample_docx))
    blocks = parse_rich_text_section(doc, doc.element.body, "业务逻辑", end_keyword="目标人群")
    # tables should be captured
    assert any(b["type"] == "table" for b in blocks)
