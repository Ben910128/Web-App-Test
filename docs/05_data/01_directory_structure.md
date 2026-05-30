# 05.01 · 目录结构

## Campaign 目录（用户本地）

```
/{campaign_id}_{campaign_name}/
  metadata.json                    ← Campaign 元数据
  result.db                        ← DuckDB 查询结果（运行时生成）
  campaign.code-workspace          ← VS Code workspace 配置

  /Doc/
    original.docx                  ← 当前版本 Word

  /Input/
    /DB/                           ← 本地 Parquet（sync 后生成）
      orders/                      ← 分区表：目录形式
        /year=2026/month=01/
          part-0000.parquet
      customers.parquet             ← 单文件表
    /Offline/                      ← 用户自有 Excel/CSV

  /Log/                            ← 运行日志（运行时生成）
    notebook_run.log
    /llm_requests/                 ← LLM 调用记录（WebApp 阶段）
      20260529_102301_analyze.json
      20260529_104512_failed.txt

  /Out/                            ← 导出文件（运行时生成）
    result_20260529.xlsx

  /Prg/
    parsed.json                    ← 人工校验过的解析结果
    pseudocode.md                  ← 精确伪代码
    /src/
      00_init.ipynb                ← 完整代码（固定模板）
      11_extract_orders.ipynb      ← TODO Cell 骨架
      12_extract_customers.ipynb
      21_transform_filter.ipynb
      22_transform_aggregate.ipynb
      31_output_main.ipynb
      41_analysis_chart.ipynb
      99_master.ipynb              ← 完整代码（固定模板）
    /SAS/                          ← 预留，暂时为空

  .github/
    copilot-instructions.md
    /prompts/
      01-fill-notebook.prompt.md
      02-fill-single-cell.prompt.md
      03-validate-layer.prompt.md
      04-sync-tables.prompt.md
      05-debug-cell.prompt.md

  /bak/                            ← 版本归档（保留最近 3 个）
    /v1_20260415_091530/
      metadata.json
      /Doc/original.docx
      /Prg/...
      /Input/Offline/...
      /Log/...
      /Out/...
    /v2_20260522_143012/
      ...
```

## WebApp 数据目录（本地）

```
/webapp/data/
  users.json                       ← 用户配置
  /sessions/
    /{session_id}/
      session.json                 ← Session 核心状态
      chat_history.json            ← LLM 对话历史
      draft.json                   ← 解析结果草稿
    /archive/                      ← 超过 6 个月的归档
      {id}_{campaign}_{date}.zip
```

## 共享盘目录（只读）

```
\\server\shared\
  /lib/
    /v1.0/
      __init__.py
      db.py
      export.py
      logger.py
      parquet.py
      charts.py
      sql_extract.py
      sql_transform.py
      sql_output.py
      version.txt
    /v1.1/
  /.github/
    /v1.0/
      copilot-instructions.md
      /prompts/
        01-fill-notebook.prompt.md
        ...
    /v1.1/
  /parquet/                        ← 源数据
    /orders/
      /year=2026/month=01/
        part-0000.parquet
    customers.parquet
    ...
  data_dictionary.xlsx
  /webapp/                         ← WebApp 源码分发
    main.py
    requirements.txt
    start.bat
    /frontend/dist/
    /backend/
```

## 目录生命周期

```mermaid
flowchart LR
    A[WebApp 确认入库] -->|创建| B[Campaign 目录骨架]
    B -->|骨架生成后| C[复制 .github + 生成 .code-workspace]
    C -->|VS Code 打开后| D[sync_parquet 填充 Input/DB/]
    D -->|运行 Notebook 后| E[生成 result.db + Log/ + Out/]
    E -->|版本更新时| F[当前内容进 bak/]
```
