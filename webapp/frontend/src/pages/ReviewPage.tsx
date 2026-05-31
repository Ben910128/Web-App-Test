import DOMPurify from "dompurify";
import mammoth from "mammoth";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import AppShell from "../components/AppShell";
import {
  confirmParsed,
  getCampaignDocxUrl,
  getCampaignParsed,
  saveCampaignFields,
  updateField,
  uploadDocument,
} from "../api/documents";
import { useAuthStore } from "../store/authStore";
import type { ParsedField, RichTextBlock, UploadResponse } from "../types";


type LoadState = "empty" | "loading" | "loaded" | "error";

export default function ReviewPage() {
  const { campaignId } = useParams<{ campaignId: string }>();
  const isNew = campaignId === "new";
  const navigate = useNavigate();
  const employeeId = useAuthStore((s) => s.employeeId);
  const { token } = useAuthStore();

  const [docHtml, setDocHtml] = useState("");
  const [docFilename, setDocFilename] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [fields, setFields] = useState<Record<string, ParsedField>>({});
  const [richText, setRichText] = useState<Record<string, RichTextBlock[]>>({});
  const [parseErrors, setParseErrors] = useState<{ field: string; reason: string }[]>([]);
  const [loadState, setLoadState] = useState<LoadState>(isNew ? "empty" : "loading");
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [error, setError] = useState("");
  const debounceTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  // ── Load existing campaign on mount ──────────────────────────────
  useEffect(() => {
    if (isNew || !campaignId) return;
    setLoadState("loading");

    const loadExisting = async () => {
      try {
        // 1. Load parsed fields
        const parsedRes = await getCampaignParsed(campaignId);
        const data = parsedRes.data as any;
        setFields(data.fields ?? {});
        setRichText((data as any).rich_text ?? {});
        setParseErrors(data.parse_errors ?? []);
        if (data.session_id) setSessionId(data.session_id);

        // 2. Fetch docx and convert to HTML preview
        const docxUrl = getCampaignDocxUrl(campaignId);
        const docxRes = await fetch(docxUrl, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (docxRes.ok) {
          const arrayBuffer = await docxRes.arrayBuffer();
          const { value: rawHtml } = await mammoth.convertToHtml({ arrayBuffer });
          setDocHtml(DOMPurify.sanitize(rawHtml));
          // Try to get filename from Content-Disposition header
          const cd = docxRes.headers.get("content-disposition") ?? "";
          const match = cd.match(/filename\*?=(?:UTF-8'')?["']?([^;"'\n]+)/i);
          setDocFilename(match ? decodeURIComponent(match[1]) : "document.docx");
        }

        setLoadState("loaded");
      } catch {
        setLoadState("error");
        setError("加载活动数据失败，请刷新重试");
      }
    };

    loadExisting();
  }, [campaignId, isNew, token]);

  // ── Upload handler ────────────────────────────────────────────────
  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // Reset input so same file can be re-selected if needed
    e.target.value = "";

    setLoadState("loading");
    setError("");
    try {
      const arrayBuffer = await file.arrayBuffer();
      const { value: rawHtml } = await mammoth.convertToHtml({ arrayBuffer });
      setDocHtml(DOMPurify.sanitize(rawHtml));
      setDocFilename(file.name);

      const res = await uploadDocument(file, employeeId);
      const data: UploadResponse = res.data;
      setSessionId(data.session_id);
      setFields(data.fields);
      setRichText(data.rich_text ?? {});
      setParseErrors(data.parse_errors);
      setLoadState("loaded");
    } catch {
      setError("上传失败，请重试");
      setLoadState("empty");
    }
  };


  // ── Field change ──────────────────────────────────────────────────
  // New campaigns: debounce-save per field via session API
  // Existing campaigns: mark as corrected; user clicks "保存修改" to persist
  const handleFieldChange = useCallback(
    (fieldName: string, value: string) => {
      setSaveSuccess(false);
      setFields((prev) => ({
        ...prev,
        [fieldName]: { ...prev[fieldName], confirmed_value: value, is_corrected: true },
      }));
      if (isNew && sessionId) {
        clearTimeout(debounceTimers.current[fieldName]);
        debounceTimers.current[fieldName] = setTimeout(() => {
          updateField(sessionId, fieldName, value).catch(() => {});
        }, 1000);
      }
    },
    [isNew, sessionId]
  );

  // ── Save edits for existing campaign ─────────────────────────────
  const handleSaveExisting = async () => {
    if (!campaignId || isNew) return;
    setSaving(true); setError("");
    try {
      await saveCampaignFields(campaignId, fields);
      // Clear corrected flags after save
      setFields((prev) =>
        Object.fromEntries(
          Object.entries(prev).map(([k, v]) => [k, { ...v, is_corrected: false }])
        )
      );
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch {
      setError("保存失败，请重试");
    } finally {
      setSaving(false);
    }
  };

  // ── Confirm ───────────────────────────────────────────────────────
  const handleConfirm = async () => {
    if (!sessionId) return;
    setConfirming(true);
    try {
      await confirmParsed(sessionId);
      navigate(`/analysis/${sessionId}`);
    } catch {
      setError("确认失败，请重试");
    } finally {
      setConfirming(false);
    }
  };

  const fieldEntries = Object.entries(fields);
  const correctedCount = fieldEntries.filter(([, f]) => f.is_corrected).length;
  const canConfirm = loadState === "loaded" && (isNew ? !!sessionId : true);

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
              {isNew ? "新建活动 — 文档校对" : `活动 ${campaignId} — 校对`}
            </span>
            {docFilename && (
              <span className="badge badge-muted" style={{ fontFamily: "var(--font-mono)", fontSize: 11.5 }}>
                {docFilename}
              </span>
            )}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {correctedCount > 0 && (
              <span className="badge badge-amber">{correctedCount} 处已修改</span>
            )}
            {saveSuccess && (
              <span className="badge badge-green">已保存</span>
            )}
            {fieldEntries.length > 0 && (
              <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
                {fieldEntries.length} 个字段
              </span>
            )}

            {/* Existing campaign: save edits */}
            {!isNew && correctedCount > 0 && (
              <button
                className="btn btn-outline btn-sm"
                onClick={handleSaveExisting}
                disabled={saving}
                style={{ gap: 5 }}
              >
                {saving
                  ? <><span className="spinner" style={{ width: 12, height: 12 }} />保存中</>
                  : "保存修改"}
              </button>
            )}

            {/* New campaign: confirm (creates campaign dir) then go to analysis */}
            {isNew && canConfirm && (
              <button
                className="btn btn-primary btn-sm"
                onClick={handleConfirm}
                disabled={confirming}
                style={{ gap: 5 }}
              >
                {confirming
                  ? <><span className="spinner" style={{ width: 12, height: 12 }} />确认中</>
                  : "确认入库 →"}
              </button>
            )}

            {/* Both new (after confirm) and existing: go to analysis */}
            {!isNew && sessionId && (
              <button
                className="btn btn-primary btn-sm"
                onClick={() => navigate(`/analysis/${sessionId}`)}
                style={{ gap: 5 }}
              >
                进入逻辑分析 →
              </button>
            )}
          </div>
        </div>

        {error && (
          <div style={{
            padding: "8px 20px", background: "#FEF2F2", borderBottom: "1px solid #FECACA",
            fontSize: 13, color: "#DC2626", display: "flex", alignItems: "center", gap: 6,
          }}>
            <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
              <circle cx="6.5" cy="6.5" r="5.5" stroke="#DC2626" strokeWidth="1.2" />
              <path d="M6.5 4v2.5M6.5 8.5v.3" stroke="#DC2626" strokeWidth="1.3" strokeLinecap="round" />
            </svg>
            {error}
          </div>
        )}

        {/* ── Two-panel body ── */}
        <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>

          {/* Left: Word preview */}
          <div style={{ width: "50%", borderRight: "1px solid var(--border)", overflowY: "auto", padding: "24px", display: "flex", flexDirection: "column", gap: 16 }}>
            {loadState === "loading" && (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", flex: 1, gap: 12, minHeight: 200 }}>
                <span className="spinner" style={{ width: 24, height: 24 }} />
                <p style={{ fontSize: 13.5, color: "var(--text-muted)" }}>
                  {isNew ? "解析文档中…" : "加载文档中…"}
                </p>
              </div>
            )}

            {loadState === "empty" && (
              <label className="upload-zone" style={{ minHeight: 240 }}>
                <div style={{
                  width: 48, height: 48, borderRadius: 12, background: "var(--accent-light)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  color: "var(--accent)", marginBottom: 14,
                }}>
                  <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 14.5v1.5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V14.5" />
                    <path d="M7.5 9.5L11 6l3.5 3.5" />
                    <line x1="11" y1="6" x2="11" y2="16" />
                  </svg>
                </div>
                <p style={{ fontSize: 14, fontWeight: 500, color: "var(--text-primary)", margin: "0 0 4px" }}>
                  上传 Word 文档
                </p>
                <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: 0 }}>
                  点击或拖拽 .docx 文件至此处
                </p>
                <input type="file" accept=".docx" style={{ display: "none" }} onChange={handleFileSelect} />
              </label>
            )}

            {loadState === "loaded" && docHtml && (
              <>
                {/* Re-upload bar */}
                <div style={{
                  display: "flex", alignItems: "center", justifyContent: "space-between",
                  padding: "8px 12px", background: "var(--bg-subtle)",
                  border: "1px solid var(--border)", borderRadius: 8,
                  flexShrink: 0,
                }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="var(--text-muted)" strokeWidth="1.4">
                      <path d="M2 4h10M4 2l-2 2 2 2M10 10H2M12 8l-2 2 2 2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                    <span style={{ fontSize: 12.5, color: "var(--text-secondary)", fontFamily: "var(--font-mono)" }}>
                      {docFilename}
                    </span>
                  </div>
                  <label style={{ cursor: "pointer" }}>
                    <span className="btn btn-outline btn-sm" style={{ fontSize: 12 }}>
                      更换文档
                    </span>
                    <input
                      type="file"
                      accept=".docx"
                      style={{ display: "none" }}
                      onChange={handleFileSelect}
                    />
                  </label>
                </div>

                <div className="doc-preview animate-fade-in" dangerouslySetInnerHTML={{ __html: docHtml }} />
              </>
            )}

            {loadState === "error" && (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12, paddingTop: 40 }}>
                <p style={{ fontSize: 13.5, color: "var(--text-muted)" }}>{error || "加载失败"}</p>
                <label className="btn btn-outline btn-sm" style={{ cursor: "pointer" }}>
                  重新上传文档
                  <input type="file" accept=".docx" style={{ display: "none" }} onChange={handleFileSelect} />
                </label>
              </div>
            )}
          </div>

          {/* Right: All parsed elements */}
          <div style={{ width: "50%", overflowY: "auto", padding: "20px 20px 32px", background: "var(--bg-elevated)" }}>
            {loadState === "loading" && (
              <div style={{ color: "var(--text-muted)", fontSize: 13.5 }}>加载中…</div>
            )}
            {loadState === "empty" && (
              <div style={{ color: "var(--text-muted)", fontSize: 13.5, paddingTop: 16 }}>
                上传文档后，系统将自动提取所有字段和业务规则
              </div>
            )}

            {loadState === "loaded" && (
              <div className="animate-fade-in">
                {/* Parse warnings */}
                {parseErrors.length > 0 && (
                  <div style={{
                    marginBottom: 16, padding: "8px 10px",
                    background: "#FEFCE8", border: "1px solid #FEF08A", borderRadius: 8, fontSize: 12,
                  }}>
                    <p style={{ fontWeight: 600, color: "#A16207", margin: "0 0 4px" }}>⚠ 解析警告</p>
                    {parseErrors.map((e) => (
                      <p key={e.field} style={{ color: "#92400E", margin: "2px 0" }}>· {e.field}: {e.reason}</p>
                    ))}
                  </div>
                )}

                {/* Structured fields — 2-column floating-label grid */}
                {fieldEntries.length > 0 && (
                  <>
                    <p className="label-xs" style={{ marginBottom: 14 }}>结构化字段</p>
                    <div style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      gap: "18px 16px",
                      marginBottom: 28,
                    }}>
                      {fieldEntries.map(([name, field]) => {
                        const val = String(field.confirmed_value ?? "");
                        // Long text or campaign_name → full width; short/checkbox/dropdown → half
                        const isWide = field.field_type === "text" && (val.length > 18 || name === "campaign_name");
                        const borderColor = field.is_corrected ? "#FCD34D" : "var(--border-strong)";
                        return (
                          <div
                            key={name}
                            style={{
                              gridColumn: isWide ? "1 / -1" : undefined,
                              position: "relative",
                              border: `1px solid ${borderColor}`,
                              borderRadius: 8,
                              padding: "10px 12px 8px",
                              background: "var(--bg-elevated)",
                              transition: "border-color 150ms",
                            }}
                          >
                            {/* Floating label on border */}
                            <span style={{
                              position: "absolute",
                              top: -9,
                              left: 10,
                              background: "var(--bg-elevated)",
                              padding: "0 4px",
                              fontSize: 11.5,
                              fontWeight: 500,
                              color: field.is_corrected ? "var(--amber-600)" : "var(--text-secondary)",
                              lineHeight: 1,
                              fontFamily: "var(--font-mono)",
                              whiteSpace: "nowrap",
                            }}>
                              {name}
                            </span>
                            <input
                              style={{
                                border: "none", outline: "none",
                                width: "100%", background: "transparent",
                                fontSize: 13.5, color: "var(--text-primary)",
                                padding: 0, fontFamily: "var(--font-ui)",
                              }}
                              value={val}
                              onChange={(e) => handleFieldChange(name, e.target.value)}
                              placeholder="（空）"
                              onFocus={(e) => {
                                (e.target.closest("[data-field]") as HTMLElement | null)?.style &&
                                ((e.target.parentElement as HTMLElement).style.borderColor = "var(--accent)");
                              }}
                              onBlur={(e) => {
                                (e.target.parentElement as HTMLElement).style.borderColor = borderColor;
                              }}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}

                {/* Rich text sections — business rules, output requirements */}
                {Object.entries(richText).map(([section, blocks]) => (
                  <div key={section} style={{ marginBottom: 24 }}>
                    <p className="label-xs" style={{ marginBottom: 12 }}>{section}</p>
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      {blocks.map((block, i) => {
                        if (block.type === "paragraph") return (
                          <p key={i} style={{
                            fontSize: 13.5, color: "var(--text-primary)", lineHeight: 1.7,
                            margin: 0, padding: "10px 14px",
                            background: "var(--bg)", borderRadius: 7,
                            border: "1px solid var(--border)",
                          }}>
                            {block.content}
                          </p>
                        );
                        if (block.type === "list") return (
                          <div key={i} style={{
                            padding: "10px 14px", background: "var(--bg)",
                            borderRadius: 7, border: "1px solid var(--border)",
                          }}>
                            <ul style={{ margin: 0, padding: "0 0 0 18px" }}>
                              {block.content.map((item, j) => (
                                <li key={j} style={{
                                  fontSize: 13.5, color: "var(--text-primary)", lineHeight: 1.7,
                                  marginLeft: item.level * 14,
                                }}>
                                  {item.text}
                                </li>
                              ))}
                            </ul>
                          </div>
                        );
                        if (block.type === "table") return (
                          <div key={i} style={{ overflowX: "auto", borderRadius: 7, border: "1px solid var(--border)" }}>
                            <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13 }}>
                              <tbody>
                                {block.content.map((row, r) => (
                                  <tr key={r}>
                                    {row.map((cell, c) => (
                                      <td key={c} style={{
                                        padding: "7px 12px",
                                        border: "1px solid var(--border)",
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
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
