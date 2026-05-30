# 07.02 · 日志规范

## 日志分层

| 层次 | 位置 | 内容 |
|---|---|---|
| WebApp 应用日志 | `webapp/logs/webapp.log` | 用户操作、系统事件、错误 |
| LLM 请求日志 | `Campaign/Log/llm_requests/` | LLM 调用记录 |
| Notebook 运行日志 | `Campaign/Log/notebook_run.log` | 数据处理过程 |

## WebApp 应用日志

**格式**：
```
{时间} | {级别} | {工号} | {消息}
2026-05-29 10:23:01 | INFO     | E001 | Word 上传完成
2026-05-29 10:23:05 | WARNING  | E001 | 字段 include_refund 解析失败，已跳过
2026-05-29 10:23:10 | ERROR    | E001 | LLM 调用超时，第 2 次重试
```

**记录内容**：
- 用户操作（上传、解析、确认、调起 VS Code）
- LLM 调用（开始、完成、重试、失败）
- 文件操作（目录创建、备份）
- 错误和异常

**保留策略**：按日滚动，保留 30 天

## LLM 请求日志

每次 LLM 调用单独存文件：

```
Campaign/Log/llm_requests/
  20260529_102301_analyze_ok.json      ← 成功
  20260529_103045_pseudocode_ok.json
  20260529_104512_structure_failed.txt ← 失败时保存原始响应
```

**成功时**存 JSON（包含 messages + response）  
**失败时**存原始文本（方便排查格式问题）

**保留策略**：保留 7 天，自动清理

## Notebook 运行日志

**格式**：
```
2026-05-29 10:23:01 | INFO     | 环境初始化开始
2026-05-29 10:23:02 | INFO     | ✓ 注册视图 orders（分区表）
2026-05-29 10:23:03 | INFO     | ✓ stg_orders: 125,432 行
2026-05-29 10:23:04 | WARNING  | ⚠️  stg_vip_orders: 0 行，请检查过滤条件
2026-05-29 10:23:10 | INFO     | ✓ 导出完成：Out/result_20260529.xlsx
```

同时输出到：
- 文件：`Campaign/Log/notebook_run.log`
- 控制台：Notebook Cell 输出（用户实时可见）

## 日志级别使用规范

| 级别 | 使用场景 |
|---|---|
| INFO | 正常操作完成、行数统计、阶段切换 |
| WARNING | 解析警告、结果为空、重试 |
| ERROR | 调用失败、文件操作失败、数据异常 |

## 注意事项

- 日志文件随 Campaign 目录一起备份（进 bak/）
- DuckDB 临时文件写入 `Log/duckdb_tmp/`，运行完成后自动清理
- 不在日志中记录敏感信息（API Key、用户密码）
