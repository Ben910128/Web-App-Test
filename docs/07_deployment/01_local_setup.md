# 07.01 · 本地部署

## 部署方式

每个开发人员在**本地运行 WebApp**，不共用服务器。

```mermaid
graph LR
    subgraph 张三的电脑
        W1[WebApp · localhost:8000]
        P1[C:/projects/]
    end
    subgraph 李四的电脑
        W2[WebApp · localhost:8000]
        P2[C:/projects/]
    end
    subgraph 共享盘
        S[lib · parquet · .github · data_dictionary]
    end
    W1 -->|只读| S
    W2 -->|只读| S
```

## 首次安装

1. 从共享盘复制 WebApp 源码到本地
2. 双击 `start.bat` 首次运行（自动创建虚拟环境并安装依赖）
3. 配置 `.env` 文件（共享盘路径、工作目录、LLM API）
4. 浏览器访问 `http://localhost:8000`

## .env 配置

```
SHARED_DIR=\\server\shared
WORKSPACE_DIR=C:/Users/zhangsan/projects
LLM_API_URL=https://...
LLM_API_KEY=your-key-here
DEFAULT_LIB_VERSION=v1.0
DEFAULT_PROMPTS_VERSION=v1.0
```

## 启动脚本（start.bat）

- 检查 Python 环境
- 首次运行时创建虚拟环境并安装依赖
- 启动 FastAPI（`uvicorn main:app --port 8000`）
- 打印访问地址

## 更新 WebApp

从共享盘运行更新脚本：
```
\\server\shared\webapp\update.bat
```

或手动从共享盘覆盖本地 WebApp 目录，重新启动。

## 启动时健康检查

WebApp 启动时自动检查：

| 检查项 | 失败处理 |
|---|---|
| 共享盘可访问 | 警告，不阻止启动 |
| data_dictionary.xlsx 存在 | 警告 |
| lib 目录存在 | 警告 |
| .env 配置完整 | 错误，阻止启动 |
| workspace_dir 存在 | 错误，阻止启动 |

健康检查结果可通过 `http://localhost:8000/health` 查看。

## 用户登录

- 输入工号登录，无密码
- users.json 由管理员预先维护
- 首次登录提示设置工作目录

## 注意事项

- WebApp 不需要开机自启，手动启动即可
- 端口冲突时修改 `.env` 中的端口配置
- VPN 访问时共享盘路径可能需要调整
