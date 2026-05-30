# 04.02 · Campaign 管理

## 职责

管理 Campaign 的创建、目录结构、版本更新和备份。

## 输入 / 输出

- **输入**：用户确认的 draft.json + 用户配置（工作目录）
- **输出**：Campaign 目录树 + metadata.json + parsed.json

## Campaign ID

格式为「公式 + 自增序列号」：

- 序列号三位补零（001 / 002 / 003）
- 序列号通过独立计数文件实现全局递增
- **公式细节待业务确认** ⏳

## 目录结构

```
/{campaign_id}_{campaign_name}/
  metadata.json
  /Doc/
    original.docx
  /Input/
    /DB/                 ← Parquet（不进 bak）
    /Offline/            ← 用户自有文件
  /Log/
  /Out/
  /Prg/
    parsed.json
    pseudocode.md
    /src/
      00_init.ipynb
      1x_*.ipynb
      ...
      99_master.ipynb
    /SAS/                ← 预留
  .github/
    copilot-instructions.md
    /prompts/
  campaign.code-workspace
  result.db
  /bak/
```

## 创建流程

```mermaid
flowchart TD
    A[用户点击「确认」] --> B[生成 Campaign ID]
    B --> C[创建目录树]
    C --> D[写入 parsed.json]
    D --> E[写入 metadata.json]
    E --> F[复制 .github 从共享盘]
    F --> G[生成 campaign.code-workspace]
    G --> H[创建空目录\nInput/DB Input/Offline Log Out]
```

- 目录创建失败立即中止并清理已创建内容
- campaign_name 中非法字符（`\ / : * ? " < > |`）替换为下划线

## metadata.json 结构

```
campaign_id       Campaign ID
campaign_name     Campaign 名称
employee_id       创建人工号
version           当前版本号
lib_version       lib 版本（创建时锁定）
prompts_version   Prompt 版本（创建时锁定）
status            parsing / reviewing / analysis / structure / done
created_at        首次创建时间
confirmed_at      最近一次确认时间
versions          历史版本记录列表
```

## 版本更新

```mermaid
flowchart TD
    A[上传新 Word] --> B[解析 + 生成 diff]
    B --> C{有旧版本？}
    C -->|是| D[当前内容归档到 bak/]
    C -->|否| E[跳过归档]
    D --> F[version + 1]
    E --> F
    F --> G[更新 metadata.json]
    G --> H[覆盖 Doc/original.docx]
```

## 备份策略

- 版本更新时，**除 bak/ 和 Input/DB/ 之外**全部进 bak
- bak 目录命名：`v{version}_{YYYYmmdd_HHMMss}/`
- 保留最近 **3 个版本**，超出自动清理

```mermaid
flowchart LR
    A[当前内容] -->|归档| B[bak/v2_20260522/]
    B --> C{bak 版本数 > 3？}
    C -->|是| D[删除最旧版本]
    C -->|否| E[保留]
```

## VS Code 调起

- 骨架生成完成后，前端调起 VS Code
- 打开 `campaign.code-workspace`（而非单个目录）
- Windows 路径转换：`C:\projects\...` → `vscode://file/C:/projects/...`
- 浏览器弹出确认框后 VS Code 以 workspace 模式打开

## 关键设计决策

- campaign_name 来自 Word 解析结果（具体字段位置待确认 ⏳）
- lib 和 prompts 版本在创建时锁定，旧 Campaign 不受新版本影响
- Doc/original.docx 始终是当前版本，旧版本在 bak/ 里

## 相关附录

→ 见 [appendix/campaign_service.md](../appendix/campaign_service.md)
