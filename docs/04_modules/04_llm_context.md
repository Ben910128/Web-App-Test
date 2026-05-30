# 04.04 · LLM 上下文管理

## 职责

管理与 AI Factory 的交互，维护对话上下文，确保 LLM 始终有足够的信息生成准确结果。

## 输入 / 输出

- **输入**：用户消息 + 当前 Session 状态
- **输出**：LLM 回复 + 更新的对话历史

## 上下文分层

```mermaid
graph TD
    A[System Prompt · 静态] --> E[每次调用]
    B[Messages · 动态] --> E
    A --> A1[解析结果]
    A --> A2[数据字典·已选表字段]
    A --> A3[lib 函数签名]
    B --> B1[第1轮·永久保留]
    B --> B2[最近N轮·滚动]
```

### System Prompt 构成

| 内容 | 时机 |
|---|---|
| 解析结果（parsed.json） | 进入阶段 2 时注入 |
| 表清单 + 别名 | 始终注入 |
| 已选表的字段详情 | 用户确认选表后追加 |
| lib 函数签名 | 进入阶段 2 时注入 |
| 伪代码（版本更新时） | 有旧版本时注入 |
| diff 摘要（版本更新时） | 有旧版本时注入 |

### 数据字典加载策略

- **不全量加载**，只注入用户选定的表的字段
- 第一阶段：只注入表名 + 别名 + 描述（不含字段）
- 用户确认选表后：动态加载该表的字段详情追加进 System Prompt

## 选表流程

```mermaid
flowchart TD
    A[LLM 分析业务逻辑] --> B[基于表清单+别名\n建议涉及的表]
    B --> C[用户确认/增删]
    C --> D[加载选定表的字段]
    D --> E[重建 System Prompt]
    E --> F[LLM 确认具体字段]
```

**仅首次生成时在 WebApp 选表**，后续版本更新时用户在 `00_init.ipynb` 手动维护 TABLES 列表。

## 中途增删表

**增加表**：
- 对话历史插入系统消息（role: user）：「已新增 xxx 表，字段信息已更新」
- 重建 System Prompt

**删除表**：
- 对话历史插入系统消息
- 重建 System Prompt
- 检查伪代码是否引用该表，若是提示用户「是否重新生成伪代码」

## 对话历史管理

```mermaid
flowchart LR
    A[第1轮\n逻辑摘要] -->|永久保留| E[发送给 LLM]
    B[第2-N轮] -->|超出时裁剪旧轮次| E
```

- 第 1 轮（LLM 输出的逻辑摘要）永久保留
- 超出 20 轮时，保留第 1 轮 + 最近 N 轮
- 对话历史实时写入 `chat_history.json`

## LLM 调用

- 使用 AI Factory 内部 endpoint（OpenAI 兼容格式）
- 超时重试：最多 3 次，指数退避（2s / 4s / 8s）
- 失败时保存原始请求和响应到 `Log/llm_requests/`
- JSON 解析失败时多策略容错

## 版本更新时的特殊处理

System Prompt 额外注入：
- 旧版本的 pseudocode.md 内容
- diff 摘要（变动字段列表）

LLM 行为要求：
- 只针对变动部分重新确认
- 未变动部分直接保留
- 若涉及新表，明确告知用户需手动在 `00_init.ipynb` 中注册

## 关键设计决策

- System Prompt 承载静态上下文，Messages 承载对话历史，两者职责分离
- 第 1 轮永久保留是因为它包含 LLM 对整体逻辑的理解，是后续对话的基础
- 选表后重建 System Prompt 而不是追加，确保 LLM 看到的是完整一致的上下文

## 相关附录

→ 见 [appendix/llm_service.md](../appendix/llm_service.md)
