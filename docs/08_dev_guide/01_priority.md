# 08.01 · 开发优先级

## 阶段划分

### Phase 1 · 核心解析流程

目标：Word 上传 → 校对 → 确认入库跑通

1. 后端基础结构（FastAPI 入口、配置、用户服务）
2. Word 解析（word_parser · 控件 + 分段 + 富文本）
3. Session 管理（草稿读写、自动保存）
4. 文档 API（上传、解析、字段修改、确认）
5. 前端 LoginPage + TaskListPage
6. 前端 ReviewPage（Word 预览 + 可编辑解析结果）
7. 确认入库（Campaign 目录创建、parsed.json 输出）

**验收标准**：能完整走通「上传 Word → 校对 → 生成 parsed.json」

---

### Phase 2 · LLM 逻辑梳理

目标：伪代码生成流程跑通

8. LLM 服务封装（AI Factory 代理、重试、容错）
9. 数据字典加载（Excel 解析、内存索引、签名提取）
10. 前端 AnalysisPage（三栏布局 + LLM 对话 + 伪代码编辑）
11. 选表交互（搜索、确认、增删）
12. 伪代码生成和保存

**验收标准**：能完整走通「LLM 对话 → 确认伪代码 → 保存 pseudocode.md」

---

### Phase 3 · Notebook 生成和 VS Code 对接

目标：从 WebApp 到 VS Code 的完整链路

13. 前端 StructurePage（Notebook 结构确认）
14. 骨架生成（纯模板，00_init + TODO Cell + 99_master）
15. .github 复制和 .code-workspace 生成
16. VS Code URL 调起
17. lib 基础函数（db / parquet / logger / export）

**验收标准**：能完整走通「确认结构 → 生成骨架 → 调起 VS Code → Copilot 填充」

---

### Phase 4 · 版本管理和完善

目标：支持多版本、完善错误处理

18. diff 生成（新旧 parsed.json 对比）
19. 版本备份（bak 目录管理）
20. 版本更新流程（前端高亮 + LLM 带入旧伪代码）
21. Session 清理脚本（6 个月归档）
22. 错误处理完善
23. 启动健康检查

**验收标准**：支持 Campaign 版本更新，系统稳定可用

## 并行开发建议

Phase 1 完成后，Phase 2 的前端和后端可以并行：
- 前端：AnalysisPage 布局和交互
- 后端：LLM 服务和数据字典

Phase 3 中，lib 函数和骨架生成逻辑可以并行开发。
