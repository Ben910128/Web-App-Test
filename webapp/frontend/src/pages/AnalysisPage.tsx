import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { generatePseudocode, savePseudocode, searchTables, suggestTables, summarize } from "../api/llm";
import type { TableInfo } from "../types";

type ChatMessage = { role: "user" | "assistant"; content: string };
type Checkpoint = "idle" | "summarized" | "tables_suggested" | "pseudocode_generated";

export default function AnalysisPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pseudocode, setPseudocode] = useState("");
  const [checkpoint, setCheckpoint] = useState<Checkpoint>("idle");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Table selection state
  const [tableQuery, setTableQuery] = useState("");
  const [tableResults, setTableResults] = useState<TableInfo[]>([]);
  const [selectedTables, setSelectedTables] = useState<string[]>([]);
  const [searchingTables, setSearchingTables] = useState(false);

  const addMessage = (role: ChatMessage["role"], content: string) =>
    setMessages((m) => [...m, { role, content }]);

  const handleSummarize = async () => {
    if (!sessionId) return;
    setLoading(true); setError("");
    try {
      const res = await summarize(sessionId);
      addMessage("assistant", res.data.summary);
      setCheckpoint("summarized");
    } catch { setError("Failed to analyze logic."); }
    finally { setLoading(false); }
  };

  const handleSuggestTables = async () => {
    if (!sessionId) return;
    setLoading(true); setError("");
    try {
      const res = await suggestTables(sessionId);
      addMessage("assistant", res.data.suggestion);
      setCheckpoint("tables_suggested");
      // Pre-populate table search
      const all = await searchTables("");
      setTableResults(all.data);
    } catch { setError("Failed to suggest tables."); }
    finally { setLoading(false); }
  };

  const handleSearchTables = async (q: string) => {
    setTableQuery(q);
    setSearchingTables(true);
    try {
      const res = await searchTables(q);
      setTableResults(res.data);
    } catch { /* ignore search errors */ } finally { setSearchingTables(false); }
  };

  const toggleTable = (name: string) =>
    setSelectedTables((s) => s.includes(name) ? s.filter((t) => t !== name) : [...s, name]);

  const handleGeneratePseudocode = async () => {
    if (!sessionId || selectedTables.length === 0) return;
    setLoading(true); setError("");
    try {
      const res = await generatePseudocode(sessionId, selectedTables);
      setPseudocode(res.data.pseudocode);
      addMessage("assistant", "Pseudocode generated. Review and edit in the right panel.");
      setCheckpoint("pseudocode_generated");
    } catch { setError("Failed to generate pseudocode."); }
    finally { setLoading(false); }
  };

  const handleSave = async () => {
    if (!sessionId || !pseudocode) return;
    setLoading(true); setError("");
    try {
      await savePseudocode(sessionId, pseudocode);
      navigate(`/structure/${sessionId}`);
    } catch { setError("Failed to save pseudocode."); }
    finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between">
        <button onClick={() => navigate("/tasks")} className="text-sm text-gray-500 hover:text-gray-700">← Back</button>
        <h1 className="text-sm font-semibold text-gray-800">Logic Analysis & Pseudocode</h1>
        <button
          onClick={handleSave}
          disabled={checkpoint !== "pseudocode_generated" || loading}
          className="bg-green-600 hover:bg-green-700 disabled:bg-gray-300 text-white text-sm px-4 py-1.5 rounded-lg"
        >
          Save & Continue →
        </button>
      </div>

      {error && <div className="bg-red-50 text-red-700 text-sm px-6 py-2">{error}</div>}

      {/* Three panels */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left: Action buttons + table selection */}
        <div className="w-56 border-r border-gray-200 bg-white p-4 flex flex-col gap-3 overflow-y-auto">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Steps</p>

          <button
            onClick={handleSummarize}
            disabled={loading || checkpoint !== "idle"}
            className="w-full text-left text-sm bg-blue-50 hover:bg-blue-100 disabled:opacity-50 text-blue-700 px-3 py-2 rounded-lg"
          >
            1. Analyze Logic
          </button>

          <button
            onClick={handleSuggestTables}
            disabled={loading || checkpoint !== "summarized"}
            className="w-full text-left text-sm bg-blue-50 hover:bg-blue-100 disabled:opacity-50 text-blue-700 px-3 py-2 rounded-lg"
          >
            2. Suggest Tables
          </button>

          {checkpoint === "tables_suggested" && (
            <div>
              <input
                value={tableQuery}
                onChange={(e) => handleSearchTables(e.target.value)}
                placeholder="Search tables…"
                className="w-full text-xs border border-gray-300 rounded px-2 py-1 mb-2"
              />
              {searchingTables && <p className="text-xs text-gray-400 mb-1">Searching…</p>}
              <div className="space-y-1 max-h-48 overflow-y-auto">
                {tableResults.map((t) => (
                  <label key={t.table_name} className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedTables.includes(t.table_name)}
                      onChange={() => toggleTable(t.table_name)}
                    />
                    <span className="truncate" title={t.description}>{t.table_name}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <button
            onClick={handleGeneratePseudocode}
            disabled={loading || checkpoint !== "tables_suggested" || selectedTables.length === 0}
            className="w-full text-left text-sm bg-purple-50 hover:bg-purple-100 disabled:opacity-50 text-purple-700 px-3 py-2 rounded-lg"
          >
            3. Generate Pseudocode
            {selectedTables.length > 0 && <span className="ml-1 text-purple-500">({selectedTables.length})</span>}
          </button>
        </div>

        {/* Center: LLM chat */}
        <div className="flex-1 flex flex-col overflow-hidden border-r border-gray-200">
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.length === 0 ? (
              <p className="text-sm text-gray-400">Click "Analyze Logic" to start.</p>
            ) : (
              messages.map((m, i) => (
                <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-xs rounded-xl px-3 py-2 text-sm whitespace-pre-wrap ${
                    m.role === "user"
                      ? "bg-blue-600 text-white"
                      : "bg-gray-100 text-gray-800"
                  }`}>
                    {m.content}
                  </div>
                </div>
              ))
            )}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-gray-100 text-gray-500 text-sm px-3 py-2 rounded-xl animate-pulse">Thinking…</div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Pseudocode editor */}
        <div className="w-2/5 flex flex-col overflow-hidden">
          <div className="px-4 py-2 border-b border-gray-200 bg-white">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Pseudocode</p>
          </div>
          <textarea
            value={pseudocode}
            onChange={(e) => setPseudocode(e.target.value)}
            placeholder="Pseudocode will appear here after Step 3…"
            className="flex-1 resize-none p-4 text-sm font-mono bg-gray-50 focus:outline-none focus:bg-white"
          />
        </div>
      </div>
    </div>
  );
}
