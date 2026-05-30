# 08.02 · 待确认事项

## 业务层面

| 事项 | 影响 | 状态 |
|---|---|---|
| Campaign ID 公式 | Campaign 目录命名、序列号生成逻辑 | ⏳ 待业务确认 |
| campaign_name 在 Word 中的位置 | FIELD_MAP 配置 | ⏳ 待看实际模板 |
| Word 标题关键词列表 | `config/headings.py` | ⏳ 待看实际模板 |
| FIELD_MAP 具体坐标映射 | `config/field_map.py` | ⏳ 待看实际模板 |

## 技术层面

| 事项 | 影响 | 状态 |
|---|---|---|
| LLM API 请求/响应格式 | `services/llm_service.py` | ⏳ 大概率 OpenAI 兼容，待验证细节 |
| Copilot Prompt 触发语法 | Prompt 文件的 frontmatter 和触发方式 | ⏳ 待实际测试 |
| VS Code Extension 白名单 | Copilot Chat、Jupyter 是否已在白名单 | ⏳ 待确认 |

## 资源层面

| 事项 | 影响 | 状态 |
|---|---|---|
| 数据字典初始填充 | 谁来填，什么时候填 | ⏳ 待安排 |
| lib 初始函数 | 谁来写，基于哪些 Campaign 需求 | ⏳ 待安排 |
| 共享盘路径 | `.env` 配置 | ⏳ 部署时确认 |
| Parquet 服务器路径 | `sync_parquet()` 配置 | ⏳ 部署时确认 |

## 确认后需要更新的文档

- Campaign ID 公式 → 更新 `04_modules/02_campaign.md`
- Word 模板信息 → 更新 `04_modules/01_word_parser.md`，新增 `config/field_map.py` 文档
- LLM API 格式 → 更新 `appendix/llm_service.md`
