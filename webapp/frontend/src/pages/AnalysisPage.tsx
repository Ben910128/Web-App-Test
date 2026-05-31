import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import AppShell from "../components/AppShell";
import { freeChat, generatePseudocode, savePseudocode, searchTables, suggestTables, summarize } from "../api/llm";
import type { TableInfo } from "../types";

type ChatMessage = { role: "user" | "assistant"; content: string };
type Checkpoint = "idle" | "summarized" | "tables_suggested" | "pseudocode_generated";


function ThinkingBubble() {
  return (
    <div style={{ display: "flex", justifyContent: "flex-start", padding: "2px 0" }}>
      <div style={{
        background: "var(--bg-subtle)", border: "1px solid var(--border)",
        borderRadius: "16px 16px 16px 4px",
        padding: "10px 14px", display: "flex", gap: 4, alignItems: "center",
      }}>
        <span className="dot" /><span className="dot" /><span className="dot" />
      </div>
    </div>
  );
}

function ChatBubble({ msg }: { msg: ChatMessage }) {
  const isUser = msg.role === "user";
  return (
    <div style={{ display: "flex", justifyContent: isUser ? "flex-end" : "flex-start" }}>
      {!isUser && (
        <div style={{
          width: 26, height: 26, borderRadius: "50%", flexShrink: 0,
          background: "linear-gradient(135deg, #D97706, #92400E)",
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 11, fontWeight: 700, color: "white", marginRight: 8, marginTop: 2,
        }}>A</div>
      )}
      <div style={{
        maxWidth: "78%", padding: "10px 14px",
        borderRadius: isUser ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
        background: isUser ? "var(--sand-900)" : "var(--bg-elevated)",
        border: isUser ? "none" : "1px solid var(--border)",
        color: isUser ? "#F5F1EB" : "var(--text-primary)",
        fontSize: 13.5, lineHeight: 1.65, whiteSpace: "pre-wrap",
      }}>
        {msg.content}
      </div>
    </div>
  );
}

