# 附录 · API 接口清单

## 认证

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/api/auth/login` | 工号登录，返回用户信息 |
| PATCH | `/api/users/{employee_id}/workspace` | 更新工作目录 |

## 任务管理

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/tasks` | 任务列表（当前用户） |
| POST | `/api/tasks` | 新建任务，返回 session_id |
| GET | `/api/sessions/{session_id}/restore` | 恢复 Session 完整状态 |

## 文档处理

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/api/documents/upload` | 上传 Word，触发解析 |
| GET | `/api/documents/{session_id}` | 获取解析结果（含警告） |
| PATCH | `/api/documents/{session_id}/fields` | 修改字段值 |
| PATCH | `/api/documents/{session_id}/rich-text/{index}` | 修改富文本块 |
| POST | `/api/documents/{session_id}/confirm` | 确认入库，创建 Campaign 目录 |
| PATCH | `/api/sessions/{session_id}/save` | 自动保存草稿 |

## LLM 对话

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/api/llm/{session_id}/analyze` | 初始分析，返回逻辑摘要 |
| POST | `/api/llm/{session_id}/chat` | 对话，追加历史 |
| POST | `/api/llm/{session_id}/tables/confirm` | 确认选表，重建 System Prompt |
| POST | `/api/llm/{session_id}/tables/add` | 中途新增表 |
| POST | `/api/llm/{session_id}/tables/remove` | 中途删除表 |
| POST | `/api/llm/{session_id}/pseudocode` | 生成伪代码 |

## 数据字典

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/dictionary/tables` | 表清单（含别名） |
| GET | `/api/dictionary/search?keyword=` | 关键词搜索 |
| GET | `/api/dictionary/{table}/columns` | 表的字段详情 |

## Notebook 结构

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/api/structure/{session_id}/suggest` | LLM 建议文件拆分 |
| POST | `/api/structure/{session_id}/confirm` | 用户确认结构 |

## 骨架生成

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/api/skeleton/{session_id}/generate` | 生成所有骨架文件 |

## VS Code

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/api/vscode/{session_id}/open` | 返回 VS Code 调起 URL |

## 系统

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/health` | 健康检查，返回各依赖项状态 |

## 前端路由

| 路径 | 页面 |
|---|---|
| `/login` | 登录页 |
| `/tasks` | 任务列表 |
| `/tasks/:sessionId/review` | 阶段 1 · Word 校对 |
| `/tasks/:sessionId/analysis` | 阶段 2 · 逻辑梳理 |
| `/tasks/:sessionId/structure` | 阶段 3 · 结构确认 |
| `/tasks/:sessionId/skeleton` | 阶段 4 · 骨架生成完成 |

## 后端目录结构

```
/backend/
  main.py
  /api/
    auth.py
    documents.py
    llm.py
    structure.py
    skeleton.py
    dictionary.py
    vscode.py
  /services/
    word_parser.py
    diff_service.py
    campaign_service.py
    session_manager.py
    notebook_generator.py
    backup_service.py
    llm_service.py
    dictionary_service.py
    vscode_service.py
    lib_signature_extractor.py
  /config/
    settings.py
    field_map.py
    headings.py
  /scripts/
    init_users.py
    cleanup_sessions.py
    clean_bak.py
```

## 前端目录结构

```
/frontend/src/
  /pages/
    LoginPage.tsx
    TaskListPage.tsx
    ReviewPage.tsx
    AnalysisPage.tsx
    StructurePage.tsx
    SkeletonPage.tsx
  /components/
    /review/
      WordPreview.tsx
      ParsedFields.tsx
      RichTextEditor.tsx
      DiffHighlight.tsx
    /analysis/
      ParsedReadonly.tsx
      LLMChat.tsx
      PseudocodeEditor.tsx
      TableSelector.tsx
      DictionarySearch.tsx
    /structure/
      NotebookStructure.tsx
    /common/
      Layout.tsx
      Header.tsx
      TaskSidebar.tsx
      EditableField.tsx
  /hooks/
    useDocument.ts
    useLLMChat.ts
    useSession.ts
    useAutoSave.ts
  /api/
    auth.ts
    documents.ts
    llm.ts
    dictionary.ts
  /types/
    document.ts
    session.ts
    llm.ts
  /store/
    userStore.ts
    sessionStore.ts
  App.tsx
  main.tsx
```
