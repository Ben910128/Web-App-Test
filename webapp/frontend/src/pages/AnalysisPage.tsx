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

const STEP_CONFIG: { id: Checkpoint; next: Checkpoint; label: string; desc: string; color: string; bgDone: string; bgActive: string }[] = [
  { id: "idle",             next: "summarized",          label: "分析逻辑",   desc: "LLM 理解业务规则", color: "#2563EB", bgDone: "#EFF6FF", bgActive: "#DBEAFE" },
  { id: "summarized",       next: "tables_suggested",    label: "推荐数据表", desc: "选择所需数据源",   color: "#7C3AED", bgDone: "#F5F3FF", bgActive: "#EDE9FE" },
  { id: "tables_suggested", next: "pseudocode_generated",label: "生成伪代码", desc: "字段级精确描述",   color: "#D97706", bgDone: "#FFFBEB", bgActive: "#FEF3C7" },
];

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

  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [richText, setRichText] = useState<Record<string, any[]>>({});
  const [draftFilename, setDraftFilename] = useState("");

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [userInput, setUserInput] = useState("");
  const [pseudocode, setPseudocode] = useState("");
  const [checkpoint, setCheckpoint] = useState<Checkpoint>("idle");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [tableQuery, setTableQuery] = useState("");
  const [tableResults, setTableResults] = useState<TableInfo[]>([]);
  const [selectedTables, setSelectedTables] = useState<string[]>([]);

  const addMsg = (role: ChatMessage["role"], content: string) =>
    setMessages((m) => [...m, { role, content }]);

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
    try { const res = await searchTables(q); setTableResults(res.data); }
    catch { /* noop */ }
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
    if (inputRef.current) inputRef.current.style.height = "auto";
    addMsg("user", msg);
    setLoading(true); setError("");
    try {
      const res = await freeChat(sessionId, msg);
      addMsg("assistant", res.data.reply);
    } catch { setError("发送失败，请重试"); }
    finally { setLoading(false); inputRef.current?.focus(); }
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSendMessage(); }
  };

  const stepDone = (id: Checkpoint) => {
    const order: Checkpoint[] = ["idle", "summarized", "tables_suggested", "pseudocode_generated"];
    return order.indexOf(checkpoint) > order.indexOf(id);
  };
  const stepActive = (id: Checkpoint) => checkpoint === id;


  return (
    <AppShell>
      <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
        {/* ── Topbar ── */}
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
            disabled={!pseudocode.trim() || loading}
          >
            确认伪代码，进入结构确认 →
          </button>
        </div>

        {error && (
          <div style={{ padding: "7px 20px", background: "#FEF2F2", borderBottom: "1px solid #FECACA", fontSize: 13, color: "#DC2626" }}>
            ⚠ {error}
          </div>
        )}

        {/* ── Three-panel body ── */}
        <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>

          {/* ── Left: rich text (collapsible) ── */}
          <div style={{
            width: leftCollapsed ? 40 : 240,
            flexShrink: 0,
            background: "var(--bg-elevated)",
            display: "flex", flexDirection: "column",
            borderRight: "1px solid var(--border)",
            transition: "width 220ms cubic-bezier(.4,0,.2,1)",
            overflow: "hidden",
          }}>
            {/* Collapse toggle */}
            <div style={{
              display: "flex",
              alignItems: "center",
              justifyContent: leftCollapsed ? "center" : "flex-end",
              padding: leftCollapsed ? "10px 0 6px" : "10px 10px 6px",
              flexShrink: 0,
            }}>
              <button
                onClick={() => setLeftCollapsed((v) => !v)}
                title={leftCollapsed ? "展开" : "收起"}
                style={{
                  width: 26, height: 26, borderRadius: 6,
                  background: "var(--bg-subtle)", border: "1px solid var(--border)",
                  cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
                  color: "var(--text-muted)", transition: "background 120ms",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = "var(--sand-200)")}
                onMouseLeave={(e) => (e.currentTarget.style.background = "var(--bg-subtle)")}
              >
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"
                  style={{ transform: leftCollapsed ? "rotate(180deg)" : "none", transition: "transform 220ms" }}>
                  <path d="M7.5 2L3.5 6l4 4" />
                </svg>
              </button>
            </div>

            {!leftCollapsed && (
              <div style={{ flex: 1, overflowY: "auto", padding: "0 12px 12px" }}>
                <p className="label-xs" style={{ marginBottom: 8 }}>业务逻辑（只读）</p>
                {Object.keys(richText).length === 0 ? (
                  <p style={{ fontSize: 12, color: "var(--text-muted)", fontStyle: "italic" }}>暂无业务规则内容</p>
                ) : (
                  Object.entries(richText).map(([section, blocks]) => (
                    <div key={section} style={{ marginBottom: 14 }}>
                      <p style={{ fontSize: 11, fontWeight: 600, color: "var(--amber-600)", letterSpacing: ".04em", textTransform: "uppercase", margin: "0 0 6px" }}>
                        {section}
                      </p>
                      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                        {(blocks as any[]).map((block, i) => {
                          if (block.type === "paragraph") return (
                            <p key={i} style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.6, margin: 0 }}>
                              {block.content}
                            </p>
                          );
                          if (block.type === "list") return (
                            <ul key={i} style={{ margin: 0, padding: "0 0 0 16px", listStyle: "disc" }}>
                              {(block.content as any[]).map((item: any, j: number) => (
                                <li key={j} style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.6, paddingLeft: item.level * 8 }}>
                                  {item.text}
                                </li>
                              ))}
                            </ul>
                          );
                          if (block.type === "table") return (
                            <div key={i} style={{ overflowX: "auto", borderRadius: 5, border: "1px solid var(--border)" }}>
                              <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 11 }}>
                                <tbody>
                                  {(block.content as string[][]).map((row, r) => (
                                    <tr key={r}>
                                      {row.map((cell, c) => (
                                        <td key={c} style={{
                                          padding: "4px 6px", border: "1px solid var(--border)",
                                          color: "var(--text-primary)",
                                          background: r === 0 ? "var(--bg-subtle)" : "transparent",
                                          fontWeight: r === 0 ? 500 : 400,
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
            )}
          </div>

          {/* ── Center: Steps bar + Chat ── */}
          <div style={{
            flex: 1, display: "flex", flexDirection: "column",
            background: "var(--bg)", borderRight: "1px solid var(--border)",
            minWidth: 0,
          }}>
            {/* Steps horizontal bar */}
            <div style={{
              display: "flex", alignItems: "stretch",
              borderBottom: "1px solid var(--border)",
              background: "var(--bg-elevated)",
              flexShrink: 0,
            }}>
              {STEP_CONFIG.map((step, idx) => {
                const done = stepDone(step.id);
                const active = stepActive(step.id);
                const canClick = active || (idx > 0 && stepDone(STEP_CONFIG[idx - 1].id) && !done);
                const bg = done ? step.bgDone : active ? step.bgActive : "transparent";
                const textColor = done || active ? step.color : "var(--text-muted)";

                return (
                  <button
                    key={step.id}
                    onClick={() => {
                      if (step.id === "idle") handleSummarize();
                      else if (step.id === "summarized") handleSuggestTables();
                      else if (step.id === "tables_suggested") handleGeneratePseudocode();
                    }}
                    disabled={loading || (!active && !canClick) || done}
                    style={{
                      flex: 1, display: "flex", flexDirection: "column", alignItems: "flex-start",
                      padding: "10px 14px",
                      background: bg,
                      border: "none",
                      borderRight: idx < STEP_CONFIG.length - 1 ? "1px solid var(--border)" : "none",
                      borderBottom: active ? `2px solid ${step.color}` : "2px solid transparent",
                      cursor: done || loading ? "default" : active || canClick ? "pointer" : "default",
                      transition: "background 150ms",
                      textAlign: "left",
                      opacity: !done && !active && !canClick ? 0.45 : 1,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 2 }}>
                      <span style={{
                        width: 18, height: 18, borderRadius: "50%", flexShrink: 0,
                        background: done ? step.color : active ? step.color : "var(--sand-300)",
                        display: "flex", alignItems: "center", justifyContent: "center",
                        fontSize: 10, fontWeight: 700, color: "white",
                      }}>
                        {done ? "✓" : idx + 1}
                      </span>
                      <span style={{ fontSize: 13, fontWeight: 600, color: textColor }}>
                        {step.label}
                      </span>
                    </div>
                    <span style={{ fontSize: 11.5, color: done || active ? "var(--text-secondary)" : "var(--text-muted)", paddingLeft: 24 }}>
                      {step.desc}
                    </span>
                  </button>
                );
              })}

              {/* Table selection inline when at step 2 */}
              {checkpoint === "tables_suggested" && (
                <div style={{
                  padding: "8px 14px", borderLeft: "1px solid var(--border)",
                  display: "flex", alignItems: "center", gap: 8, background: "var(--amber-50)",
                }}>
                  <input
                    style={{
                      background: "var(--bg-elevated)", border: "1px solid var(--border-strong)",
                      borderRadius: 6, padding: "5px 9px", fontFamily: "var(--font-ui)",
                      fontSize: 12.5, color: "var(--text-primary)", outline: "none", width: 140,
                    }}
                    placeholder="搜索数据表…"
                    value={tableQuery}
                    onChange={(e) => handleSearchTables(e.target.value)}
                  />
                  <div style={{ display: "flex", flexDirection: "column", gap: 2, maxHeight: 80, overflowY: "auto", minWidth: 120 }}>
                    {tableResults.slice(0, 6).map((t) => (
                      <label key={t.table_name} style={{
                        display: "flex", alignItems: "center", gap: 5, fontSize: 12, cursor: "pointer",
                        color: selectedTables.includes(t.table_name) ? "var(--amber-600)" : "var(--text-secondary)",
                      }}>
                        <input
                          type="checkbox"
                          style={{ accentColor: "var(--accent)" }}
                          checked={selectedTables.includes(t.table_name)}
                          onChange={() => toggleTable(t.table_name)}
                        />
                        <span style={{ fontFamily: "var(--font-mono)", fontSize: 11.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {t.table_name}
                        </span>
                      </label>
                    ))}
                  </div>
                  {selectedTables.length > 0 && (
                    <span style={{ fontSize: 11.5, color: "var(--amber-600)", whiteSpace: "nowrap" }}>
                      已选 {selectedTables.length}
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Chat messages */}
            <div style={{ flex: 1, overflowY: "auto", padding: "16px 20px", display: "flex", flexDirection: "column", gap: 14 }}>
              {messages.length === 0 ? (
                <div style={{ color: "var(--text-muted)", fontSize: 13.5 }}>
                  点击上方步骤按钮，或直接输入问题开始对话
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

          {/* ── Right: Pseudocode ── */}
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
