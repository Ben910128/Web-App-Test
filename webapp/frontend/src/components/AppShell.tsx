import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { listCampaigns } from "../api/tasks";
import { useAuthStore } from "../store/authStore";
import type { Campaign } from "../types";

const STAGE_DOT: Record<string, string> = {
  parsing:   "#F59E0B",
  reviewing: "#3B82F6",
  analysis:  "#8B5CF6",
  structure: "#6366F1",
  done:      "#22C55E",
};


function CampaignDot({ stage }: { stage: string }) {
  return (
    <span
      style={{
        width: 7, height: 7, borderRadius: "50%", flexShrink: 0,
        background: STAGE_DOT[stage] ?? "#BAB3A9",
        display: "inline-block",
      }}
    />
  );
}

function Logo() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "20px 16px 16px" }}>
      <div style={{
        width: 32, height: 32, borderRadius: 8,
        background: "linear-gradient(135deg, #D97706 0%, #B45309 100%)",
        display: "flex", alignItems: "center", justifyContent: "center",
        flexShrink: 0,
      }}>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <path d="M3 12V6l5-3 5 3v6l-5 3-5-3Z" stroke="white" strokeWidth="1.4" strokeLinejoin="round"/>
          <path d="M8 3v12M3 6l5 3 5-3" stroke="white" strokeWidth="1.4" strokeLinejoin="round"/>
        </svg>
      </div>
      <div>
        <div style={{ fontFamily: "var(--font-display)", fontSize: 18, fontWeight: 500, color: "#E8E2DA", lineHeight: 1.2 }}>
          AI Camp
        </div>
        <div style={{ fontSize: 10.5, color: "var(--text-sidebar-muted)", letterSpacing: ".02em" }}>
          Campaign Analysis
        </div>
      </div>
    </div>
  );
}

interface AppShellProps {
  children: React.ReactNode;
}

export default function AppShell({ children }: AppShellProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { employeeId, clearAuth } = useAuthStore();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);

  useEffect(() => {
    if (!employeeId) return;
    listCampaigns(employeeId)
      .then((r) => setCampaigns(r.data))
      .catch(() => {});
  }, [employeeId, location.pathname]);

  const handleLogout = () => {
    clearAuth();
    navigate("/");
  };

  const isOnCampaign = (id: string) => location.pathname.includes(id);

  return (
    <div style={{ display: "flex", height: "100vh", overflow: "hidden" }}>
      {/* ── Sidebar ── */}
      <aside className="sidebar">
        <Logo />

        {/* Divider */}
        <div style={{ height: 1, background: "rgba(255,255,255,.07)", margin: "0 16px 12px" }} />

        {/* Nav actions */}
        <div style={{ padding: "0 10px", display: "flex", flexDirection: "column", gap: 2 }}>
          <button
            className={`sidebar-nav-item ${location.pathname === "/tasks" ? "active" : ""}`}
            onClick={() => navigate("/tasks")}
          >
            <svg width="15" height="15" viewBox="0 0 15 15" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round">
              <rect x="1.5" y="1.5" width="5" height="5" rx="1"/>
              <rect x="8.5" y="1.5" width="5" height="5" rx="1"/>
              <rect x="1.5" y="8.5" width="5" height="5" rx="1"/>
              <rect x="8.5" y="8.5" width="5" height="5" rx="1"/>
            </svg>
            全部活动
          </button>
          <button
            className="sidebar-nav-item"
            onClick={() => navigate("/review/new")}
          >
            <svg width="15" height="15" viewBox="0 0 15 15" fill="none" stroke="currentColor" strokeWidth="1.4">
              <path d="M7.5 2.5v10M2.5 7.5h10" strokeLinecap="round"/>
            </svg>
            新建活动
          </button>
        </div>

        {/* Recent campaigns */}
        {campaigns.length > 0 && (
          <>
            <div style={{ margin: "16px 16px 6px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span className="label-xs" style={{ color: "var(--text-sidebar-muted)" }}>最近活动</span>
            </div>
            <div style={{ padding: "0 10px", flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 1 }}>
              {campaigns.slice(0, 12).map((c) => (
                <button
                  key={c.campaign_id}
                  className={`sidebar-nav-item ${isOnCampaign(c.campaign_id) ? "active" : ""}`}
                  onClick={() => navigate(`/review/${c.campaign_id}`)}
                  title={c.campaign_id}
                >
                  <CampaignDot stage={c.stage} />
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", flex: 1 }}>
                    {c.campaign_id}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}

        {/* Spacer */}
        {campaigns.length === 0 && <div style={{ flex: 1 }} />}

        {/* Footer */}
        <div style={{ padding: "12px 10px 16px", borderTop: "1px solid rgba(255,255,255,.07)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 9, padding: "7px 11px", borderRadius: 7 }}>
            <div style={{
              width: 28, height: 28, borderRadius: "50%",
              background: "linear-gradient(135deg, #D97706, #92400E)",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 12, fontWeight: 600, color: "white", flexShrink: 0,
            }}>
              {employeeId.slice(0, 2).toUpperCase()}
            </div>
            <span style={{ fontSize: 13, color: "var(--text-sidebar)", flex: 1, overflow: "hidden", textOverflow: "ellipsis" }}>
              {employeeId}
            </span>
            <button
              onClick={handleLogout}
              title="退出"
              style={{
                background: "none", border: "none", cursor: "pointer",
                color: "var(--text-sidebar-muted)", padding: 2, borderRadius: 4,
                transition: "color 120ms",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = "#E8E2DA")}
              onMouseLeave={(e) => (e.currentTarget.style.color = "var(--text-sidebar-muted)")}
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                <path d="M5 7h7M9 4.5l2.5 2.5L9 9.5"/>
                <path d="M5 2H2.5A1 1 0 0 0 1.5 3v8a1 1 0 0 0 1 1H5"/>
              </svg>
            </button>
          </div>
        </div>
      </aside>

      {/* ── Main content ── */}
      <main style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", background: "var(--bg)" }}>
        {children}
      </main>
    </div>
  );
}
