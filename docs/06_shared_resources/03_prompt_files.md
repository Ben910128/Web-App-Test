# 06.03 · Prompt 文件

## 分发方式

- 存放在共享盘 `\\server\shared\.github\{version}\`
- WebApp 生成骨架时复制对应版本到 Campaign 目录的 `.github\`
- 版本在 `metadata.json` 的 `prompts_version` 字段锁定
- 更新时只需更新共享盘，新 Campaign 自动使用新版本

## 版本管理

```
\\server\shared\.github\
  /v1.0/
    copilot-instructions.md
    /prompts/
      01-fill-notebook.prompt.md
      02-fill-single-cell.prompt.md
      03-validate-layer.prompt.md
      04-sync-tables.prompt.md
      05-debug-cell.prompt.md
  /v1.1/
    ...
```

与 lib 版本独立管理，可以单独升级。

## 文件说明

| 文件 | 用途 | 触发方式 |
|---|---|---|
| `copilot-instructions.md` | 全局指令，自动注入 | 打开 workspace 自动生效 |
| `01-fill-notebook.prompt.md` | 填充所有 TODO Cell | `/fill-notebook` |
| `02-fill-single-cell.prompt.md` | 填充当前 Cell | `/fill-single-cell` |
| `03-validate-layer.prompt.md` | 验证某层输出 | `/validate-layer` |
| `04-sync-tables.prompt.md` | 检查 TABLES 列表 | `/sync-tables` |
| `05-debug-cell.prompt.md` | 分析报错 | `/debug-cell` |

## copilot-instructions.md 内容要点

- 角色定位（数据工程助手）
- 工作目录约定（各目录的用途）
- 表命名约定（stg_/int_/mart_）
- Notebook 编号约定
- SQL 规范（DuckDB 语法、CTE、NULL 处理）
- Python 规范（pyecharts、导出路径）
- 行为准则（先读文件再生成、不确定先问）

## Prompt 文件的 Frontmatter

```yaml
---
mode: agent
description: 填充当前 Campaign 所有 Notebook 的 TODO Cell
tools:
  - read_file
  - write_file
  - list_directory
---
```

## 注意事项

- Prompt 触发语法需实际测试确认（⏳ 待验证，不同 Copilot 版本可能不同）
- 旧 Campaign 如需使用新版 Prompt，手动从共享盘复制覆盖 `.github\` 目录
- copilot-instructions.md 变更会影响所有新 Campaign，需谨慎修改
