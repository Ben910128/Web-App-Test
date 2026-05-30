# 04.03 · Session 管理

## 职责

管理用户在 WebApp 中的操作状态，支持跨会话恢复。

## 输入 / 输出

- **输入**：用户操作（字段修改、对话、伪代码编辑）
- **输出**：持久化的 session 文件（实时保存）

## 存储结构

```
/webapp/data/sessions/
  /{session_id}/
    session.json          ← 核心状态
    chat_history.json     ← LLM 对话历史
    draft.json            ← 解析结果草稿
  /archive/               ← 超过 6 个月的归档
    {session_id}_{campaign_id}_{date}.zip
```

### session.json 关键字段

```
session_id        唯一标识
employee_id       操作用户
campaign_id       对应的 Campaign
campaign_name     Campaign 名称
stage             当前阶段
selected_tables   已选择的数据表
notebook_structure  确认的文件结构
pseudocode        当前伪代码内容
created_at        创建时间
updated_at        最后更新时间
```

### 阶段枚举

```
parsing     → 解析中（Word 上传后）
reviewing   → 校对中（解析完成）
analysis    → 逻辑梳理中
structure   → 结构确认中
done        → 骨架生成完成
```

## 自动保存机制

```mermaid
flowchart LR
    A[用户操作] -->|防抖 1 秒| B[PATCH /api/sessions/save]
    B --> C[更新对应 JSON 文件]
```

**触发保存的时机**：
- 用户修改解析结果字段
- LLM 回复后追加对话历史
- 伪代码内容变化
- 选表变化
- 阶段切换

## 状态恢复

```mermaid
flowchart TD
    A[用户打开任务列表] --> B[扫描所有 session.json]
    B --> C[过滤当前用户的 Session]
    C --> D[按 updated_at 倒序展示]
    D --> E[用户点击某个任务]
    E --> F[读取 session + chat + draft]
    F --> G[根据 stage 跳转到对应页面]
    G --> H[注入前端状态\n对话历史 / 伪代码 / 选表]
```

**恢复内容**：
- 解析结果草稿（draft.json）
- 完整对话历史（chat_history.json）
- 伪代码草稿（session.json.pseudocode）
- 已选表（session.json.selected_tables）
- 当前阶段（session.json.stage）

## 清理策略

```mermaid
flowchart TD
    A[定期运行清理脚本] --> B{updated_at 距今}
    B -->|< 6 个月| C[保留，不处理]
    B -->|>= 6 个月| D[压缩成 zip]
    D --> E[移入 archive/]
    E --> F[删除原目录]
```

- 清理脚本手动运行，不自动触发
- 归档文件命名：`{session_id}_{campaign_id}_{date}.zip`
- 归档文件不自动删除，手动清理

## 并发安全

- 每人本地运行 WebApp，不存在多用户并发写同一 Session 的情况
- users.json 的多人并发写入用 portalocker 文件锁保护

## 关键设计决策

- Session 和 Campaign 是不同的概念：Session 是操作记录，Campaign 是业务实体
- 一个 Campaign 的每个版本对应一个 Session
- 草稿不进 Campaign 目录，只有确认后才写入

## 相关附录

→ 见 [appendix/session_manager.md](../appendix/session_manager.md)
