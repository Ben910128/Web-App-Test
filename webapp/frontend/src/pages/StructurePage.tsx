import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import AppShell from "../components/AppShell";
import { generateSkeleton } from "../api/notebook";

interface NbFile { name: string; fixed: boolean; }

const FIXED_FILES: NbFile[] = [
  { name: "00_init.ipynb",   fixed: true },
  { name: "99_master.ipynb", fixed: true },
];

const LAYER_OPTIONS = [
  { prefix: "11_stg_",  label: "提取层 (stg_)",  color: "#DBEAFE", text: "#1D4ED8" },
  { prefix: "21_int_",  label: "处理层 (int_)",  color: "#F3E8FF", text: "#7C3AED" },
  { prefix: "31_mart_", label: "输出层 (mart_)", color: "#DCFCE7", text: "#15803D" },
  { prefix: "41_",      label: "分析层",          color: "#FEF9C3", text: "#A16207" },
];

const LAYER_COLORS: Record<string, { bg: string; text: string }> = {
  "11_stg_":  { bg: "#DBEAFE", text: "#1D4ED8" },
  "21_int_":  { bg: "#F3E8FF", text: "#7C3AED" },
  "31_mart_": { bg: "#DCFCE7", text: "#15803D" },
  "41_":      { bg: "#FEF9C3", text: "#A16207" },
};

function getFileColor(name: string) {
  for (const [prefix, color] of Object.entries(LAYER_COLORS)) {
    if (name.startsWith(prefix)) return color;
  }
  return { bg: "var(--bg-subtle)", text: "var(--text-muted)" };
}

function SuccessScreen({ count, path, launchUrl, onBack }: {
  count: number; path: string; launchUrl: string; onBack: () => void;
}) {
  return (
    <AppShell>
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: 40 }}>
        <div className="card animate-fade-up" style={{ padding: "48px 40px", maxWidth: 460, width: "100%", textAlign: "center" }}>
          <div style={{
            width: 56, height: 56, borderRadius: "50%",
            background: "#DCFCE7", color: "#15803D",
            display: "flex", alignItems: "center", justifyContent: "center",
            margin: "0 auto 20px", fontSize: 24,
          }}>
            ✓
          </div>
          <h2 style={{ fontFamily: "var(--font-display)", fontSize: 24, fontWeight: 400, color: "var(--sand-800)", margin: "0 0 8px" }}>
            Notebook 已生成！
          </h2>
          <p style={{ fontSize: 13.5, color: "var(--text-secondary)", margin: "0 0 6px" }}>
            共生成 <strong>{count}</strong> 个 Notebook
          </p>
          <p style={{ fontSize: 12, color: "var(--text-muted)", fontFamily: "var(--font-mono)", margin: "0 0 28px", wordBreak: "break-all" }}>
            {path}/Prg/
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <a href={launchUrl} className="btn btn-primary btn-lg" style={{ textDecoration: "none", display: "flex" }}>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
                <rect x="2" y="2" width="12" height="12" rx="2"/>
                <path d="M6 5.5l3 2.5-3 2.5"/>
              </svg>
              在 VS Code 中打开
            </a>
            <button className="btn btn-ghost" onClick={onBack}>返回活动列表</button>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

