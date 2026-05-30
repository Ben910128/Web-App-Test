# 06.01 · lib · 通用代码库

## 职责

提供跨 Campaign 复用的 Python 工具函数，统一数据处理行为。

## 设计原则

- **只放 .py 文件**，不引入模板引擎
- 所有动态 SQL 用 Python 函数返回字符串
- 每个函数必须有完整的 docstring（函数签名自动提取给 Copilot）
- 共享盘只读，Campaign 直接引用，不复制到本地

## 版本管理

```
\\server\shared\lib\
  /v1.0/          ← 当前版本
  /v1.1/          ← 升级后新版本
```

- Campaign 创建时在 `metadata.json` 中锁定 `lib_version`
- 旧 Campaign 不受新版本影响
- 升级时复制旧版本目录，在新目录中修改

## 目录结构

```
lib/v1.0/
  __init__.py
  version.txt          ← 版本号 "v1.0"
  db.py                ← DuckDB 连接封装
  export.py            ← Excel/CSV 导出
  logger.py            ← 日志工具
  parquet.py           ← sync_parquet + register_parquet_views
  charts.py            ← pyecharts 图表模板
  sql_extract.py       ← 抽取层通用 SQL 函数
  sql_transform.py     ← 加工层通用 SQL 函数
  sql_output.py        ← 输出层通用 SQL 函数
```

## 各模块职责

| 模块 | 主要函数 | 说明 |
|---|---|---|
| db.py | `get_connection()` | 统一配置 DuckDB（内存/线程/时区） |
| parquet.py | `sync_parquet()` | 从共享盘同步 Parquet 到本地 |
| parquet.py | `register_parquet_views()` | 注册 Parquet 为 DuckDB 视图 |
| logger.py | `get_logger()` | 同时输出到文件和控制台 |
| export.py | `to_excel()` `to_csv()` | 导出结果到 Out/ 目录 |
| charts.py | `bar_chart()` `line_chart()` | pyecharts 图表模板 |
| sql_extract.py | `build_date_filter()` | 生成日期过滤 SQL 片段 |
| sql_extract.py | `build_status_filter()` | 生成状态过滤 SQL 片段 |
| sql_transform.py | `join_tables()` | 生成通用 JOIN SQL |
| sql_transform.py | `aggregate_by()` | 生成聚合 SQL |

## 函数签名注入 Prompt

WebApp 在构建 System Prompt 时自动反射 lib 函数签名：

```mermaid
flowchart LR
    A[lib/*.py] -->|inspect 反射| B[函数名 + 参数 + docstring 第一行]
    B -->|格式化| C[注入 System Prompt]
    C --> D[LLM 知道可用的工具函数]
```

同时用 pdoc 生成 HTML 文档放共享盘，开发人员查阅。

## 使用方式

在 `00_init.ipynb` 中：

```python
import sys
from pathlib import Path

LIB_DIR = Path("../../lib/v1.0")   # 共享盘路径，生成时注入
sys.path.insert(0, str(LIB_DIR))

from db      import get_connection
from parquet import sync_parquet, register_parquet_views
from logger  import get_logger
```

## lib 的边界

**放进 lib 的**：跨 Campaign 反复用到的通用逻辑
**不放进 lib 的**：Campaign 特有的业务 SQL，直接写在 Notebook 里

## 注意事项

- lib 初始函数需要在开发第一个 Campaign 前写好
- docstring 是唯一维护点，自动生成 Prompt 上下文和文档
- 修改 lib 时必须升级版本号，不能直接修改已发布的版本

## 相关附录

→ 见 [appendix/lib_functions.md](../appendix/lib_functions.md)
