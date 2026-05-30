# 04.07 · VS Code 工作流

## 职责

定义 VS Code 阶段的工作方式，包括 workspace 配置、Copilot 填充流程和 Dry Run 验证。

## Workspace 配置

WebApp 生成 `campaign.code-workspace`，包含两个文件夹：

```json
{
  "folders": [
    { "name": "Campaign · {campaign_name}", "path": "." },
    { "name": "lib · {lib_version}",        "path": "../../lib/{lib_version}" }
  ]
}
```

- Campaign 目录和 lib 同时挂载，Copilot 能直接读到 lib 函数实现
- VS Code 调起时指向此文件，以 workspace 模式打开
- Copilot 自动加载 `.github/copilot-instructions.md`

## 调起方式

```
vscode://file/{campaign.code-workspace 的绝对路径}
```

Windows 路径格式：`C:\projects\...` → `vscode://file/C:/projects/...`

## Prompt 文件

从共享盘复制到 Campaign 目录的 `.github/prompts/`：

| 文件 | 触发命令 | 用途 |
|---|---|---|
| `01-fill-notebook.prompt.md` | `/fill-notebook` | 填充所有 TODO Cell |
| `02-fill-single-cell.prompt.md` | `/fill-single-cell` | 填充当前 Cell |
| `03-validate-layer.prompt.md` | `/validate-layer` | 验证某层输出 |
| `04-sync-tables.prompt.md` | `/sync-tables` | 检查 TABLES 是否和伪代码一致 |
| `05-debug-cell.prompt.md` | `/debug-cell` | 分析报错原因 |

## Copilot 填充流程

```mermaid
flowchart TD
    A[用户触发 /fill-notebook] --> B[Copilot 读取\nparsed.json + pseudocode.md]
    B --> C[扫描 TODO Cell\n汇报待填充清单]
    C --> D[用户确认]
    D --> E[按依赖顺序逐文件处理]
    E --> F[读取对应伪代码章节]
    F --> G[读取前置 Cell 已有表]
    G --> H[生成代码\n替换 TODO Cell]
    H --> I[追加 Dry Run Cell]
    I --> J{还有文件？}
    J -->|是| E
    J -->|否| K[汇总报告]
```

**填充顺序**：按依赖关系分批，抽取层完成后才处理加工层

## Dry Run 机制

每个写表 Cell 后自动追加验证 Cell：

```mermaid
flowchart LR
    A[写表 Cell\nCREATE TABLE stg_orders] --> B[Dry Run Cell\n采样 1000 行验证]
    B --> C{结果合理？}
    C -->|是| D[运行正式写表 Cell\n删除 Dry Run Cell]
    C -->|否| E[告知 Copilot 问题\n修改后重试]
```

Dry Run Cell 内容：
- 把写表 SQL 转为采样查询（LIMIT 1000）
- 打印行数、字段名、前 5 行数据
- 标注「验证通过后删除此 Cell」

## 表管理

首次生成后，表管理完全在 VS Code 中进行：

- 修改 `00_init.ipynb` 顶部的 `TABLES` 列表
- 重新运行 `00_init.ipynb` 的初始化 Cell
- sync_parquet 和 register_parquet_views 自动处理新增/删除的表

版本更新时若涉及新表，LLM 会在对话中明确提示，不会自动处理。

## 关键设计决策

- workspace 挂载 lib 目录，让 Copilot 能读到函数实现而不只是签名
- Prompt 文件手动触发，给用户控制感
- Dry Run 在填充时自动追加，降低用户遗忘验证的风险
- 依赖顺序填充，确保 Copilot 在生成加工层时能正确引用抽取层的表

## 注意事项

- Prompt 触发语法需实际测试确认（⏳ 待验证）
- Copilot 模型优先使用 Claude Sonnet，复杂 SQL 质量更高
- 生成的代码是草稿，用户必须逐层运行验证，不能直接信任
