# 02 · 系统架构

## 整体架构

```mermaid
graph TB
    subgraph 用户本地
        B[浏览器 · WebApp]
        W[WebApp · localhost:8000]
        V[VS Code]
        B <-->|HTTP| W
        W -->|调起| V
    end

    subgraph 共享盘
        LIB[lib · 通用代码库]
        GH[.github · Prompt 文件]
        PQ[parquet · 源数据]
        DD[data_dictionary.xlsx]
    end

    subgraph 用户工作目录
        CD[Campaign 目录]
        RDB[result.db]
    end

    W -->|生成文件| CD
    V -->|读取| CD
    V -->|sync| PQ
    V -->|读取| LIB
    V -->|读取| GH
    W -->|读取| DD
    W -->|读取| LIB
```

## 组件职责

| 组件 | 职责 | 技术 |
|---|---|---|
| WebApp 前端 | 校对界面、逻辑梳理、伪代码确认、结构确认 | React + TypeScript + Tailwind |
| WebApp 后端 | Word 解析、Session 管理、LLM 代理、骨架生成 | FastAPI + Python |
| AI Factory | LLM 推理 | OpenAI 兼容格式 |
| VS Code | AI Coding、Notebook 执行 | Copilot Chat + Jupyter |
| 共享盘 | lib、Prompt、Parquet、数据字典 | 文件系统（只读） |
| 用户工作目录 | Campaign 文件、运行结果 | 文件系统 |

## 技术栈

| 类别 | 选型 | 说明 |
|---|---|---|
| 前端 | React + TypeScript + Tailwind | — |
| Word 预览 | mammoth.js | 浏览器内转 HTML |
| 后端 | FastAPI + Python | — |
| Word 解析 | python-docx + lxml | 底层 XML 操作 |
| LLM | AI Factory（OpenAI 兼容） | 公司内部 endpoint |
| 查询引擎 | DuckDB | Notebook 内执行，支持 Parquet |
| 图表 | pyecharts | Notebook 内展示 |
| 编辑器 | VS Code + Copilot Chat | Claude Sonnet / Codex |

## 部署方式

每个开发人员在**本地运行 WebApp**，不共用服务器：

```mermaid
graph LR
    subgraph 张三的电脑
        W1[WebApp · :8000]
        P1[projects/]
    end
    subgraph 李四的电脑
        W2[WebApp · :8000]
        P2[projects/]
    end
    subgraph 共享盘
        S[lib / parquet / .github]
    end
    W1 --> S
    W2 --> S
```

- WebApp 源码从共享盘分发，各自本地运行
- Campaign 目录在各自本地，完全隔离
- 共享盘只读，所有人共用同一份 lib 和数据
