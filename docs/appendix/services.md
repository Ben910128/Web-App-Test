# 附录 · 关键服务代码示例

## campaign_service.py

```python
import json
import shutil
import zipfile
from pathlib import Path
from datetime import datetime

def create_campaign_directory(campaign_dir: Path) -> None:
    """创建 Campaign 目录树，失败时清理已创建内容"""
    SUBDIRS = [
        "Doc", "Input/DB", "Input/Offline",
        "Log", "Out", "Prg/src", "Prg/SAS", "bak"
    ]
    created = []
    try:
        for subdir in SUBDIRS:
            path = campaign_dir / subdir
            path.mkdir(parents=True)
            created.append(path)
    except Exception as e:
        for path in reversed(created):
            if path.exists():
                shutil.rmtree(path, ignore_errors=True)
        raise RuntimeError(f"目录创建失败：{e}")

def create_backup(campaign_dir: Path, version: int) -> Path:
    """版本更新前备份当前内容，清理超出3个的旧版本"""
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    bak_dir = campaign_dir / "bak" / f"v{version}_{timestamp}"
    bak_dir.mkdir(parents=True)

    SKIP = {"bak", "Input"}

    for item in campaign_dir.iterdir():
        if item.name in SKIP:
            continue
        dest = bak_dir / item.name
        if item.is_dir():
            shutil.copytree(item, dest)
        else:
            shutil.copy2(item, dest)

    # 保留最近 3 个
    versions = sorted(
        (campaign_dir / "bak").iterdir(),
        key=lambda p: p.stat().st_mtime,
        reverse=True
    )
    for old in versions[3:]:
        shutil.rmtree(old)

    return bak_dir

def sanitize_dirname(name: str) -> str:
    """清理 Windows 目录名非法字符"""
    import re
    return re.sub(r'[\\/:*?"<>|]', '_', name).strip()

def list_user_campaigns(workspace_path: Path, employee_id: str) -> list[dict]:
    """扫描用户工作目录下所有 Campaign"""
    campaigns = []
    for meta_file in workspace_path.glob("*/metadata.json"):
        try:
            meta = json.loads(meta_file.read_text(encoding="utf-8"))
            if meta.get("employee_id") == employee_id:
                campaigns.append(meta)
        except Exception:
            continue
    return sorted(campaigns, key=lambda x: x.get("confirmed_at", ""), reverse=True)
```

## session_manager.py

```python
import json
import uuid
from pathlib import Path
from datetime import datetime

SESSIONS_DIR = Path("data/sessions")

def create_session(employee_id: str, campaign_name: str = "") -> str:
    session_id = str(uuid.uuid4())
    session_dir = SESSIONS_DIR / session_id
    session_dir.mkdir(parents=True)

    session = {
        "session_id": session_id,
        "employee_id": employee_id,
        "campaign_name": campaign_name,
        "stage": "parsing",
        "selected_tables": [],
        "notebook_structure": [],
        "pseudocode": "",
        "created_at": datetime.now().isoformat(),
        "updated_at": datetime.now().isoformat()
    }

    _write(session_dir / "session.json", session)
    _write(session_dir / "chat_history.json", [])
    _write(session_dir / "draft.json", {})
    return session_id

def get_session(session_id: str) -> dict:
    return _read(SESSIONS_DIR / session_id / "session.json")

def update_session(session_id: str, updates: dict):
    session = get_session(session_id)
    session.update(updates)
    session["updated_at"] = datetime.now().isoformat()
    _write(SESSIONS_DIR / session_id / "session.json", session)

def append_chat(session_id: str, role: str, content: str):
    history = _read(SESSIONS_DIR / session_id / "chat_history.json")
    history.append({
        "role": role,
        "content": content,
        "timestamp": datetime.now().isoformat()
    })
    _write(SESSIONS_DIR / session_id / "chat_history.json", history)

def _write(path: Path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")

def _read(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))
```

## llm_service.py

```python
import json
import re
import httpx
from pathlib import Path
from datetime import datetime
from tenacity import retry, stop_after_attempt, wait_exponential

LOG_DIR = Path("data/logs/llm_requests")

class LLMService:
    def __init__(self, api_url: str, api_key: str):
        self.api_url = api_url
        self.headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json"
        }

    @retry(stop=stop_after_attempt(3), wait=wait_exponential(min=2, max=8))
    async def chat(self, messages: list, system_prompt: str = "") -> str:
        payload = {
            "model": "your-model-name",
            "messages": messages,
            "system": system_prompt
        }
        async with httpx.AsyncClient(timeout=60) as client:
            resp = await client.post(self.api_url, headers=self.headers, json=payload)
            resp.raise_for_status()
            data = resp.json()
            return data["choices"][0]["message"]["content"]

    def parse_json_response(self, response: str) -> dict:
        """多策略容错解析 LLM 返回的 JSON"""
        attempts = [
            lambda: json.loads(response),
            lambda: json.loads(response.strip()),
            lambda: json.loads(re.sub(r"```json|```", "", response).strip()),
            lambda: json.loads(re.search(r"\{.*\}", response, re.DOTALL).group()),
        ]
        for attempt in attempts:
            try:
                return attempt()
            except Exception:
                continue

        # 全部失败，保存原始响应
        LOG_DIR.mkdir(parents=True, exist_ok=True)
        ts = datetime.now().strftime("%Y%m%d_%H%M%S")
        (LOG_DIR / f"{ts}_failed.txt").write_text(response, encoding="utf-8")
        raise ValueError("LLM 返回格式无法解析，已保存原始响应")
```

