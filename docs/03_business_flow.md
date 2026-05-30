# 03 · 业务流程

## 端到端流程

```mermaid
flowchart TD
    A[登录 · 工号验证] --> B

    subgraph WebApp
        B[阶段 1 · Word 校对]
        C[确认入库]
        D[阶段 2 · 逻辑梳理 + 伪代码]
        E[阶段 3 · Notebook 结构确认]
        F[阶段 4 · 骨架生成]
        B -->|用户点击确认| C
        C --> D
        D -->|伪代码确认| E
        E -->|结构确认| F
    end

    F -->|调起 VS Code| G

    subgraph VS Code
        G[Copilot 填充代码]
        H[逐层运行验证]
        I[AI Coding 迭代]
        G --> H
        H --> I
    end
```

## 阶段说明

### 阶段 1 · Word 校对

**界面**：两栏（Word 预览 + 可编辑解析结果）

**输入**：original.docx  
**输出**：draft.json（人工校验过的解析结果）

**人工介入**：
- 对照原文逐项核对解析结果
- 发现错误直接修改（checkbox/下拉/文本/列表/表格）
- 编辑自动保存草稿，不需要手动保存

**版本更新时**：变动字段黄色高亮，新增字段绿色标记

---

### 确认入库

**触发**：用户点击「确认」按钮

**执行动作**（原子操作）：
- 生成 Campaign ID
- 创建 Campaign 目录树
- 输出 parsed.json
- 旧版本归档到 bak/（版本更新时）

---

### 阶段 2 · 逻辑梳理 + 伪代码

**界面**：三栏（解析结果只读 + LLM 对话 + 伪代码）

**输入**：parsed.json + 数据字典表清单  
**输出**：pseudocode.md（精确到字段级）

**三个人工介入点**：

```mermaid
flowchart LR
    A[LLM 输出逻辑摘要\n列出不确定项] -->|用户确认逻辑| B
    B[LLM 建议涉及的表\n仅首次选表] -->|用户确认表和字段| C
    C[LLM 生成精确伪代码] -->|用户确认伪代码| D[进入阶段 3]
```

**伪代码精确度要求**：
- 输入：来源表名 + 用到的字段
- 处理：关联方式、过滤条件（含枚举值）、聚合方式、NULL 处理
- 输出：目标表名 + 输出字段列表

**版本更新时**：LLM 带入旧伪代码 + diff，只聚焦变动部分

---

### 阶段 3 · Notebook 结构确认

**界面**：两栏（伪代码只读 + LLM 建议文件拆分）

**输入**：pseudocode.md  
**输出**：锁定的文件列表（含每个文件的输入输出定义）

**用户操作**：可合并、拆分、重命名、调整层次归属

**Notebook 编号规范**：

| 编号段 | 层次 | 输出表前缀 |
|---|---|---|
| 00 | 初始化（固定） | — |
| 11-19 | 抽取层 | stg_* |
| 21-29 | 加工层 | int_* |
| 31-39 | 输出层 | mart_* + Out/ |
| 41-49 | 分析层 | — |
| 99 | 主控（固定） | — |

---

### 阶段 4 · 骨架生成

**触发**：用户点击「生成骨架」

**执行动作**：
- 00_init.ipynb：完整代码（固定模板）
- 1x/2x/3x/4x：只有 TODO Cell 的骨架
- 99_master.ipynb：完整代码（固定模板）
- pseudocode.md：写入 Prg/ 目录
- .github/：从共享盘复制对应版本
- campaign.code-workspace：生成

**不涉及 LLM**，纯模板生成，稳定可靠

---

### VS Code · AI Coding

**触发**：WebApp 调起 VS Code，打开 campaign.code-workspace

**流程**：

```mermaid
flowchart TD
    A[VS Code 打开 workspace] --> B[Copilot 加载 copilot-instructions.md]
    B --> C[用户触发 /fill-notebook]
    C --> D[Copilot 读取 parsed.json + pseudocode.md]
    D --> E[逐文件填充 TODO Cell]
    E --> F[每个 Cell 自动追加 Dry Run Cell]
    F --> G[用户逐层运行验证]
    G -->|有问题| H[Copilot Chat 对话修改]
    H --> G
    G -->|验证通过| I[进入下一层]
```

## 版本更新流程

```mermaid
flowchart TD
    A[用户点击「上传新版本」] --> B[上传新 Word]
    B --> C[解析 + 生成 diff]
    C --> D[校对页面\n变动字段高亮]
    D --> E[用户确认]
    E --> F[当前内容归档到 bak/]
    F --> G[重新走阶段 2/3/4\nLLM 带入旧伪代码 + diff]
    G --> H{是否基于旧 Notebook？}
    H -->|基于旧版本| I[复用未变动 Cell\n变动 Cell 加 ⚠️ 注释]
    H -->|重新生成| J[完全基于新伪代码]
```
