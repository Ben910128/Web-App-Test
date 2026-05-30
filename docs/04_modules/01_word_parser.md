# 04.01 · Word 解析

## 职责

把固定格式的 Word 模板解析成结构化 JSON，包含控件值和富文本块。

## 输入 / 输出

- **输入**：`Doc/original.docx`
- **输出**：`data/sessions/{id}/draft.json`

## 核心逻辑

```mermaid
flowchart TD
    A[读取 Word 文件] --> B[按标题关键词分段]
    B --> C{子元素类型}
    C -->|段落匹配标题| D[切换当前分区]
    C -->|表格| E[按 FIELD_MAP 坐标定位]
    C -->|富文本段落| F[识别类型]
    E --> G[提取控件值]
    F --> H{段落类型}
    H -->|含 numPr| I[列表项·记录层级]
    H -->|普通段落| J[段落文字]
    H -->|tbl 标签| K[表格·逐行提取]
    G --> L[组装 draft.json]
    I --> L
    J --> L
    K --> L
```

## 分段策略

- 遍历 `doc.element.body` 所有子元素
- 遇到匹配标题关键词的段落时切换当前分区
- 后续表格归属于该分区
- 标题匹配用**包含判断**，不用精确匹配（避免编号、空格干扰）
- 标题关键词列表在 `config/headings.py` 维护

## 控件定位

模板格式固定，每个字段对应「表格索引 + 行 + 列」三元组：

- 坐标在 `config/field_map.py` 中维护
- 不依赖文字匹配，直接按位置取值
- 支持控件类型：checkbox / 下拉列表 / 文本输入 / 日期选择器

| 控件类型 | XML 标签 | 取值位置 |
|---|---|---|
| Checkbox | `w:sdt + w14:checkbox` | `w14:checked@val` |
| 下拉列表 | `w:sdt + w:dropDownList` | `sdtContent/t` |
| 文本输入 | `w:sdt + w:text` | 所有 `w:t` 拼接 |
| 日期选择 | `w:sdt + w:date` | `w:fullDate@val` |

## 富文本解析

富文本区块统一解析为三种类型：

```
paragraph  → { type, text }
list       → { type, items: [{level, text}] }
table      → { type, rows: [[cell, ...]] }
```

- 列表层级通过 `w:numPr/w:ilvl@val` 判断
- 列表中断（遇到非列表段落）时重置当前列表
- 表格单元格递归提取所有文字

## 错误处理

- 单个字段解析失败**不阻断整体流程**
- 记录 warning（字段名 + 坐标 + 原因）
- 前端展示警告列表，用户手动修正
- 严重错误（文件损坏、格式完全不匹配）才返回 error

## 关键设计决策

- 用坐标定位而不是文字匹配，依赖模板固定这一前提
- checkbox 和标签在 XML 里是分离的，靠位置顺序对应
- 富文本输出结构化 JSON 而非原始文字，便于后续 LLM 处理

## 注意事项

- FIELD_MAP 需要对照实际 Word 模板定义（⏳ 待确认）
- 标题关键词需要看实际模板（⏳ 待确认）
- checkbox 的 `checked` 值在不同 Word 版本格式略有差异，需要测试

## 相关附录

→ 见 [appendix/word_parser.md](../appendix/word_parser.md)