export default function StructurePage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();

  const [files, setFiles] = useState<NbFile[]>([
    { name: "11_stg_main.ipynb", fixed: false },
  ]);
  const [newName, setNewName] = useState("");
  const [selectedLayer, setSelectedLayer] = useState(LAYER_OPTIONS[0].prefix);
  const [campaignDir, setCampaignDir] = useState("");
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ launchUrl: string; count: number } | null>(null);

  const addFile = () => {
    const stem = newName.trim().replace(/\.ipynb$/, "");
    if (!stem) return;
    const filename = `${selectedLayer}${stem}.ipynb`;
    if (files.some((f) => f.name === filename)) return;
    setFiles((fs) => [...fs, { name: filename, fixed: false }]);
    setNewName("");
  };

  const removeFile = (name: string) => setFiles((fs) => fs.filter((f) => f.name !== name));

  const handleGenerate = async () => {
    if (!sessionId || !campaignDir.trim()) {
      setError("请填写活动目录路径");
      return;
    }
    setGenerating(true); setError("");
    try {
      const fileList = files.filter((f) => !f.fixed).map((f) => f.name);
      const res = await generateSkeleton(sessionId, fileList, campaignDir.trim());
      setResult({ launchUrl: res.data.launch_url, count: res.data.notebooks_generated });
    } catch { setError("生成失败，请重试"); }
    finally { setGenerating(false); }
  };

  if (result) {
    return (
      <SuccessScreen
        count={result.count}
        path={campaignDir}
        launchUrl={result.launchUrl}
        onBack={() => navigate("/tasks")}
      />
    );
  }

  const allFiles = [...FIXED_FILES, ...files.filter((f) => !f.fixed)];

  return (
    <AppShell>
      <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
        {/* Topbar */}
        <div className="topbar">
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button className="btn btn-ghost btn-sm" onClick={() => navigate(-1)} style={{ gap: 5 }}>
              <svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M8 2.5L3.5 6.5 8 10.5"/>
              </svg>
              返回
            </button>
            <div style={{ width: 1, height: 16, background: "var(--border-strong)" }} />
            <span style={{ fontSize: 13.5, fontWeight: 500 }}>Notebook 结构确认</span>
          </div>
          <button
            className="btn btn-accent"
            onClick={handleGenerate}
            disabled={generating || !campaignDir.trim()}
          >
            {generating ? (
              <><span className="spinner" style={{ width: 14, height: 14, borderTopColor: "white", borderColor: "rgba(255,255,255,.3)" }} />生成中…</>
            ) : (
              <>
                <svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="1.6">
                  <path d="M2.5 6.5h8M7.5 3.5l3 3-3 3" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
                生成 Notebook 框架
              </>
            )}
          </button>
        </div>

        {error && (
          <div style={{ padding: "8px 20px", background: "#FEF2F2", borderBottom: "1px solid #FECACA", fontSize: 13, color: "#DC2626" }}>
            ⚠ {error}
          </div>
        )}

        <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>
          {/* Left: Config */}
          <div style={{ width: "44%", borderRight: "1px solid var(--border)", padding: "24px", overflowY: "auto" }}>
            <div style={{ marginBottom: 24 }}>
              <p className="label-xs" style={{ marginBottom: 10 }}>活动目录路径</p>
              <input
                className="input"
                value={campaignDir}
                onChange={(e) => setCampaignDir(e.target.value)}
                placeholder="/Users/you/workspace/CAMP_202601_001"
              />
              <p style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 6 }}>
                Notebook 将生成至此目录下的 Prg/ 文件夹
              </p>
            </div>

            <div>
              <p className="label-xs" style={{ marginBottom: 10 }}>命名规范</p>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {[
                  { code: "00_init.ipynb",   desc: "初始化（固定）", color: { bg: "var(--bg-subtle)", text: "var(--text-muted)" } },
                  { code: "11-19 stg_*",      desc: "提取层", color: LAYER_COLORS["11_stg_"] },
                  { code: "21-29 int_*",      desc: "处理层", color: LAYER_COLORS["21_int_"] },
                  { code: "31-39 mart_*",     desc: "输出层", color: LAYER_COLORS["31_mart_"] },
                  { code: "41-49",            desc: "分析层", color: LAYER_COLORS["41_"] },
                  { code: "99_master.ipynb",  desc: "主控制器（固定）", color: { bg: "var(--bg-subtle)", text: "var(--text-muted)" } },
                ].map((row) => (
                  <div key={row.code} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <code style={{
                      background: row.color.bg, color: row.color.text,
                      border: "none", borderRadius: 5, padding: "3px 8px",
                      fontSize: 11.5, fontFamily: "var(--font-mono)", whiteSpace: "nowrap",
                    }}>
                      {row.code}
                    </code>
                    <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>{row.desc}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: File list */}
          <div style={{ flex: 1, padding: "24px", overflowY: "auto", background: "var(--bg)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
              <p className="label-xs">Notebook 文件列表</p>
              <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                {allFiles.length} 个文件（含固定）
              </span>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 20 }}>
              {allFiles.map((f) => {
                const color = getFileColor(f.name);
                return (
                  <div key={f.name} className="card animate-fade-in" style={{
                    padding: "10px 14px",
                    display: "flex", alignItems: "center", gap: 12,
                  }}>
                    <div style={{
                      width: 8, height: 8, borderRadius: "50%", flexShrink: 0,
                      background: color.text,
                    }} />
                    <span style={{
                      fontFamily: "var(--font-mono)", fontSize: 13, flex: 1,
                      color: "var(--text-primary)",
                    }}>
                      {f.name}
                    </span>
                    {f.fixed ? (
                      <span style={{ fontSize: 11.5, color: "var(--text-muted)", padding: "2px 7px", background: "var(--bg-subtle)", borderRadius: 5 }}>
                        固定
                      </span>
                    ) : (
                      <button
                        onClick={() => removeFile(f.name)}
                        className="btn btn-ghost btn-sm"
                        style={{ padding: "3px 8px", color: "#DC2626", fontSize: 12 }}
                      >
                        删除
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Add file */}
            <div style={{ borderTop: "1px solid var(--border)", paddingTop: 16 }}>
              <p className="label-xs" style={{ marginBottom: 10 }}>添加文件</p>
              <div style={{ display: "flex", gap: 8 }}>
                <select
                  value={selectedLayer}
                  onChange={(e) => setSelectedLayer(e.target.value)}
                  style={{
                    background: "var(--bg-elevated)", border: "1px solid var(--border-strong)",
                    borderRadius: 7, padding: "8px 10px",
                    fontFamily: "var(--font-ui)", fontSize: 13, color: "var(--text-primary)",
                    outline: "none", cursor: "pointer",
                  }}
                >
                  {LAYER_OPTIONS.map((l) => (
                    <option key={l.prefix} value={l.prefix}>{l.label}</option>
                  ))}
                </select>
                <input
                  className="input"
                  style={{ flex: 1 }}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addFile()}
                  placeholder="文件名（不含前缀）"
                />
                <button className="btn btn-outline" onClick={addFile} disabled={!newName.trim()}>
                  添加
                </button>
              </div>
              {newName.trim() && (
                <p style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 6 }}>
                  将生成：<code style={{ fontSize: 12 }}>{selectedLayer}{newName.trim()}.ipynb</code>
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