export default function AnalysisPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const chatEndRef = useRef<HTMLDivElement>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pseudocode, setPseudocode] = useState("");
  const [checkpoint, setCheckpoint] = useState<Checkpoint>("idle");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [tableQuery, setTableQuery] = useState("");
  const [tableResults, setTableResults] = useState<TableInfo[]>([]);
  const [selectedTables, setSelectedTables] = useState<string[]>([]);
  const [userInput, setUserInput] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const addMsg = (role: ChatMessage["role"], content: string) =>
    setMessages((m) => [...m, { role, content }]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const handleSummarize = async () => {
    if (!sessionId) return;
    setLoading(true); setError("");
    try {
      const res = await summarize(sessionId);
      addMsg("assistant", res.data.summary);
      setCheckpoint("summarized");
    } catch { setError("分析失败，请重试"); }
    finally { setLoading(false); }
  };

  const handleSuggestTables = async () => {
    if (!sessionId) return;
    setLoading(true); setError("");
    try {
      const res = await suggestTables(sessionId);
      addMsg("assistant", res.data.suggestion);
      setCheckpoint("tables_suggested");
      const all = await searchTables("");
      setTableResults(all.data);
    } catch { setError("推荐表失败，请重试"); }
    finally { setLoading(false); }
  };

  const handleSearchTables = async (q: string) => {
    setTableQuery(q);
    try {
      const res = await searchTables(q);
      setTableResults(res.data);
    } catch { /* noop */ }
  };

  const toggleTable = (name: string) =>
    setSelectedTables((s) => s.includes(name) ? s.filter((t) => t !== name) : [...s, name]);

  const handleGeneratePseudocode = async () => {
    if (!sessionId || selectedTables.length === 0) return;
    setLoading(true); setError("");
    try {
      const res = await generatePseudocode(sessionId, selectedTables);
      setPseudocode(res.data.pseudocode);
      addMsg("assistant", `伪代码已生成，请在右侧面板中检查并按需修改。\n\n已选用 ${selectedTables.length} 个数据表：${selectedTables.join("、")}`);
      setCheckpoint("pseudocode_generated");
    } catch { setError("生成失败，请重试"); }
    finally { setLoading(false); }
  };

  const handleSave = async () => {
    if (!sessionId || !pseudocode) return;
    setLoading(true); setError("");
    try {
      await savePseudocode(sessionId, pseudocode);
      navigate(`/structure/${sessionId}`);
    } catch { setError("保存失败，请重试"); }
    finally { setLoading(false); }
  };

  const handleSendMessage = async () => {
    const msg = userInput.trim();
    if (!msg || !sessionId || loading) return;
    setUserInput("");
    addMsg("user", msg);
    setLoading(true); setError("");
    try {
      const res = await freeChat(sessionId, msg);
      addMsg("assistant", res.data.reply);
    } catch { setError("发送失败，请重试"); }
    finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const stepDone = (stepId: string) => {
    const order: Checkpoint[] = ["idle", "summarized", "tables_suggested", "pseudocode_generated"];
    const stepCheckpoint = { idle: "summarized", summarized: "tables_suggested", tables_suggested: "pseudocode_generated" } as Record<string, Checkpoint>;
    const target = stepCheckpoint[stepId];
    if (!target) return false;
    return order.indexOf(checkpoint) > order.indexOf(target);
  };

  const stepActive = (stepId: string) => checkpoint === stepId;

  return (
    <AppShell>
      <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
        {/* Topbar */}
        <div className="topbar">
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button className="btn btn-ghost btn-sm" onClick={() => navigate("/tasks")} style={{ gap: 5 }}>
              <svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M8 2.5L3.5 6.5 8 10.5"/>
              </svg>
              返回
            </button>
            <div style={{ width: 1, height: 16, background: "var(--border-strong)" }} />
            <span style={{ fontSize: 13.5, fontWeight: 500, color: "var(--text-primary)" }}>
              逻辑分析 & 伪代码生成
            </span>
          </div>
          <button
            className="btn btn-accent btn-sm"
            onClick={handleSave}
            disabled={checkpoint !== "pseudocode_generated" || loading}
          >
            保存并生成 Notebook →
          </button>
        </div>

        {error && (
          <div style={{ padding: "8px 20px", background: "#FEF2F2", borderBottom: "1px solid #FECACA", fontSize: 13, color: "#DC2626" }}>
            ⚠ {error}
          </div>
        )}

        {/* Three-panel layout */}
        <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>

          {/* Left: Steps + Table selection — dark panel */}
          <div style={{
            width: 240, flexShrink: 0, background: "var(--sidebar-bg)",
            display: "flex", flexDirection: "column", padding: "16px 12px",
            gap: 6, borderRight: "1px solid rgba(255,255,255,.06)", overflowY: "auto",
          }}>
            <p className="label-xs" style={{ color: "var(--text-sidebar-muted)", padding: "0 4px", marginBottom: 4 }}>
              操作步骤
            </p>

            {/* Step 1 */}
            <button
              className={`step-item ${stepDone("idle") ? "done" : ""} ${stepActive("idle") ? "current" : ""}`}
              onClick={handleSummarize}
              disabled={loading || checkpoint !== "idle"}
            >
              <div style={{
                width: 22, height: 22, borderRadius: "50%", flexShrink: 0,
                background: stepDone("idle") ? "rgba(217,119,6,.3)" : "rgba(255,255,255,.08)",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 11, fontWeight: 600, color: stepDone("idle") ? "#FCD34D" : "var(--text-sidebar-muted)",
              }}>
                {stepDone("idle") ? "✓" : "1"}
              </div>
              <div>
                <div style={{ fontSize: 13, color: "var(--text-sidebar)", fontWeight: 500 }}>分析业务逻辑</div>
                <div style={{ fontSize: 11.5, color: "var(--text-sidebar-muted)", marginTop: 1 }}>LLM 梳理活动规则</div>
              </div>
            </button>

            {/* Step 2 */}
            <button
              className={`step-item ${stepDone("summarized") ? "done" : ""} ${stepActive("summarized") ? "current" : ""}`}
              onClick={handleSuggestTables}
              disabled={loading || checkpoint !== "summarized"}
            >
              <div style={{
                width: 22, height: 22, borderRadius: "50%", flexShrink: 0,
                background: stepDone("summarized") ? "rgba(217,119,6,.3)" : "rgba(255,255,255,.08)",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 11, fontWeight: 600, color: stepDone("summarized") ? "#FCD34D" : "var(--text-sidebar-muted)",
              }}>
                {stepDone("summarized") ? "✓" : "2"}
              </div>
              <div>
                <div style={{ fontSize: 13, color: "var(--text-sidebar)", fontWeight: 500 }}>推荐相关表</div>
                <div style={{ fontSize: 11.5, color: "var(--text-sidebar-muted)", marginTop: 1 }}>选择数据源</div>
              </div>
            </button>

            {/* Table selector */}
            {(checkpoint === "tables_suggested" || checkpoint === "pseudocode_generated") && (
              <div style={{
                background: "rgba(255,255,255,.04)",
                border: "1px solid rgba(255,255,255,.07)",
                borderRadius: 9, padding: "10px", marginTop: 2,
              }}>
                <input
                  className="input input-sm"
                  style={{ background: "rgba(255,255,255,.06)", border: "1px solid rgba(255,255,255,.1)", color: "var(--text-sidebar)", fontSize: 12.5, marginBottom: 8 }}
                  placeholder="搜索数据表…"
                  value={tableQuery}
                  onChange={(e) => handleSearchTables(e.target.value)}
                />
                <div style={{ maxHeight: 160, overflowY: "auto", display: "flex", flexDirection: "column", gap: 3 }}>
                  {tableResults.map((t) => (
                    <label key={t.table_name} style={{
                      display: "flex", alignItems: "center", gap: 7, padding: "5px 4px",
                      borderRadius: 5, cursor: "pointer",
                      background: selectedTables.includes(t.table_name) ? "rgba(217,119,6,.15)" : "transparent",
                      transition: "background 100ms",
                    }}>
                      <input
                        type="checkbox"
                        style={{ accentColor: "var(--accent)" }}
                        checked={selectedTables.includes(t.table_name)}
                        onChange={() => toggleTable(t.table_name)}
                      />
                      <span style={{
                        fontSize: 12, color: selectedTables.includes(t.table_name) ? "#FCD34D" : "var(--text-sidebar)",
                        overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                        fontFamily: "var(--font-mono)",
                      }} title={t.description}>
                        {t.table_name}
                      </span>
                    </label>
                  ))}
                  {tableResults.length === 0 && (
                    <p style={{ fontSize: 12, color: "var(--text-sidebar-muted)", textAlign: "center", padding: "8px 0" }}>
                      暂无结果
                    </p>
                  )}
                </div>
                {selectedTables.length > 0 && (
                  <p style={{ fontSize: 11.5, color: "var(--amber-200)", marginTop: 6, margin: "6px 0 0" }}>
                    已选 {selectedTables.length} 个表
                  </p>
                )}
              </div>
            )}

            {/* Step 3 */}
            <button
              className={`step-item ${checkpoint === "pseudocode_generated" ? "done" : ""}`}
              onClick={handleGeneratePseudocode}
              disabled={loading || checkpoint !== "tables_suggested" || selectedTables.length === 0}
            >
              <div style={{
                width: 22, height: 22, borderRadius: "50%", flexShrink: 0,
                background: checkpoint === "pseudocode_generated" ? "rgba(217,119,6,.3)" : "rgba(255,255,255,.08)",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 11, fontWeight: 600,
                color: checkpoint === "pseudocode_generated" ? "#FCD34D" : "var(--text-sidebar-muted)",
              }}>
                {checkpoint === "pseudocode_generated" ? "✓" : "3"}
              </div>
              <div>
                <div style={{ fontSize: 13, color: "var(--text-sidebar)", fontWeight: 500 }}>生成伪代码</div>
                <div style={{ fontSize: 11.5, color: "var(--text-sidebar-muted)", marginTop: 1 }}>字段级精确描述</div>
              </div>
            </button>
          </div>

          {/* Center: Chat */}
          <div style={{
            flex: 1, display: "flex", flexDirection: "column",
            background: "var(--bg)", borderRight: "1px solid var(--border)",
          }}>
            <div style={{ padding: "10px 14px", borderBottom: "1px solid var(--border)", background: "var(--bg-elevated)" }}>
              <p className="label-xs">AI 对话</p>
            </div>

            {/* Message list */}
            <div style={{ flex: 1, overflowY: "auto", padding: "16px 20px", display: "flex", flexDirection: "column", gap: 12 }}>
              {messages.length === 0 ? (
                <div style={{ color: "var(--text-muted)", fontSize: 13.5, paddingTop: 8 }}>
                  点击左侧步骤按钮，或直接输入问题开始对话
                </div>
              ) : (
                messages.map((m, i) => <ChatBubble key={i} msg={m} />)
              )}
              {loading && <ThinkingBubble />}
              <div ref={chatEndRef} />
            </div>

            {/* Input area */}
            <div style={{
              borderTop: "1px solid var(--border)",
              background: "var(--bg-elevated)",
              padding: "12px 16px",
              display: "flex", gap: 10, alignItems: "flex-end",
            }}>
              <textarea
                ref={inputRef}
                value={userInput}
                onChange={(e) => setUserInput(e.target.value)}
                onKeyDown={handleInputKeyDown}
                placeholder="输入问题… (Enter 发送，Shift+Enter 换行)"
                disabled={!sessionId || loading}
                rows={1}
                style={{
                  flex: 1, resize: "none", outline: "none",
                  border: "1px solid var(--border-strong)", borderRadius: 8,
                  padding: "8px 12px",
                  fontFamily: "var(--font-ui)", fontSize: 13.5, lineHeight: 1.5,
                  background: "var(--bg)",
                  color: "var(--text-primary)",
                  transition: "border-color 150ms, box-shadow 150ms",
                  maxHeight: 120, overflowY: "auto",
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = "var(--accent)";
                  e.target.style.boxShadow = "0 0 0 3px color-mix(in srgb, var(--accent) 14%, transparent)";
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = "var(--border-strong)";
                  e.target.style.boxShadow = "none";
                }}
                onInput={(e) => {
                  const el = e.currentTarget;
                  el.style.height = "auto";
                  el.style.height = Math.min(el.scrollHeight, 120) + "px";
                }}
              />
              <button
                onClick={handleSendMessage}
                disabled={!userInput.trim() || !sessionId || loading}
                style={{
                  width: 36, height: 36, borderRadius: 8, flexShrink: 0,
                  background: !userInput.trim() || !sessionId || loading
                    ? "var(--bg-subtle)" : "var(--sand-900)",
                  border: "1px solid " + (!userInput.trim() || !sessionId || loading
                    ? "var(--border)" : "var(--sand-900)"),
                  cursor: !userInput.trim() || !sessionId || loading ? "default" : "pointer",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  transition: "all 130ms",
                }}
              >
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none"
                  stroke={!userInput.trim() || !sessionId || loading ? "var(--text-muted)" : "#F5F1EB"}
                  strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"
                >
                  <path d="M2 7h10M7.5 2.5L12 7l-4.5 4.5" />
                </svg>
              </button>
            </div>
          </div>

          {/* Right: Pseudocode editor */}
          <div style={{ width: "38%", display: "flex", flexDirection: "column", background: "var(--bg)" }}>
            <div style={{
              padding: "10px 16px", borderBottom: "1px solid var(--border)",
              background: "var(--bg-elevated)", display: "flex", alignItems: "center", justifyContent: "space-between",
            }}>
              <p className="label-xs">伪代码</p>
              {pseudocode && (
                <span className="badge badge-green" style={{ fontSize: 11 }}>已生成</span>
              )}
            </div>
            <textarea
              value={pseudocode}
              onChange={(e) => setPseudocode(e.target.value)}
              placeholder={"步骤三完成后，伪代码将显示在此处…\n\n可直接编辑修改"}
              style={{
                flex: 1, resize: "none",
                padding: "16px 18px",
                fontFamily: "var(--font-mono)", fontSize: 12.5, lineHeight: 1.7,
                background: "var(--bg-subtle)",
                border: "none", outline: "none",
                color: "var(--text-primary)",
              }}
            />
          </div>
        </div>
      </div>
    </AppShell>
  );
}
