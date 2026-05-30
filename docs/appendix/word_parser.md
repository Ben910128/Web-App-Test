# 附录 · Word 解析代码示例

## 按标题分段

```python
from docx import Document

def split_by_headings(doc_path: str, heading_keywords: list[str]) -> tuple[dict, Document]:
    doc = Document(doc_path)
    body = doc.element.body
    sections = {}
    current_section = None

    for child in body:
        tag = child.tag.split("}")[-1]
        text = "".join(child.itertext()).strip()

        if tag == "p":
            for keyword in heading_keywords:
                if keyword in text:
                    current_section = keyword
                    sections[current_section] = []
                    break
        elif tag == "tbl" and current_section:
            sections[current_section].append(child)

    return sections, doc
```

## 提取控件值

```python
from lxml import etree

W   = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
W14 = "http://schemas.microsoft.com/office/word/2010/wordml"

def get_cell_control_value(cell) -> tuple[str, any]:
    el = cell._tc

    for sdt in el.findall(f".//{{{W}}}sdt"):
        # Checkbox
        cb = sdt.find(f".//{{{W14}}}checkbox")
        if cb is not None:
            checked = sdt.find(f".//{{{W14}}}checked")
            val = checked.get(f"{{{W14}}}val") if checked is not None else "0"
            return ("checkbox", val == "1")

        # 下拉列表
        dd = sdt.find(f".//{{{W}}}dropDownList")
        if dd is not None:
            selected = sdt.find(f".//{{{W}}}sdtContent//{{{W}}}t")
            return ("dropdown", selected.text if selected is not None else None)

        # 文本输入
        text = "".join(t.text or "" for t in sdt.findall(f".//{{{W}}}t"))
        return ("text", text)

    # 普通文本（无控件）
    text = "".join(t.text or "" for t in el.findall(f".//{{{W}}}t"))
    return ("text", text)
```

## FIELD_MAP 定位

```python
# config/field_map.py
FIELD_MAP = {
    # field_name: (table_index, row_index, col_index)
    "include_refund":    (1, 2, 1),
    "exclude_test_user": (1, 3, 1),
    "date_range_type":   (2, 0, 2),
    "region":            (2, 1, 2),
    "vip_only":          (2, 2, 1),
    # ... 待对照实际模板补充
}

def extract_all_fields(doc: Document, sections: dict) -> dict:
    from docx.table import Table
    result = {}
    errors = []

    for field_name, (table_idx, row_idx, col_idx) in FIELD_MAP.items():
        try:
            # 从对应分区取表格
            section_name = get_section_for_field(field_name)
            tbl_elements = sections.get(section_name, [])
            tbl = Table(tbl_elements[table_idx], doc)
            cell = tbl.rows[row_idx].cells[col_idx]
            field_type, value = get_cell_control_value(cell)
            result[field_name] = {
                "field_type": field_type,
                "original_value": value,
                "confirmed_value": value,
                "is_corrected": False
            }
        except (IndexError, Exception) as e:
            errors.append({
                "field": field_name,
                "reason": str(e),
                "severity": "warning"
            })

    return result, errors
```

## 富文本解析

```python
def parse_rich_text_section(doc: Document, body, start_keyword: str, end_keyword: str = None) -> list:
    collecting = False
    blocks = []
    current_list = None

    for child in body:
        text = "".join(child.itertext()).strip()
        tag = child.tag.split("}")[-1]

        if start_keyword in text and not collecting:
            collecting = True
            continue
        if end_keyword and end_keyword in text:
            break
        if not collecting:
            continue

        if tag == "p" and text:
            if is_list_item(child):
                level = get_list_level(child)
                item = {"level": level, "text": text}
                if current_list is None:
                    current_list = {"type": "list", "content": [item]}
                    blocks.append(current_list)
                else:
                    current_list["content"].append(item)
            else:
                current_list = None
                blocks.append({"type": "paragraph", "content": text})

        elif tag == "tbl":
            current_list = None
            from docx.table import Table
            table = Table(child, doc)
            rows = [[cell.text.strip() for cell in row.cells] for row in table.rows]
            blocks.append({"type": "table", "content": rows})

    return blocks

def is_list_item(paragraph_element) -> bool:
    W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
    return paragraph_element.find(f".//{{{W}}}numPr") is not None

def get_list_level(paragraph_element) -> int:
    W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
    ilvl = paragraph_element.find(f".//{{{W}}}ilvl")
    return int(ilvl.get(f"{{{W}}}val")) if ilvl is not None else 0
```
