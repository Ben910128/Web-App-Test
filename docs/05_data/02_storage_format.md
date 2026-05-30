# 05.02 · 存储格式规范

## 格式选型原则

按数据用途选择格式，不强行统一：

| 用途 | 格式 | 原因 |
|---|---|---|
| 用户配置 | JSON | 人工可直接编辑 |
| Campaign 元数据 | JSON | 结构灵活，随 Campaign 目录管理 |
| 解析结果 | JSON | 程序读写，结构清晰 |
| 伪代码 | Markdown | Copilot 读取，人类可读 |
| Session 草稿 | JSON | 程序读写 |
| 源数据 | Parquet | 列式存储，DuckDB 原生支持 |
| 查询结果 | DuckDB | 分析型 SQL，支持复杂查询 |
| 数据字典 | Excel | 人工维护方便 |
| 导出交付 | Excel / CSV | 业务部门可直接使用 |
| 代码 | .ipynb / .py | 标准格式 |

## 各文件格式说明

### users.json

```json
{
  "E001": {
    "name": "张三",
    "workspace_path": "C:/Users/zhangsan/projects",
    "created_at": "2026-05-29T10:00:00"
  }
}
```

### metadata.json

```json
{
  "campaign_id": "MKT-20260529-001",
  "campaign_name": "双十一大促",
  "employee_id": "E001",
  "version": 2,
  "lib_version": "v1.0",
  "prompts_version": "v1.0",
  "status": "done",
  "created_at": "2026-05-22T10:00:00",
  "confirmed_at": "2026-05-29T10:23:01",
  "versions": [
    {
      "version": 1,
      "confirmed_at": "2026-05-22T10:00:00",
      "bak_path": "bak/v1_20260522_143012"
    }
  ]
}
```

### parsed.json

```json
{
  "campaign_name": "双十一大促",
  "fields": [
    {
      "section": "基本信息",
      "field_name": "include_refund",
      "field_type": "checkbox",
      "original_value": true,
      "confirmed_value": false,
      "is_corrected": true
    }
  ],
  "rich_text_blocks": [
    {
      "section": "业务抽取逻辑",
      "type": "paragraph",
      "content": "以下规则用于确定有效订单范围："
    },
    {
      "section": "业务抽取逻辑",
      "type": "list",
      "content": [
        { "level": 0, "text": "订单状态必须为已完成" },
        { "level": 1, "text": "退款订单需从金额中扣除" }
      ]
    }
  ]
}
```

### session.json

```json
{
  "session_id": "uuid-xxx",
  "employee_id": "E001",
  "campaign_id": "MKT-20260529-001",
  "campaign_name": "双十一大促",
  "stage": "analysis",
  "selected_tables": ["orders", "customers"],
  "notebook_structure": [],
  "pseudocode": "## 11_extract_orders\n...",
  "created_at": "2026-05-29T10:00:00",
  "updated_at": "2026-05-29T14:23:01"
}
```

## 不使用 SQLite 的原因

- 10 个用户，每周 3-5 个文档，文件系统完全够用
- 每人本地运行 WebApp，不需要共享数据库
- 文件系统的备份和版本管理更直接
- 字段统计分析按需用脚本扫描 JSON 生成，不需要实时查询

## DuckDB 配置规范

统一在 `lib/db.py` 的 `get_connection()` 中配置：

| 参数 | 值 | 说明 |
|---|---|---|
| memory_limit | 4GB | 根据机器调整 |
| threads | 4 | 避免占用过多 CPU |
| timezone | Asia/Shanghai | 与生产环境一致 |
| temp_directory | Log/duckdb_tmp | 溢出文件位置 |
