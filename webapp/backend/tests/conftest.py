"""Shared pytest fixtures."""
import io
from pathlib import Path

import pytest
from docx import Document
from docx.oxml.ns import qn
from docx.oxml import OxmlElement


def _add_checkbox_sdt(cell, checked: bool):
    """Add a Word checkbox SDT (structured document tag) to a table cell."""
    W14 = "http://schemas.microsoft.com/office/word/2010/wordml"
    W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"

    sdt = OxmlElement("w:sdt")
    sdtPr = OxmlElement("w:sdtPr")

    cb = OxmlElement("w14:checkbox")
    cb.set(f"{{{W14}}}val", "1" if checked else "0")
    checked_el = OxmlElement("w14:checked")
    checked_el.set(f"{{{W14}}}val", "1" if checked else "0")
    cb.append(checked_el)
    sdtPr.append(cb)
    sdt.append(sdtPr)

    sdtContent = OxmlElement("w:sdtContent")
    p = OxmlElement("w:p")
    r = OxmlElement("w:r")
    t = OxmlElement("w:t")
    t.text = "☑" if checked else "☐"
    r.append(t)
    p.append(r)
    sdtContent.append(p)
    sdt.append(sdtContent)

    cell._tc.clear()
    cell._tc.append(sdt)


def _add_dropdown_sdt(cell, value: str):
    """Add a Word dropdown SDT to a table cell."""
    W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"

    sdt = OxmlElement("w:sdt")
    sdtPr = OxmlElement("w:sdtPr")
    dd = OxmlElement("w:dropDownList")
    sdtPr.append(dd)
    sdt.append(sdtPr)

    sdtContent = OxmlElement("w:sdtContent")
    p = OxmlElement("w:p")
    r = OxmlElement("w:r")
    t = OxmlElement("w:t")
    t.text = value
    r.append(t)
    p.append(r)
    sdtContent.append(p)
    sdt.append(sdtContent)

    cell._tc.clear()
    cell._tc.append(sdt)


@pytest.fixture
def sample_docx(tmp_path) -> Path:
    """
    Creates a minimal campaign Word document with:
    - A heading paragraph containing '业务逻辑'
    - A table under that heading with checkbox and dropdown controls
    - A heading paragraph containing '目标人群'
    - A table under that heading with a text cell
    """
    doc = Document()

    # --- 业务逻辑 section ---
    doc.add_paragraph("业务逻辑")
    t1 = doc.add_table(rows=3, cols=2)
    t1.cell(0, 0).text = "字段A"
    t1.cell(0, 1).text = "值A"
    t1.cell(1, 0).text = "包含退款"
    _add_checkbox_sdt(t1.cell(1, 1), checked=True)
    t1.cell(2, 0).text = "日期类型"
    _add_dropdown_sdt(t1.cell(2, 1), value="自然月")

    # --- 目标人群 section ---
    doc.add_paragraph("目标人群")
    t2 = doc.add_table(rows=2, cols=2)
    t2.cell(0, 0).text = "字段B"
    t2.cell(0, 1).text = "普通文本"
    t2.cell(1, 0).text = "list item"
    # add numPr to simulate list paragraph
    p_list = doc.add_paragraph("• 列表项示例")

    path = tmp_path / "sample.docx"
    doc.save(str(path))
    return path
