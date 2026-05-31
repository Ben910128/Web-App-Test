import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { login } from "../api/auth";
import { useAuthStore } from "../store/authStore";

export default function LoginPage() {
  const [employeeId, setEmployeeId] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);

  const handleLogin = async () => {
    if (!employeeId.trim()) { setError("请输入工号"); return; }
    setLoading(true); setError("");
    try {
      const res = await login(employeeId.trim());
      setAuth(res.data.employee_id, res.data.token);
      navigate("/tasks");
    } catch {
      setError("登录失败，请重试");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: "100vh",
      background: "var(--sand-900)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      position: "relative",
      overflow: "hidden",
    }}>
      {/* Ambient background blobs */}
      <div style={{
        position: "absolute", inset: 0, pointerEvents: "none",
        background: `
          radial-gradient(ellipse 60% 40% at 20% 30%, rgba(217,119,6,.18) 0%, transparent 60%),
          radial-gradient(ellipse 50% 60% at 80% 70%, rgba(180,83,9,.12) 0%, transparent 55%)
        `,
      }} />
      {/* Subtle grid texture */}
      <div style={{
        position: "absolute", inset: 0, pointerEvents: "none", opacity: .04,
        backgroundImage: `
          linear-gradient(rgba(255,255,255,.6) 1px, transparent 1px),
          linear-gradient(90deg, rgba(255,255,255,.6) 1px, transparent 1px)
        `,
        backgroundSize: "48px 48px",
      }} />

      <div className="animate-fade-up" style={{ width: "100%", maxWidth: 380, padding: "0 20px", position: "relative", zIndex: 1 }}>
        {/* Logo mark */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 32 }}>
          <div style={{
            width: 44, height: 44, borderRadius: 12,
            background: "linear-gradient(135deg, #D97706 0%, #92400E 100%)",
            display: "flex", alignItems: "center", justifyContent: "center",
            boxShadow: "0 4px 20px rgba(217,119,6,.4)",
          }}>
            <svg width="20" height="20" viewBox="0 0 16 16" fill="none">
              <path d="M3 12V6l5-3 5 3v6l-5 3-5-3Z" stroke="white" strokeWidth="1.5" strokeLinejoin="round"/>
              <path d="M8 3v12M3 6l5 3 5-3" stroke="white" strokeWidth="1.5" strokeLinejoin="round"/>
            </svg>
          </div>
          <div>
            <div style={{ fontFamily: "var(--font-display)", fontSize: 24, fontWeight: 500, color: "#F5F1EB", lineHeight: 1.1 }}>
              AI Camp
            </div>
            <div style={{ fontSize: 12, color: "var(--text-sidebar-muted)", marginTop: 1 }}>
              Campaign Analysis Platform
            </div>
          </div>
        </div>

        {/* Card */}
        <div style={{
          background: "rgba(255,255,255,.04)",
          border: "1px solid rgba(255,255,255,.08)",
          borderRadius: 16,
          padding: "28px 28px 24px",
          backdropFilter: "blur(12px)",
        }}>
          <h2 style={{ fontFamily: "var(--font-display)", fontSize: 22, fontWeight: 400, color: "#E8E2DA", margin: "0 0 4px" }}>
            欢迎回来
          </h2>
          <p style={{ fontSize: 13.5, color: "var(--text-sidebar-muted)", margin: "0 0 24px" }}>
            请输入工号以继续
          </p>

          <div style={{ marginBottom: 14 }}>
            <label style={{ display: "block", fontSize: 12.5, fontWeight: 500, color: "rgba(232,226,218,.6)", marginBottom: 7 }}>
              工号
            </label>
            <input
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleLogin()}
              placeholder="例如 EMP001"
              autoFocus
              style={{
                width: "100%", background: "rgba(255,255,255,.06)",
                border: "1px solid rgba(255,255,255,.1)",
                borderRadius: 8, padding: "10px 14px",
                fontFamily: "var(--font-ui)", fontSize: 14,
                color: "#E8E2DA", outline: "none",
                transition: "border-color 150ms, box-shadow 150ms",
                boxSizing: "border-box",
              }}
              onFocus={(e) => {
                e.target.style.borderColor = "var(--amber-500)";
                e.target.style.boxShadow = "0 0 0 3px rgba(217,119,6,.2)";
              }}
              onBlur={(e) => {
                e.target.style.borderColor = "rgba(255,255,255,.1)";
                e.target.style.boxShadow = "none";
              }}
            />
          </div>

          {error && (
            <p style={{ fontSize: 12.5, color: "#FCA5A5", margin: "0 0 12px", display: "flex", alignItems: "center", gap: 5 }}>
              <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
                <circle cx="6.5" cy="6.5" r="5.5" stroke="#FCA5A5" strokeWidth="1.2"/>
                <path d="M6.5 4v3M6.5 8.5v.5" stroke="#FCA5A5" strokeWidth="1.3" strokeLinecap="round"/>
              </svg>
              {error}
            </p>
          )}

          <button
            onClick={handleLogin}
            disabled={loading}
            style={{
              width: "100%", padding: "11px 16px",
              background: loading ? "rgba(217,119,6,.5)" : "var(--accent)",
              border: "1px solid " + (loading ? "rgba(217,119,6,.5)" : "var(--accent)"),
              borderRadius: 8, cursor: loading ? "default" : "pointer",
              fontFamily: "var(--font-ui)", fontSize: 14.5, fontWeight: 500,
              color: "white", display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
              transition: "all 130ms ease",
            }}
            onMouseEnter={(e) => { if (!loading) e.currentTarget.style.background = "var(--accent-hover)"; }}
            onMouseLeave={(e) => { if (!loading) e.currentTarget.style.background = "var(--accent)"; }}
          >
            {loading ? (
              <>
                <span className="spinner" style={{ borderTopColor: "white", borderColor: "rgba(255,255,255,.3)", width: 14, height: 14 }} />
                登录中…
              </>
            ) : "登录"}
          </button>
        </div>

        <p style={{ textAlign: "center", fontSize: 12, color: "var(--text-sidebar-muted)", marginTop: 20 }}>
          内部系统 · 仅限授权使用
        </p>
      </div>
    </div>
  );
}
