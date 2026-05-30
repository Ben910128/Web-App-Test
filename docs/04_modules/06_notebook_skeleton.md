# 04.06 · Notebook 骨架生成

## 职责

根据确认的 Notebook 结构和伪代码，生成带 TODO Cell 的骨架文件。不涉及 LLM，纯模板生成。

## 输入 / 输出

- **输入**：pseudocode.md + 确认的文件结构列表 + lib_version + campaign 配置
- **输出**：`Prg/src/` 下的所有 .ipynb 文件

## 生成原则

**不使用 LLM**，完全基于模板和伪代码机械生成，确保骨架格式 100% 稳定。

## 文件分类

| 文件 | 生成方式 | 内容 |
|---|---|---|
| `00_init.ipynb` | 完整代码（固定模板） | 环境初始化、Parquet 注册 |
| `1x/2x/3x/4x_*.ipynb` | TODO Cell 骨架 | 结构 + TODO 注释 |
| `99_master.ipynb` | 完整代码（固定模板） | 按序执行所有 Notebook |

## 骨架 Cell 结构

每个业务 Notebook 固定包含：

```
Cell 1: Markdown
  ## {文件描述}
  输入：{input 表和字段}
  输出：{output 表}

Cell 2..N: Code（每个主要步骤一个）
  # TODO: {伪代码对应步骤描述}
  # 输入：{具体输入表}
  # 输出：{具体输出表}
  # 参考 pseudocode.md · {章节名}

最后一个 Cell: Code
  # Dry Run · 验证
  # 验证通过后删除此 Cell
  # TODO: 填充采样查询和行数检查
```

## TODO 注释规范

TODO 注释是 Copilot 填充代码的指令，格式要精确：

```python
# TODO: INNER JOIN stg_orders 和 stg_customers on customer_id
#       过滤 stg_customers.type = 'VIP'
#       NULL 处理：INNER JOIN 自动排除
#       输出写入 int_vip_orders
#       输出字段：order_id, customer_id, salesperson_id, amount, order_date
# 参考 pseudocode.md · 21_transform_filter.ipynb
```

## 00_init.ipynb 模板

完整代码，包含：
- 路径配置（LIB_DIR、CAMPAIGN_DIR 等）
- lib 导入
- TABLES 列表（从首次选表结果注入）
- DuckDB 连接（调用 lib/db.py）
- sync_parquet 调用
- register_parquet_views 调用
- 配置加载（读取 parsed.json）

## 99_master.ipynb 模板

完整代码，包含：
- 按编号顺序列出所有 Notebook 文件
- 用 `jupyter nbconvert --execute` 逐个执行
- 执行失败立即中止并打印错误

## 同时生成的其他文件

骨架生成时一并生成：
- `pseudocode.md`（写入 Prg/ 目录）
- `.github/`（从共享盘复制对应 prompts_version）
- `campaign.code-workspace`（含 Campaign 目录 + lib 目录）
- 空目录：`Input/DB/`、`Input/Offline/`、`Log/`、`Out/`

## 关键设计决策

- 骨架生成不用 LLM，把不稳定性隔离在 Copilot 填充阶段
- TODO 注释精确到字段级，Copilot 不需要猜测任何业务细节
- Dry Run Cell 自动生成，提醒用户验证每层输出

## 相关附录

→ 见 [appendix/notebook_generator.md](../appendix/notebook_generator.md)
