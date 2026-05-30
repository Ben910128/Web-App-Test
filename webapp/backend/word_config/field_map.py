"""
FIELD_MAP — 控件坐标定位配置

格式: field_name -> (section_keyword, table_index, row_index, col_index)

NOTE: 坐标需要对照实际 Word 模板确认（⏳ 待确认）
      当前值为示例占位符。
"""
from typing import Tuple

FieldCoord = Tuple[str, int, int, int]

FIELD_MAP: dict[str, FieldCoord] = {
    # (section_keyword, table_index, row_index, col_index)
    # 基础信息区
    "campaign_name":     ("基础信息", 0, 0, 1),
    "date_range_type":   ("基础信息", 0, 1, 1),
    "start_date":        ("基础信息", 0, 2, 1),
    "end_date":          ("基础信息", 0, 3, 1),
    # 数据范围区
    "region":            ("数据范围", 0, 0, 1),
    "vip_only":          ("数据范围", 0, 1, 1),
    "include_refund":    ("数据范围", 0, 2, 1),
    "exclude_test_user": ("数据范围", 0, 3, 1),
}
