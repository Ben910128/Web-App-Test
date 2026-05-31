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
    <span style={{
      width: 7, height: 7, borderRadius: "50%", flexShrink: 0,
      background: STAGE_DOT[stage] ?? "#BAB3A9",
      display: "inline-block",
    }} />
  );
}

function Logo({ collapsed }: { collapsed: boolean }) {
  return (
    <div style={{
      display: "flex", alignItems: "center",
      gap: collapsed ? 0 : 10,
      padding: collapsed ? "18px 0 14px" : "18px 16px 14px",
      justifyContent: collapsed ? "center" : "flex-start",
      transition: "padding 220ms",
    }}>
      <div style={{
        width: 32, height: 32, borderRadius: 8, flexShrink: 0,
        background: "linear-gradient(135deg, #D97706 0%, #B45309 100%)",
        display: "flex", alignItems: "center", justifyContent: "center",
      }}>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <path d="M3 12V6l5-3 5 3v6l-5 3-5-3Z" stroke="white" strokeWidth="1.4" strokeLinejoin="round"/>
          <path d="M8 3v12M3 6l5 3 5-3" stroke="white" strokeWidth="1.4" strokeLinejoin="round"/>
        </svg>
      </div>
      {!collapsed && (
        <div style={{ overflow: "hidden" }}>
          <div style={{ fontFamily: "var(--font-display)", fontSize: 18, fontWeight: 500, color: "var(--sand-800)", lineHeight: 1.2, whiteSpace: "nowrap" }}>
            AI Camp
          </div>
          <div style={{ fontSize: 10.5, color: "var(--text-muted)", letterSpacing: ".02em", whiteSpace: "nowrap" }}>
            Campaign Analysis
          </div>
        </div>
      )}
    </div>
  );
}

interface AppShellProps { children: React.ReactNode; }

