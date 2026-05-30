# 05.03 · 备份策略

## 核心原则

版本更新时，**除 `bak/` 和 `Input/DB/` 之外**的所有内容进 bak，保留最近 **3 个版本**。

## 备份内容

| 目录/文件 | 是否备份 | 原因 |
|---|---|---|
| `Doc/original.docx` | ✅ | 原始数据，进 bak |
| `Prg/` | ✅ | 代码和解析结果 |
| `Input/Offline/` | ✅ | 用户自有文件 |
| `Log/` | ✅ | 历史日志可追溯 |
| `Out/` | ✅ | 历史导出结果 |
| `metadata.json` | ✅ | 元数据 |
| `.github/` | ✅ | Prompt 文件 |
| `campaign.code-workspace` | ✅ | workspace 配置 |
| `result.db` | ✅ | 历史查询结果 |
| `Input/DB/` | ❌ | Parquet 可重新 sync |
| `bak/` | ❌ | 不递归备份 |

## 备份流程

```mermaid
flowchart TD
    A[用户上传新版本 Word] --> B[触发备份]
    B --> C[创建 bak/v{n}_{timestamp}/]
    C --> D[复制所有内容\n排除 bak/ 和 Input/DB/]
    D --> E[清理旧版本\n只保留最近 3 个]
    E --> F[version + 1]
    F --> G[覆盖当前内容\n开始新版本流程]
```

## bak 目录命名

```
bak/v{version}_{YYYYmmdd_HHMMss}/
```

示例：
```
bak/
  v1_20260415_091530/
  v2_20260522_143012/
  v3_20260529_102301/   ← 最新，保留
```

超出 3 个时，按修改时间排序，删除最旧的。

## Session 归档策略

WebApp 的 Session 数据单独管理：

| 时间 | 处理方式 |
|---|---|
| < 6 个月 | 完整保留在 `sessions/{id}/` |
| ≥ 6 个月 | 压缩成 zip 移入 `sessions/archive/` |

归档文件命名：`{session_id}_{campaign_id}_{date}.zip`

- 归档脚本手动运行，不自动触发
- 归档文件不自动删除，手动清理

## 注意事项

- result.db 可能较大，备份时注意磁盘空间
- 备份失败时中止版本更新流程，不能半途而废
- bak 目录不复制到用户本地（调起 VS Code 时只复制工作文件）
