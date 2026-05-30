# 06.02 · 数据字典

## 维护方式

- Excel 文件（`data_dictionary.xlsx`），放共享盘只读
- 人工维护，相对固定
- WebApp 启动时加载进内存，文件更新需重启 WebApp

## Excel 结构

### Sheet 1 · tables

| 列名 | 说明 | 示例 |
|---|---|---|
| table_name | 表名（与 Parquet 文件名一致） | orders |
| aliases | 别名，逗号分隔 | 订单表,订单主表,order |
| table_description | 表描述 | 订单主表 |
| schema | 数据库 schema | dw |
| partition_type | 分区类型 monthly / none | monthly |
| partition_col | 分区字段 | order_date |
| is_active | 是否启用 1/0 | 1 |

### Sheet 2 · columns

| 列名 | 说明 | 示例 |
|---|---|---|
| table_name | 所属表名 | orders |
| column_name | 字段名 | status |
| column_description | 字段描述 | 订单状态 |
| data_type | 数据类型 | VARCHAR |
| nullable | 是否可空 Y/N | N |
| enum_values | 枚举值，逗号分隔 | completed,refunded,cancelled |
| notes | 备注（历史包袱、特殊说明） | 2024年前有历史数据问题 |

## 加载策略

```mermaid
flowchart TD
    A[WebApp 启动] --> B[加载 data_dictionary.xlsx]
    B --> C[解析 tables sheet]
    C --> D[解析 columns sheet]
    D --> E[构建内存索引]

    F[阶段 2 进入] --> G[注入表清单+别名到 System Prompt]
    H[用户确认选表] --> I[动态加载选定表的字段]
    I --> J[追加到 System Prompt]
```

**不全量注入字段**，只在用户确认选表后才加载对应表的字段。

## 别名的用途

- LLM 建议选表时，能识别业务语言中的表名（「订单主表」→ orders）
- 用户搜索选表时，支持别名搜索

## 注意事项

- `notes` 列是最有价值的字段，记录历史包袱和特殊说明，必须填写
- 枚举值必须和实际数据一致，LLM 会直接用于生成 SQL 的 WHERE 条件
- 数据字典初始填充需要对照实际表结构（⏳ 待完成）
- 字段含义变更时必须更新数据字典并注明变更时间
