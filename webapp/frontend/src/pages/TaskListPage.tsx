import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppShell from "../components/AppShell";
import { listCampaigns } from "../api/tasks";
import { useAuthStore } from "../store/authStore";
import type { Campaign } from "../types";

const STAGE_CONFIG: Record<string, { label: string; badge: string; icon: string }> = {
  parsing:   { label: "解析中",  badge: "badge-amber",  icon: "⟳" },
  reviewing: { label: "校对中",  badge: "badge-blue",   icon: "✎" },
  analysis:  { label: "分析中",  badge: "badge-muted",  icon: "◎" },
  structure: { label: "结构化",  badge: "badge-blue",   icon: "⊞" },
  done:      { label: "已完成",  badge: "badge-green",  icon: "✓" },
};

function EmptyState({ onNew }: { onNew: () => void }) {
  return (
    <div className="animate-fade-up" style={{
      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
      flex: 1, padding: "80px 24px", textAlign: "center",
    }}>
      <div style={{
        width: 64, height: 64, borderRadius: 16,
        background: "var(--amber-100)", color: "var(--amber-600)",
        display: "flex", alignItems: "center", justifyContent: "center",
        marginBottom: 20,
      }}>
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
          <polyline points="14 2 14 8 20 8"/>
          <line x1="12" y1="18" x2="12" y2="12"/>
          <line x1="9" y1="15" x2="15" y2="15"/>
        </svg>
      </div>
      <h3 style={{ fontFamily: "var(--font-display)", fontSize: 22, fontWeight: 400, color: "var(--sand-800)", margin: "0 0 8px" }}>
        暂无活动
      </h3>
      <p style={{ fontSize: 14, color: "var(--text-secondary)", margin: "0 0 24px", maxWidth: 300 }}>
        上传 Word 需求文档，开始生成活动分析框架
      </p>
      <button className="btn btn-primary btn-lg" onClick={onNew}>
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <path d="M7 1.5v11M1.5 7h11"/>
        </svg>
        上传文档
      </button>
    </div>
  );
}

function CampaignCard({ campaign, onClick }: { campaign: Campaign; onClick: () => void }) {
  const cfg = STAGE_CONFIG[campaign.stage] ?? { label: campaign.stage, badge: "badge-muted", icon: "·" };
  const date = new Date(campaign.created_at);
  const dateStr = date.toLocaleDateString("zh-CN", { month: "short", day: "numeric" });
  const timeStr = date.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" });

  return (
    <div
      className="card card-interactive animate-fade-up"
      onClick={onClick}
      style={{ padding: "16px 20px", display: "flex", alignItems: "center", gap: 16 }}
    >
      <div style={{
        width: 40, height: 40, borderRadius: 10, flexShrink: 0,
        background: "var(--bg-subtle)",
        display: "flex", alignItems: "center", justifyContent: "center",
        color: "var(--accent)", fontSize: 18, fontFamily: "var(--font-display)",
      }}>
        {cfg.icon}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 500, color: "var(--text-primary)", fontSize: 14, marginBottom: 2 }}>
          {campaign.campaign_id}
        </div>
        <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
          {dateStr} · {timeStr}
        </div>
      </div>
      <span className={`badge ${cfg.badge}`}>{cfg.label}</span>
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="var(--text-muted)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
        <path d="M5 3l4 4-4 4"/>
      </svg>
    </div>
  );
}

export default function TaskListPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const employeeId = useAuthStore((s) => s.employeeId);
  const navigate = useNavigate();

  useEffect(() => {
    if (!employeeId) { navigate("/"); return; }
    listCampaigns(employeeId)
      .then((r) => setCampaigns(r.data))
      .catch(() => setCampaigns([]))
      .finally(() => setLoading(false));
  }, [employeeId, navigate]);

  return (
    <AppShell>
      <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column" }}>
        {/* Page header */}
        <div style={{
          padding: "28px 32px 20px",
          borderBottom: "1px solid var(--border)",
          background: "var(--bg-elevated)",
          display: "flex", alignItems: "flex-end", justifyContent: "space-between",
        }}>
          <div>
            <h1 style={{ fontFamily: "var(--font-display)", fontSize: 26, fontWeight: 400, color: "var(--sand-800)", margin: "0 0 4px" }}>
              活动列表
            </h1>
            <p style={{ fontSize: 13.5, color: "var(--text-secondary)", margin: 0 }}>
              {loading ? "加载中…" : `共 ${campaigns.length} 个活动`}
            </p>
          </div>
          <button className="btn btn-primary" onClick={() => navigate("/review/new")}>
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M6 1v10M1 6h10"/>
            </svg>
            新建活动
          </button>
        </div>

        {/* Content */}
        <div style={{ flex: 1, padding: "24px 32px", display: "flex", flexDirection: "column" }}>
          {loading ? (
            <div style={{ display: "flex", gap: 10, alignItems: "center", color: "var(--text-muted)", paddingTop: 40 }}>
              <span className="spinner" />
              <span style={{ fontSize: 14 }}>加载活动列表…</span>
            </div>
          ) : campaigns.length === 0 ? (
            <EmptyState onNew={() => navigate("/review/new")} />
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10, maxWidth: 680 }}>
              {campaigns.map((c, i) => (
                <div key={c.campaign_id} className={`stagger-${Math.min(i + 1, 5)}`}>
                  <CampaignCard
                    campaign={c}
                    onClick={() => navigate(`/review/${c.campaign_id}`)}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
