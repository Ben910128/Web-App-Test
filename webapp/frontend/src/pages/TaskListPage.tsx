import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { listCampaigns } from "../api/tasks";
import { useAuthStore } from "../store/authStore";
import type { Campaign } from "../types";

const STAGE_LABELS: Record<string, string> = {
  parsing: "Parsing",
  reviewing: "Reviewing",
  analysis: "Analysis",
  structure: "Structure",
  done: "Done",
};

const STAGE_COLORS: Record<string, string> = {
  parsing: "bg-yellow-100 text-yellow-800",
  reviewing: "bg-blue-100 text-blue-800",
  analysis: "bg-purple-100 text-purple-800",
  structure: "bg-indigo-100 text-indigo-800",
  done: "bg-green-100 text-green-800",
};

export default function TaskListPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const employeeId = useAuthStore((s) => s.employeeId);
  const navigate = useNavigate();

  useEffect(() => {
    if (!employeeId) { navigate("/"); return; }
    listCampaigns(employeeId)
      .then((res) => setCampaigns(res.data))
      .catch(() => setCampaigns([]))
      .finally(() => setLoading(false));
  }, [employeeId, navigate]);

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-xl font-bold text-gray-800">My Campaigns</h1>
          <button
            onClick={() => navigate("/review/new")}
            className="bg-blue-600 hover:bg-blue-700 text-white text-sm px-4 py-2 rounded-lg"
          >
            + New Campaign
          </button>
        </div>

        {loading ? (
          <p className="text-gray-400 text-sm">Loading…</p>
        ) : campaigns.length === 0 ? (
          <div className="bg-white rounded-xl border border-dashed border-gray-300 p-12 text-center">
            <p className="text-gray-500 text-sm">No campaigns yet.</p>
            <button
              onClick={() => navigate("/review/new")}
              className="mt-4 text-blue-600 text-sm underline"
            >
              Upload your first Word document
            </button>
          </div>
        ) : (
          <div className="grid gap-4">
            {campaigns.map((c) => (
              <div
                key={c.campaign_id}
                className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 flex items-center justify-between hover:shadow-md transition-shadow cursor-pointer"
                onClick={() => navigate(`/review/${c.campaign_id}`)}
              >
                <div>
                  <p className="font-medium text-gray-800">{c.campaign_id}</p>
                  <p className="text-xs text-gray-400 mt-1">{new Date(c.created_at).toLocaleDateString()}</p>
                </div>
                <span className={`text-xs px-2 py-1 rounded-full font-medium ${STAGE_COLORS[c.stage] ?? "bg-gray-100 text-gray-600"}`}>
                  {STAGE_LABELS[c.stage] ?? c.stage}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
