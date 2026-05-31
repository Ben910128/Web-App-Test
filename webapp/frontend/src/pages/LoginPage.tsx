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
      background: "var(--bg)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      position: "relative",
      overflow: "hidden",
    }}>
      {/* Subtle warm gradient blobs */}
      <div style={{
        position: "absolute", inset: 0, pointerEvents: "none",
        background: `
          radial-gradient(ellipse 55% 40% at 15% 25%, rgba(217,119,6,.07) 0%, transparent 60%),
          radial-gradient(ellipse 45% 50% at 85% 75%, rgba(180,83,9,.05) 0%, transparent 55%)
        `,
      }} />

      <div className="animate-fade-up" style={{ width: "100%", maxWidth: 380, padding: "0 20px", position: "relative", zIndex: 1 }}>
        {/* Logo */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 32 }}>
          <div style={{
            width: 44, height: 44, borderRadius: 12,
            background: "linear-gradient(135deg, #D97706 0%, #92400E 100%)",
            display: "flex", alignItems: "center", justifyContent: "center",
            boxShadow: "0 4px 16px rgba(217,119,6,.25)",
          }}>
            <svg width="20" height="20" viewBox="0 0 16 16" fill="none">
              <path d="M3 12V6l5-3 5 3v6l-5 3-5-3Z" stroke="white" strokeWidth="1.5" strokeLinejoin="round"/>
              <path d="M8 3v12M3 6l5 3 5-3" stroke="white" strokeWidth="1.5" strokeLinejoin="round"/>
            </svg>
          </div>
          <div>
            <div style={{ fontFamily: "var(--font-display)", fontSize: 24, fontWeight: 500, color: "var(--sand-800)", lineHeight: 1.1 }}>
              AI Camp
            </div>
            <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 1 }}>
              Campaign Analysis Platform
            </div>
          </div>
        </div>

        {/* Card */}
        <div className="card" style={{ padding: "28px 28px 24px" }}>
          <h2 style={{ fontFamily: "var(--font-display)", fontSize: 22, fontWeight: 400, color: "var(--sand-800)", margin: "0 0 4px" }}>
            欢迎回来
          </h2>
          <p style={{ fontSize: 13.5, color: "var(--text-muted)", margin: "0 0 24px" }}>
            请输入工号以继续
          </p>

          <div style={{ marginBottom: 14 }}>
            <label style={{ display: "block", fontSize: 12.5, fontWeight: 500, color: "var(--text-secondary)", marginBottom: 7 }}>
              工号
            </label>
            <input
              className="input"
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleLogin()}
              placeholder="例如 EMP001"
              autoFocus
            />
          </div>

          {error && (
            <p style={{ fontSize: 12.5, color: "#DC2626", margin: "0 0 12px", display: "flex", alignItems: "center", gap: 5 }}>
              <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
                <circle cx="6.5" cy="6.5" r="5.5" stroke="#DC2626" strokeWidth="1.2"/>
                <path d="M6.5 4v3M6.5 8.5v.5" stroke="#DC2626" strokeWidth="1.3" strokeLinecap="round"/>
              </svg>
              {error}
            </p>
          )}

          <button
            className="btn btn-primary btn-lg"
            onClick={handleLogin}
            disabled={loading}
            style={{ width: "100%" }}
          >
            {loading ? (
              <><span className="spinner" style={{ width: 14, height: 14 }} />登录中…</>
            ) : "登录"}
          </button>
        </div>

        <p style={{ textAlign: "center", fontSize: 12, color: "var(--text-muted)", marginTop: 20 }}>
          内部系统 · 仅限授权使用
        </p>
      </div>
    </div>
  );
}
