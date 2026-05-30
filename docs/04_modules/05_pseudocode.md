# 04.05 · 伪代码生成

## 职责

通过 LLM 协同，将业务规则转化为精确到字段级的伪代码，作为后续代码生成的唯一业务语义来源。

## 输入 / 输出

- **输入**：parsed.json + 数据字典（已选表字段）+ 对话历史
- **输出**：pseudocode.md

## 精确度要求

伪代码必须精确到以下层面，Copilot 才能生成准确代码：

| 要素 | 示例 |
|---|---|
| 输入表和字段 | `stg_orders.order_id, amount, order_date` |
| 关联方式 | `INNER JOIN on customer_id`（而非「关联」） |
| 过滤枚举值 | `status = 'completed'`（而非「已完成订单」） |
| NULL 处理 | `customer_id 为 NULL 的记录排除` |
| 输出表名 | `int_vip_orders`（明确命名） |
| 输出字段 | 列出所有输出字段 |

## 生成流程

```mermaid
flowchart TD
    A[LLM 输出逻辑摘要\n列出不确定项] --> B[用户回答问题]
    B --> C[LLM 建议涉及的表]
    C --> D[用户确认选表]
    D --> E[加载字段详情]
    E --> F[LLM 确认具体字段\n列出不确定项]
    F --> G[用户确认字段]
    G --> H[LLM 生成精确伪代码\n每个 Notebook 一节]
    H --> I[用户逐节确认\n可直接编辑]
    I --> J[保存 pseudocode.md]
```

## pseudocode.md 结构

每个 Notebook 文件对应一个章节：

```markdown
# Campaign：双十一大促
# 版本：v2
# 确认时间：2026-05-29

## 11_extract_orders.ipynb

输入：orders（Parquet 视图）
用到的字段：order_id, customer_id, salesperson_id, amount, order_date, status

过滤条件：
  - order_date 在上季度（自然季度，来自 parsed.json date_range_type）
  - status = 'completed'（枚举值已确认）
  - region = '华南'（来自 parsed.json region）

NULL 处理：customer_id 为 NULL 的记录排除

输出表：stg_orders
输出字段：order_id, customer_id, salesperson_id, amount, order_date

---

## 21_transform_filter.ipynb

输入：
  stg_orders（order_id, customer_id, salesperson_id, amount, order_date）
  stg_customers（customer_id, type）

关联：INNER JOIN on customer_id
过滤：stg_customers.type = 'VIP'

NULL 处理：INNER JOIN 自动排除无匹配的记录

输出表：int_vip_orders
输出字段：order_id, customer_id, salesperson_id, amount, order_date
```

## 版本更新时的差异处理

- LLM 对比新旧伪代码，只针对 diff 涉及的部分重新确认
- 未变动的章节直接保留
- 变动章节在标题后追加 `⚠️ 本次变动`

## 关键设计决策

- pseudocode.md 是 Copilot 填充代码时的**唯一业务语义来源**，质量决定代码质量
- 不生成 pseudocode.json，骨架生成在内存中操作，不需要读回文件
- 枚举值必须从数据字典确认，不能让 LLM 自行假设
- 伪代码中的表名和字段名必须与数据字典完全一致

## 注意事项

- 用户在右栏可以直接编辑伪代码，编辑内容实时保存到 session.json
- 伪代码确认是整个流程最重要的质量关卡，不能走过场
- 版本更新时如果业务逻辑变动涉及新表，LLM 应明确提示用户手动在 `00_init.ipynb` 注册
