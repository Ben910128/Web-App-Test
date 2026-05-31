import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import AppShell from "../components/AppShell";
import {
  freeChat,
  generatePseudocode,
  getSessionDraft,
  savePseudocode,
  searchTables,
  suggestTables,
  summarize,
} from "../api/llm";
import type { TableInfo } from "../types";

type ChatMessage = { role: "user" | "assistant"; content: string };
type Checkpoint = "idle" | "summarized" | "tables_suggested" | "pseudocode_generated";


function ThinkingBubble() {
  return (
    <div style={{ display: "flex", justifyContent: "flex-start", gap: 8, alignItems: "flex-end" }}>
      <div style={{
        width: 26, height: 26, borderRadius: "50%", flexShrink: 0,
        background: "linear-gradient(135deg, #D97706, #92400E)",
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: 11, fontWeight: 700, color: "white",
      }}>A</div>
      <div style={{
        background: "var(--bg-elevated)", border: "1px solid var(--border)",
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
    <div style={{ display: "flex", justifyContent: isUser ? "flex-end" : "flex-start", gap: 8, alignItems: "flex-end" }}>
      {!isUser && (
        <div style={{
          width: 26, height: 26, borderRadius: "50%", flexShrink: 0,
          background: "linear-gradient(135deg, #D97706, #92400E)",
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 11, fontWeight: 700, color: "white",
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
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Left panel state
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [richText, setRichText] = useState<Record<string, any[]>>({});
  const [draftFilename, setDraftFilename] = useState("");

  // Chat state
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [userInput, setUserInput] = useState("");

  // Pseudocode state
  const [pseudocode, setPseudocode] = useState("");

  // Workflow state
  const [checkpoint, setCheckpoint] = useState<Checkpoint>("idle");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Table selection
  const [tableQuery, setTableQuery] = useState("");
  const [tableResults, setTableResults] = useState<TableInfo[]>([]);
  const [selectedTables, setSelectedTables] = useState<string[]>([]);

  const addMsg = (role: ChatMessage["role"], content: string) =>
    setMessages((m) => [...m, { role, content }]);

  // Load parsed fields for left panel
  useEffect(() => {
    if (!sessionId) return;
    getSessionDraft(sessionId)
      .then((r) => {
        setRichText((r.data as any).rich_text ?? {});
        setDraftFilename(r.data.filename ?? "");
      })
      .catch(() => {});
  }, [sessionId]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // ── Step handlers ──────────────────────────────────────────────────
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
      addMsg("assistant", `伪代码已生成，请在右侧面板检查并按需修改。\n\n已选用 ${selectedTables.length} 个数据表：${selectedTables.join("、")}`);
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
    // Reset textarea height
    if (inputRef.current) inputRef.current.style.height = "auto";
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

  const stepDone = (target: Checkpoint) => {
    const order: Checkpoint[] = ["idle", "summarized", "tables_suggested", "pseudocode_generated"];
    return order.indexOf(checkpoint) > order.indexOf(target);
  };

  return (
    <AppShell>
      <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
        {/* Topbar */}
        <div className="topbar">
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button className="btn btn-ghost btn-sm" onClick={() => navigate("/tasks")} style={{ gap: 5 }}>
              <svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M8 2.5L3.5 6.5 8 10.5" />
              </svg>
              返回
            </button>
            <div style={{ width: 1, height: 16, background: "var(--border-strong)" }} />
            <span style={{ fontSize: 13.5, fontWeight: 500, color: "var(--text-primary)" }}>
              逻辑分析 & 伪代码生成
            </span>
            {draftFilename && (
              <span className="badge badge-muted" style={{ fontFamily: "var(--font-mono)", fontSize: 11 }}>
                {draftFilename}
              </span>
            )}
          </div>
          <button
            className="btn btn-accent btn-sm"
            onClick={handleSave}
            disabled={checkpoint !== "pseudocode_generated" || loading}
          >
            确认伪代码，进入结构确认 →
          </button>
        </div>

        {error && (
          <div style={{ padding: "7px 20px", background: "#FEF2F2", borderBottom: "1px solid #FECACA", fontSize: 13, color: "#DC2626" }}>
            ⚠ {error}
          </div>
        )}

        {/* Three-panel body */}
        <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>

          {/* ── Left panel: parsed fields + step buttons (collapsible) ── */}
          <div style={{
            width: leftCollapsed ? 40 : 260,
            flexShrink: 0,
            background: "var(--sidebar-bg)",
            display: "flex", flexDirection: "column",
            borderRight: "1px solid rgba(255,255,255,.06)",
            transition: "width 220ms cubic-bezier(.4,0,.2,1)",
            overflow: "hidden",
          }}>
            {/* Collapse toggle */}
            <div style={{
              display: "flex",
              alignItems: "center",
              justifyContent: leftCollapsed ? "center" : "flex-end",
              padding: leftCollapsed ? "12px 0" : "10px 10px 6px",
              flexShrink: 0,
            }}>
              <button
                onClick={() => setLeftCollapsed((v) => !v)}
                title={leftCollapsed ? "展开" : "收起"}
                style={{
                  width: 26, height: 26, borderRadius: 6,
                  background: "rgba(255,255,255,.06)",
                  border: "1px solid rgba(255,255,255,.1)",
                  cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
                  color: "var(--text-sidebar-muted)", transition: "background 120ms",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(255,255,255,.12)")}
                onMouseLeave={(e) => (e.currentTarget.style.background = "rgba(255,255,255,.06)")}
              >
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"
                  style={{ transform: leftCollapsed ? "rotate(180deg)" : "none", transition: "transform 220ms" }}>
                  <path d="M7.5 2L3.5 6l4 4" />
                </svg>
              </button>
            </div>

            {!leftCollapsed && (
              <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>

                {/* Rich text — business rules read-only reference */}
                <div style={{ flex: 1, overflowY: "auto", padding: "0 10px 12px" }}>
                  <p className="label-xs" style={{ color: "var(--text-sidebar-muted)", padding: "0 4px", marginBottom: 8 }}>
                    业务逻辑（只读）
                  </p>
                  {Object.keys(richText).length === 0 ? (
                    <p style={{ fontSize: 12, color: "var(--text-sidebar-muted)", padding: "0 4px", fontStyle: "italic" }}>
                      暂无业务规则内容
                    </p>
                  ) : (
                    Object.entries(richText).map(([section, blocks]) => (
                      <div key={section} style={{ marginBottom: 14 }}>
                        <p style={{ fontSize: 11, fontWeight: 600, color: "var(--amber-200)", letterSpacing: ".04em", textTransform: "uppercase", margin: "0 0 6px 4px" }}>
                          {section}
                        </p>
                        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                          {(blocks as any[]).map((block, i) => {
                            if (block.type === "paragraph") return (
                              <p key={i} style={{ fontSize: 12, color: "var(--text-sidebar)", lineHeight: 1.6, margin: 0, padding: "2px 4px" }}>
                                {block.content}
                              </p>
                            );
                            if (block.type === "list") return (
                              <ul key={i} style={{ margin: 0, padding: "0 0 0 16px", listStyle: "disc" }}>
                                {(block.content as any[]).map((item: any, j: number) => (
                                  <li key={j} style={{ fontSize: 12, color: "var(--text-sidebar)", lineHeight: 1.6, paddingLeft: item.level * 8 }}>
                                    {item.text}
                                  </li>
                                ))}
                              </ul>
                            );
                            if (block.type === "table") return (
                              <div key={i} style={{ overflowX: "auto", borderRadius: 5, border: "1px solid rgba(255,255,255,.08)" }}>
                                <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 11 }}>
                                  <tbody>
                                    {(block.content as string[][]).map((row, r) => (
                                      <tr key={r}>
                                        {row.map((cell, c) => (
                                          <td key={c} style={{
                                            padding: "4px 6px", border: "1px solid rgba(255,255,255,.07)",
                                            color: r === 0 ? "#E8E2DA" : "var(--text-sidebar)",
                                            background: r === 0 ? "rgba(255,255,255,.06)" : "transparent",
                                            whiteSpace: "nowrap",
                                          }}>
                                            {cell}
                                          </td>
                                        ))}
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            );
                            return null;
                          })}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Step buttons */}
                <div style={{
                  borderTop: "1px solid rgba(255,255,255,.07)",
                  padding: "10px 10px 12px",
                  display: "flex", flexDirection: "column", gap: 5, flexShrink: 0,
                }}>
                  <p className="label-xs" style={{ color: "var(--text-sidebar-muted)", padding: "0 4px", marginBottom: 4 }}>操作步骤</p>

                  {/* Step 1 */}
                  <button
                    onClick={handleSummarize}
                    disabled={loading || checkpoint !== "idle"}
                    style={{
                      display: "flex", alignItems: "center", gap: 8,
                      padding: "8px 10px", borderRadius: 7, width: "100%",
                      background: stepDone("idle") ? "rgba(217,119,6,.15)" : "rgba(255,255,255,.05)",
                      border: "1px solid " + (stepDone("idle") ? "rgba(217,119,6,.3)" : "rgba(255,255,255,.08)"),
                      cursor: loading || checkpoint !== "idle" ? "default" : "pointer",
                      opacity: loading || checkpoint !== "idle" ? (stepDone("idle") ? 1 : 0.4) : 1,
                      transition: "all 120ms", textAlign: "left",
                    }}
                  >
                    <span style={{
                      width: 18, height: 18, borderRadius: "50%", flexShrink: 0,
                      background: stepDone("idle") ? "rgba(217,119,6,.4)" : "rgba(255,255,255,.1)",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: 10, fontWeight: 700,
                      color: stepDone("idle") ? "#FCD34D" : "var(--text-sidebar-muted)",
                    }}>
                      {stepDone("idle") ? "✓" : "1"}
                    </span>
                    <span style={{ fontSize: 12.5, color: "var(--text-sidebar)", fontWeight: 500 }}>分析业务逻辑</span>
                  </button>

                  {/* Step 2 */}
                  <button
                    onClick={handleSuggestTables}
                    disabled={loading || checkpoint !== "summarized"}
                    style={{
                      display: "flex", alignItems: "center", gap: 8,
                      padding: "8px 10px", borderRadius: 7, width: "100%",
                      background: stepDone("summarized") ? "rgba(217,119,6,.15)" : "rgba(255,255,255,.05)",
                      border: "1px solid " + (stepDone("summarized") ? "rgba(217,119,6,.3)" : "rgba(255,255,255,.08)"),
                      cursor: loading || checkpoint !== "summarized" ? "default" : "pointer",
                      opacity: loading || checkpoint !== "summarized" ? (stepDone("summarized") ? 1 : 0.4) : 1,
                      transition: "all 120ms", textAlign: "left",
                    }}
                  >
                    <span style={{
                      width: 18, height: 18, borderRadius: "50%", flexShrink: 0,
                      background: stepDone("summarized") ? "rgba(217,119,6,.4)" : "rgba(255,255,255,.1)",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: 10, fontWeight: 700,
                      color: stepDone("summarized") ? "#FCD34D" : "var(--text-sidebar-muted)",
                    }}>
                      {stepDone("summarized") ? "✓" : "2"}
                    </span>
                    <span style={{ fontSize: 12.5, color: "var(--text-sidebar)", fontWeight: 500 }}>推荐相关表</span>
                  </button>

                  {/* Table selector */}
                  {(checkpoint === "tables_suggested" || checkpoint === "pseudocode_generated") && (
                    <div style={{
                      background: "rgba(255,255,255,.03)",
                      border: "1px solid rgba(255,255,255,.07)",
                      borderRadius: 7, padding: "8px",
                    }}>
                      <input
                        style={{
                          width: "100%", background: "rgba(255,255,255,.06)",
                          border: "1px solid rgba(255,255,255,.1)", borderRadius: 5,
                          padding: "5px 8px", fontFamily: "var(--font-ui)", fontSize: 12,
                          color: "var(--text-sidebar)", outline: "none", marginBottom: 6,
                          boxSizing: "border-box",
                        }}
                        placeholder="搜索数据表…"
                        value={tableQuery}
                        onChange={(e) => handleSearchTables(e.target.value)}
                      />
                      <div style={{ maxHeight: 130, overflowY: "auto", display: "flex", flexDirection: "column", gap: 2 }}>
                        {tableResults.map((t) => (
                          <label key={t.table_name} style={{
                            display: "flex", alignItems: "center", gap: 6, padding: "4px",
                            borderRadius: 4, cursor: "pointer",
                            background: selectedTables.includes(t.table_name) ? "rgba(217,119,6,.15)" : "transparent",
                          }}>
                            <input
                              type="checkbox"
                              style={{ accentColor: "var(--accent)" }}
                              checked={selectedTables.includes(t.table_name)}
                              onChange={() => toggleTable(t.table_name)}
                            />
                            <span style={{
                              fontSize: 11.5, color: selectedTables.includes(t.table_name) ? "#FCD34D" : "var(--text-sidebar)",
                              overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                              fontFamily: "var(--font-mono)",
                            }}>
                              {t.table_name}
                            </span>
                          </label>
                        ))}
                      </div>
                      {selectedTables.length > 0 && (
                        <p style={{ fontSize: 11, color: "rgba(252,211,77,.8)", marginTop: 5 }}>
                          已选 {selectedTables.length} 个表
                        </p>
                      )}
                    </div>
                  )}

                  {/* Step 3 */}
                  <button
                    onClick={handleGeneratePseudocode}
                    disabled={loading || checkpoint !== "tables_suggested" || selectedTables.length === 0}
                    style={{
                      display: "flex", alignItems: "center", gap: 8,
                      padding: "8px 10px", borderRadius: 7, width: "100%",
                      background: checkpoint === "pseudocode_generated" ? "rgba(217,119,6,.15)" : "rgba(255,255,255,.05)",
                      border: "1px solid " + (checkpoint === "pseudocode_generated" ? "rgba(217,119,6,.3)" : "rgba(255,255,255,.08)"),
                      cursor: loading || checkpoint !== "tables_suggested" || selectedTables.length === 0 ? "default" : "pointer",
                      opacity: checkpoint === "pseudocode_generated" ? 1 : (checkpoint !== "tables_suggested" || selectedTables.length === 0 ? 0.4 : 1),
                      transition: "all 120ms", textAlign: "left",
                    }}
                  >
                    <span style={{
                      width: 18, height: 18, borderRadius: "50%", flexShrink: 0,
                      background: checkpoint === "pseudocode_generated" ? "rgba(217,119,6,.4)" : "rgba(255,255,255,.1)",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: 10, fontWeight: 700,
                      color: checkpoint === "pseudocode_generated" ? "#FCD34D" : "var(--text-sidebar-muted)",
                    }}>
                      {checkpoint === "pseudocode_generated" ? "✓" : "3"}
                    </span>
                    <span style={{ fontSize: 12.5, color: "var(--text-sidebar)", fontWeight: 500 }}>生成伪代码</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* ── Center: Chat ── */}
          <div style={{
            flex: 1, display: "flex", flexDirection: "column",
            background: "var(--bg)", borderRight: "1px solid var(--border)",
            minWidth: 0,
          }}>
            <div style={{ padding: "10px 16px", borderBottom: "1px solid var(--border)", background: "var(--bg-elevated)", flexShrink: 0 }}>
              <p className="label-xs">AI 对话</p>
            </div>

            {/* Messages */}
            <div style={{ flex: 1, overflowY: "auto", padding: "16px 20px", display: "flex", flexDirection: "column", gap: 14 }}>
              {messages.length === 0 ? (
                <div style={{ color: "var(--text-muted)", fontSize: 13.5 }}>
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
              flexShrink: 0,
            }}>
              <textarea
                ref={inputRef}
                value={userInput}
                onChange={(e) => setUserInput(e.target.value)}
                onKeyDown={handleInputKeyDown}
                placeholder="输入问题… (Enter 发送，Shift+Enter 换行)"
                disabled={!sessionId || loading}
                rows={3}
                style={{
                  flex: 1, resize: "none", outline: "none",
                  border: "1px solid var(--border-strong)", borderRadius: 10,
                  padding: "10px 14px",
                  fontFamily: "var(--font-ui)", fontSize: 13.5, lineHeight: 1.6,
                  background: sessionId && !loading ? "var(--bg)" : "var(--bg-subtle)",
                  color: "var(--text-primary)",
                  transition: "border-color 150ms, box-shadow 150ms",
                  maxHeight: 160, overflowY: "auto",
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
                  el.style.height = Math.min(el.scrollHeight, 160) + "px";
                }}
              />
              <button
                onClick={handleSendMessage}
                disabled={!userInput.trim() || !sessionId || loading}
                style={{
                  width: 40, height: 40, borderRadius: 10, flexShrink: 0,
                  background: !userInput.trim() || !sessionId || loading ? "var(--bg-subtle)" : "var(--sand-900)",
                  border: "1px solid " + (!userInput.trim() || !sessionId || loading ? "var(--border)" : "var(--sand-900)"),
                  cursor: !userInput.trim() || !sessionId || loading ? "default" : "pointer",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  transition: "all 130ms",
                }}
              >
                <svg width="15" height="15" viewBox="0 0 15 15" fill="none"
                  stroke={!userInput.trim() || !sessionId || loading ? "var(--text-muted)" : "#F5F1EB"}
                  strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"
                >
                  <path d="M2.5 7.5h10M8.5 3l4.5 4.5L8.5 12" />
                </svg>
              </button>
            </div>
          </div>

          {/* ── Right: Pseudocode editor ── */}
          <div style={{ width: "36%", display: "flex", flexDirection: "column", background: "var(--bg)", minWidth: 0 }}>
            <div style={{
              padding: "10px 16px", borderBottom: "1px solid var(--border)",
              background: "var(--bg-elevated)", display: "flex", alignItems: "center", justifyContent: "space-between",
              flexShrink: 0,
            }}>
              <p className="label-xs">伪代码</p>
              {pseudocode && <span className="badge badge-green" style={{ fontSize: 11 }}>已生成</span>}
            </div>
            <textarea
              value={pseudocode}
              onChange={(e) => setPseudocode(e.target.value)}
              placeholder={"完成步骤三后，伪代码将显示在此处\n\n可直接编辑修改"}
              style={{
                flex: 1, resize: "none",
                padding: "16px 18px",
                fontFamily: "var(--font-mono)", fontSize: 12.5, lineHeight: 1.75,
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
