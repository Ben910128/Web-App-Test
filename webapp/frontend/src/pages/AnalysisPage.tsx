import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import AppShell from "../components/AppShell";
import {
  freeChat,
  generateDirect,
  getSessionDraft,
  savePseudocode,
} from "../api/llm";
type ChatMessage = { role: "user" | "assistant"; content: string };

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

  const [richText, setRichText] = useState<Record<string, any[]>>({});
  const [draftFilename, setDraftFilename] = useState("");

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [userInput, setUserInput] = useState("");
  const [pseudocode, setPseudocode] = useState("");
  const [generating, setGenerating] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Resizable panels: widths in px (null = flex:1)
  const [leftW, setLeftW] = useState<number | null>(null);
  const [rightW, setRightW] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef<"left" | "right" | null>(null);
  const startXRef = useRef(0);
  const startWRef = useRef(0);

  const onDividerMouseDown = (side: "left" | "right") => (e: React.MouseEvent) => {
    e.preventDefault();
    draggingRef.current = side;
    startXRef.current = e.clientX;
    startWRef.current = side === "left"
      ? (leftW ?? containerRef.current!.offsetWidth / 3)
      : (rightW ?? containerRef.current!.offsetWidth / 3);
    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
  };

  const onMouseMove = (e: MouseEvent) => {
    if (!draggingRef.current || !containerRef.current) return;
    const dx = e.clientX - startXRef.current;
    const totalW = containerRef.current.offsetWidth;
    const minW = 160;
    if (draggingRef.current === "left") {
      setLeftW(Math.max(minW, Math.min(startWRef.current + dx, totalW - minW * 2)));
    } else {
      setRightW(Math.max(minW, Math.min(startWRef.current - dx, totalW - minW * 2)));
    }
  };

  const onMouseUp = () => {
    draggingRef.current = null;
    document.removeEventListener("mousemove", onMouseMove);
    document.removeEventListener("mouseup", onMouseUp);
  };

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

  const handleGenerate = async () => {
    if (!sessionId) return;
    setGenerating(true); setError("");
    addMsg("user", "请根据业务规则和数据字典生成伪代码");
    try {
      const res = await generateDirect(sessionId);
      setPseudocode(res.data.pseudocode);
      const tablesStr = res.data.tables_used.length > 0
        ? `\n\n已参考数据表：${res.data.tables_used.join("、")}`
        : "";
      addMsg("assistant", `伪代码已生成，请在右侧面板检查并按需修改。${tablesStr}`);
    } catch { setError("生成失败，请重试"); }
    finally { setGenerating(false); }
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

        {/* ── Three-panel body — resizable ── */}
        <div ref={containerRef} style={{ flex: 1, display: "flex", overflow: "hidden", userSelect: draggingRef.current ? "none" : "auto" }}>

          {/* ── Left: business logic ── */}
          <div style={{
            width: leftW ?? undefined, flex: leftW ? "none" : 1, minWidth: 160,
            background: "var(--bg-elevated)",
            display: "flex", flexDirection: "column",
            overflow: "hidden",
          }}>
            {/* Unified panel header */}
            <div style={{
              padding: "0 16px",
              borderBottom: "1px solid var(--border)",
              background: "var(--bg-elevated)",
              display: "flex", alignItems: "center",
              height: 44, flexShrink: 0,
            }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)" }}>业务逻辑</span>
              <span style={{ fontSize: 12, color: "var(--text-muted)", marginLeft: 6 }}>只读参考</span>
            </div>

            <div style={{ flex: 1, overflowY: "auto", padding: "14px 16px" }}>
              {Object.keys(richText).length === 0 ? (
                <p style={{ fontSize: 13, color: "var(--text-muted)", fontStyle: "italic" }}>暂无业务规则内容</p>
              ) : (
                Object.entries(richText).map(([section, blocks]) => (
                  <div key={section} style={{ marginBottom: 16 }}>
                    <p style={{ fontSize: 11.5, fontWeight: 600, color: "var(--amber-600)", letterSpacing: ".04em", textTransform: "uppercase", margin: "0 0 8px" }}>
                      {section}
                    </p>
                    <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                      {(blocks as any[]).map((block, i) => {
                        if (block.type === "paragraph") return (
                          <p key={i} style={{ fontSize: 13, color: "var(--text-primary)", lineHeight: 1.65, margin: 0 }}>
                            {block.content}
                          </p>
                        );
                        if (block.type === "list") return (
                          <ul key={i} style={{ margin: 0, padding: "0 0 0 18px", listStyle: "disc" }}>
                            {(block.content as any[]).map((item: any, j: number) => (
                              <li key={j} style={{ fontSize: 13, color: "var(--text-primary)", lineHeight: 1.65, marginLeft: item.level * 10 }}>
                                {item.text}
                              </li>
                            ))}
                          </ul>
                        );
                        if (block.type === "table") return (
                          <div key={i} style={{ overflowX: "auto", borderRadius: 6, border: "1px solid var(--border)" }}>
                            <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 12 }}>
                              <tbody>
                                {(block.content as string[][]).map((row, r) => (
                                  <tr key={r}>
                                    {row.map((cell, c) => (
                                      <td key={c} style={{
                                        padding: "5px 8px", border: "1px solid var(--border)",
                                        color: "var(--text-primary)",
                                        background: r === 0 ? "var(--bg-subtle)" : "transparent",
                                        fontWeight: r === 0 ? 600 : 400,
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
          </div>

          {/* Draggable divider 1 */}
          <div
            onMouseDown={onDividerMouseDown("left")}
            style={{
              width: 5, flexShrink: 0, cursor: "col-resize",
              background: "var(--border)",
              transition: "background 120ms",
              position: "relative", zIndex: 10,
            }}
            onMouseEnter={(e) => (e.currentTarget.style.background = "var(--accent)")}
            onMouseLeave={(e) => (e.currentTarget.style.background = "var(--border)")}
            title="拖拽调整宽度"
          />

          {/* ── Center: Chat ── */}
          <div style={{
            flex: 1, display: "flex", flexDirection: "column",
            background: "var(--bg)",
            minWidth: 160, overflow: "hidden",
          }}>
            {/* Unified panel header */}
            <div style={{
              padding: "0 16px", borderBottom: "1px solid var(--border)",
              background: "var(--bg-elevated)", display: "flex", alignItems: "center", justifyContent: "space-between",
              height: 44, flexShrink: 0,
            }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)" }}>AI 对话</span>
              <button
                className="btn btn-accent btn-sm"
                onClick={handleGenerate}
                disabled={!sessionId || generating || loading}
                style={{ gap: 6 }}
              >
                {generating ? (
                  <><span className="spinner" style={{ width: 12, height: 12, borderTopColor: "white", borderColor: "rgba(255,255,255,.3)" }} />生成中…</>
                ) : (
                  <>
                    <svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M2 6.5h9M7.5 2.5l4 4-4 4"/>
                    </svg>
                    一键生成伪代码
                  </>
                )}
              </button>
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
              display: "flex", alignItems: "flex-end",
              flexShrink: 0,
            }}>
              <textarea
                ref={inputRef}
                value={userInput}
                onChange={(e) => setUserInput(e.target.value)}
                onKeyDown={handleInputKeyDown}
                placeholder="输入问题… Enter 发送 · Shift+Enter 换行"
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
            </div>
          </div>

          {/* Draggable divider 2 */}
          <div
            onMouseDown={onDividerMouseDown("right")}
            style={{
              width: 5, flexShrink: 0, cursor: "col-resize",
              background: "var(--border)",
              transition: "background 120ms",
              position: "relative", zIndex: 10,
            }}
            onMouseEnter={(e) => (e.currentTarget.style.background = "var(--accent)")}
            onMouseLeave={(e) => (e.currentTarget.style.background = "var(--border)")}
            title="拖拽调整宽度"
          />

          {/* ── Right: Pseudocode ── */}
          <div style={{ width: rightW ?? undefined, flex: rightW ? "none" : 1, minWidth: 160, display: "flex", flexDirection: "column", background: "var(--bg)", overflow: "hidden" }}>
            <div style={{
              padding: "0 16px", borderBottom: "1px solid var(--border)",
              background: "var(--bg-elevated)", display: "flex", alignItems: "center", justifyContent: "space-between",
              height: 44, flexShrink: 0,
            }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)" }}>伪代码</span>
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