export default function AppShell({ children }: AppShellProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { employeeId, clearAuth } = useAuthStore();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [collapsed, setCollapsed] = useState(true);

  const refreshCampaigns = () => {
    if (!employeeId) return;
    listCampaigns(employeeId)
      .then((r) => setCampaigns(r.data))
      .catch(() => {});
  };

  useEffect(() => {
    refreshCampaigns();
  }, [employeeId, location.pathname]);

  useEffect(() => {
    window.addEventListener("campaign-hidden", refreshCampaigns);
    return () => window.removeEventListener("campaign-hidden", refreshCampaigns);
  }, [employeeId]);

  const handleLogout = () => { clearAuth(); navigate("/"); };
  const isOnCampaign = (id: string) => location.pathname.includes(id);

  const W = collapsed ? 52 : 252;

  return (
    <div style={{ display: "flex", height: "100vh", overflow: "hidden" }}>
      {/* ── Sidebar ── */}
      <aside style={{
        background: "var(--sidebar-bg)",
        borderRight: "1px solid var(--border)",
        width: W, flexShrink: 0,
        display: "flex", flexDirection: "column",
        height: "100vh", position: "sticky", top: 0,
        transition: "width 220ms cubic-bezier(.4,0,.2,1)",
        overflow: "hidden",
      }}>
        <Logo collapsed={collapsed} />

        {/* Divider */}
        <div style={{ height: 1, background: "var(--border)", margin: collapsed ? "0 8px 10px" : "0 16px 10px", transition: "margin 220ms" }} />

        {/* Nav items */}
        <div style={{ padding: collapsed ? "0 8px" : "0 10px", display: "flex", flexDirection: "column", gap: 2 }}>
          <button
            className={`sidebar-nav-item ${location.pathname === "/tasks" ? "active" : ""}`}
            style={{ justifyContent: collapsed ? "center" : "flex-start" }}
            onClick={() => navigate("/tasks")}
            title={collapsed ? "全部活动" : undefined}
          >
            <svg width="15" height="15" viewBox="0 0 15 15" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" style={{ flexShrink: 0 }}>
              <rect x="1.5" y="1.5" width="5" height="5" rx="1"/>
              <rect x="8.5" y="1.5" width="5" height="5" rx="1"/>
              <rect x="1.5" y="8.5" width="5" height="5" rx="1"/>
              <rect x="8.5" y="8.5" width="5" height="5" rx="1"/>
            </svg>
            {!collapsed && "全部活动"}
          </button>
          <button
            className="sidebar-nav-item"
            style={{ justifyContent: collapsed ? "center" : "flex-start" }}
            onClick={() => navigate("/review/new")}
            title={collapsed ? "新建活动" : undefined}
          >
            <svg width="15" height="15" viewBox="0 0 15 15" fill="none" stroke="currentColor" strokeWidth="1.4" style={{ flexShrink: 0 }}>
              <path d="M7.5 2.5v10M2.5 7.5h10" strokeLinecap="round"/>
            </svg>
            {!collapsed && "新建活动"}
          </button>
        </div>

        {/* Campaign list */}
        {!collapsed && campaigns.length > 0 && (
          <>
            <div style={{ margin: "16px 16px 6px" }}>
              <span className="label-xs">最近活动</span>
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
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", flex: 1 }}>{c.campaign_id}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {(collapsed || campaigns.length === 0) && <div style={{ flex: 1 }} />}

        {/* Collapse toggle */}
        <div style={{
          padding: collapsed ? "8px 0" : "8px 10px",
          display: "flex", justifyContent: collapsed ? "center" : "flex-end",
          borderTop: "1px solid var(--border)",
        }}>
          <button
            onClick={() => setCollapsed((v) => !v)}
            title={collapsed ? "展开侧边栏" : "收起侧边栏"}
            style={{
              width: 28, height: 28, borderRadius: 6,
              background: "var(--bg-subtle)", border: "1px solid var(--border)",
              cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
              color: "var(--text-muted)", transition: "background 120ms, color 120ms",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = "var(--sand-200)";
              e.currentTarget.style.color = "var(--text-primary)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "var(--bg-subtle)";
              e.currentTarget.style.color = "var(--text-muted)";
            }}
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.7"
              strokeLinecap="round" strokeLinejoin="round"
              style={{ transform: collapsed ? "rotate(180deg)" : "none", transition: "transform 220ms" }}>
              <path d="M7.5 2L3.5 6l4 4"/>
            </svg>
          </button>
        </div>

        {/* Footer: user info */}
        <div style={{ padding: collapsed ? "8px 8px 12px" : "8px 10px 12px" }}>
          <div style={{
            display: "flex", alignItems: "center", gap: collapsed ? 0 : 9,
            padding: collapsed ? "6px 0" : "6px 9px", borderRadius: 7,
            justifyContent: collapsed ? "center" : "flex-start",
          }}>
            <div style={{
              width: 28, height: 28, borderRadius: "50%", flexShrink: 0,
              background: "linear-gradient(135deg, #D97706, #92400E)",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 11, fontWeight: 600, color: "white",
            }} title={collapsed ? employeeId : undefined}>
              {employeeId.slice(0, 2).toUpperCase()}
            </div>
            {!collapsed && (
              <>
                <span style={{ fontSize: 13, color: "var(--text-secondary)", flex: 1, overflow: "hidden", textOverflow: "ellipsis" }}>
                  {employeeId}
                </span>
                <button
                  onClick={handleLogout} title="退出"
                  style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)", padding: 2, borderRadius: 4, transition: "color 120ms" }}
                  onMouseEnter={(e) => (e.currentTarget.style.color = "var(--text-primary)")}
                  onMouseLeave={(e) => (e.currentTarget.style.color = "var(--text-muted)")}
                >
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                    <path d="M5 7h7M9 4.5l2.5 2.5L9 9.5"/>
                    <path d="M5 2H2.5A1 1 0 0 0 1.5 3v8a1 1 0 0 0 1 1H5"/>
                  </svg>
                </button>
              </>
            )}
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