## notebook_generator.py

```python
import json
import nbformat
from pathlib import Path

def generate_skeleton(
    notebook_structure: list[dict],
    pseudocode: str,
    campaign_dir: Path,
    lib_version: str,
    tables: list[str]
):
    """生成所有骨架文件"""
    src_dir = campaign_dir / "Prg" / "src"
    src_dir.mkdir(parents=True, exist_ok=True)

    # 00_init（完整代码）
    _write_init_notebook(src_dir / "00_init.ipynb", lib_version, tables, campaign_dir)

    # 业务 Notebook（TODO 骨架）
    for nb_def in notebook_structure:
        _write_skeleton_notebook(
            src_dir / nb_def["filename"],
            nb_def,
            pseudocode
        )

    # 99_master（完整代码）
    filenames = [nb["filename"] for nb in notebook_structure]
    _write_master_notebook(src_dir / "99_master.ipynb", filenames)

def _write_skeleton_notebook(path: Path, nb_def: dict, pseudocode: str):
    nb = nbformat.v4.new_notebook()
    pseudo_section = _extract_pseudocode_section(pseudocode, nb_def["filename"])

    # Cell 1: Markdown 说明
    md = f"## {nb_def['description']}\n\n"
    md += f"**输入**：{', '.join(nb_def.get('input', []))}\n\n"
    md += f"**输出**：{nb_def.get('output', '')}"
    nb.cells.append(nbformat.v4.new_markdown_cell(md))

    # TODO Cell
    todo = (
        f"# TODO: {nb_def['description']}\n"
        f"# 输入：{', '.join(nb_def.get('input', []))}\n"
        f"# 输出：{nb_def.get('output', '')}\n"
        f"# 参考 pseudocode.md · {nb_def['filename']}\n\n"
        f"# 伪代码：\n"
    )
    for line in pseudo_section.split("\n"):
        todo += f"# {line}\n"

    nb.cells.append(nbformat.v4.new_code_cell(todo))

    # Dry Run Cell
    dry_run = (
        "# ── Dry Run · 验证 ──────────────────────────\n"
        "# 验证通过后删除此 Cell\n"
        f"# TODO: 填充采样查询\n"
        f"# _sample = conn.execute('SELECT * FROM ({nb_def.get('output','')}) LIMIT 1000').df()\n"
        "# print(f'行数：{len(_sample)}')\n"
        "# display(_sample.head())"
    )
    nb.cells.append(nbformat.v4.new_code_cell(dry_run))

    path.write_text(nbformat.writes(nb), encoding="utf-8")

def _extract_pseudocode_section(pseudocode: str, filename: str) -> str:
    lines = pseudocode.split("\n")
    collecting = False
    section = []
    for line in lines:
        if filename in line and line.startswith("##"):
            collecting = True
            continue
        if collecting and line.startswith("##"):
            break
        if collecting:
            section.append(line)
    return "\n".join(section).strip()
```

## vscode_service.py

```python
import sys
import json
from pathlib import Path

def generate_workspace_file(
    campaign_dir: Path,
    lib_version: str,
    campaign_name: str
) -> Path:
    """生成 .code-workspace 文件"""
    lib_dir = Path(f"../../lib/{lib_version}")

    workspace = {
        "folders": [
            {"name": f"Campaign · {campaign_name}", "path": "."},
            {"name": f"lib · {lib_version}", "path": str(lib_dir)}
        ],
        "settings": {
            "jupyter.notebookFileRoot": "${workspaceFolder}",
            "github.copilot.chat.localeOverride": "zh-CN"
        }
    }

    workspace_file = campaign_dir / "campaign.code-workspace"
    workspace_file.write_text(
        json.dumps(workspace, ensure_ascii=False, indent=2),
        encoding="utf-8"
    )
    return workspace_file

def get_vscode_url(workspace_file: Path) -> str:
    """生成 VS Code URL Scheme（Windows 格式）"""
    if sys.platform == "win32":
        path = "/" + str(workspace_file).replace("\\", "/")
    else:
        path = str(workspace_file)
    return f"vscode://file{path}"
```
