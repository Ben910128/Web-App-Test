from docx import Document
from docx.table import Table

W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
W14 = "http://schemas.microsoft.com/office/word/2010/wordml"


def split_by_headings(doc_path: str, heading_keywords: list) -> tuple:
    """Split document body into sections by heading keywords.

    Returns (sections dict, Document). sections maps keyword → list of table XML elements.
    """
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
        elif tag == "tbl" and current_section is not None:
            sections[current_section].append(child)

    return sections, doc


def get_cell_control_value(cell) -> tuple:
    """Extract the type and value of a form control (or plain text) from a table cell.

    Returns (type_str, value) where type_str is 'checkbox', 'dropdown', or 'text'.
    """
    el = cell._tc

    for sdt in el.findall(f".//{{{W}}}sdt"):
        # Checkbox (Word 2010+ content control)
        cb = sdt.find(f".//{{{W14}}}checkbox")
        if cb is not None:
            checked_el = sdt.find(f".//{{{W14}}}checked")
            if checked_el is not None:
                val = checked_el.get(f"{{{W14}}}val", "0")
                return ("checkbox", val == "1")
            return ("checkbox", False)

        # Dropdown list
        dd = sdt.find(f".//{{{W}}}dropDownList")
        if dd is not None:
            t = sdt.find(f".//{{{W}}}sdtContent//{{{W}}}t")
            return ("dropdown", t.text if t is not None else None)

        # Generic text content control
        text = "".join(t.text or "" for t in sdt.findall(f".//{{{W}}}t"))
        return ("text", text)

    # Plain cell with no content control
    text = "".join(t.text or "" for t in el.findall(f".//{{{W}}}t"))
    return ("text", text)


def extract_all_fields(doc: Document, sections: dict, field_map: dict) -> tuple:
    """Extract all fields defined in field_map from parsed sections.

    field_map format: {field_name: (section_keyword, table_index, row_index, col_index)}

    Returns (fields dict, errors list). Errors are non-fatal warnings — one bad field
    does not block the rest.
    """
    fields = {}
    errors = []

    for field_name, (section_key, table_idx, row_idx, col_idx) in field_map.items():
        try:
            tbl_elements = sections.get(section_key, [])
            tbl = Table(tbl_elements[table_idx], doc)
            cell = tbl.rows[row_idx].cells[col_idx]
            field_type, value = get_cell_control_value(cell)
            fields[field_name] = {
                "field_type": field_type,
                "original_value": value,
                "confirmed_value": value,
                "is_corrected": False,
            }
        except Exception as e:
            errors.append({
                "field": field_name,
                "reason": str(e),
                "severity": "warning",
            })

    return fields, errors


def parse_rich_text_section(doc: Document, body, start_keyword: str, end_keyword: str = None) -> list:
    """Parse a document section bounded by heading keywords into structured blocks.

    Returns a list of dicts with type 'paragraph', 'list', or 'table'.
    """
    collecting = False
    blocks = []
    current_list = None

    for child in body:
        text = "".join(child.itertext()).strip()
        tag = child.tag.split("}")[-1]

        if start_keyword in text and not collecting:
            collecting = True
            continue
        if end_keyword and end_keyword in text and collecting:
            break
        if not collecting:
            continue

        if tag == "p" and text:
            if _is_list_item(child):
                level = _get_list_level(child)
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
            tbl = Table(child, doc)
            rows = [[cell.text.strip() for cell in row.cells] for row in tbl.rows]
            blocks.append({"type": "table", "content": rows})

    return blocks


def _is_list_item(paragraph_element) -> bool:
    return paragraph_element.find(f".//{{{W}}}numPr") is not None


def _get_list_level(paragraph_element) -> int:
    ilvl = paragraph_element.find(f".//{{{W}}}ilvl")
    return int(ilvl.get(f"{{{W}}}val", "0")) if ilvl is not None else 0
