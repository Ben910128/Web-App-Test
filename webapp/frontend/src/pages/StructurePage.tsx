import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { generateSkeleton } from "../api/notebook";

interface NbFile {
  name: string;
  fixed: boolean;
}

const FIXED_FILES: NbFile[] = [
  { name: "00_init.ipynb", fixed: true },
  { name: "99_master.ipynb", fixed: true },
];

const LAYER_OPTIONS = [
  { prefix: "11_stg_", label: "Extraction (stg_)" },
  { prefix: "21_int_", label: "Processing (int_)" },
  { prefix: "31_mart_", label: "Output (mart_)" },
  { prefix: "41_", label: "Analysis" },
];

export default function StructurePage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();

  const [files, setFiles] = useState<NbFile[]>([
    { name: "11_stg_main.ipynb", fixed: false },
  ]);
  const [newName, setNewName] = useState("");
  const [selectedLayer, setSelectedLayer] = useState(LAYER_OPTIONS[0].prefix);
  const [campaignDir, setCampaignDir] = useState("");
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [launchUrl, setLaunchUrl] = useState("");

  const addFile = () => {
    const stem = newName.trim().replace(/\.ipynb$/, "");
    if (!stem) return;
    const filename = `${selectedLayer}${stem}.ipynb`;
    if (files.some((f) => f.name === filename)) return;
    setFiles((fs) => [...fs, { name: filename, fixed: false }]);
    setNewName("");
  };

  const removeFile = (name: string) =>
    setFiles((fs) => fs.filter((f) => f.name !== name));

  const handleGenerate = async () => {
    if (!sessionId || !campaignDir) {
      setError("Session ID and Campaign Directory are required.");
      return;
    }
    setGenerating(true); setError("");
    try {
      const fileList = files.filter((f) => !f.fixed).map((f) => f.name);
      const res = await generateSkeleton(sessionId, fileList, campaignDir);
      setLaunchUrl(res.data.launch_url);
    } catch { setError("Failed to generate notebooks."); }
    finally { setGenerating(false); }
  };

  if (launchUrl) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-white rounded-2xl shadow-md p-10 max-w-md w-full text-center">
          <h2 className="text-xl font-bold text-gray-800 mb-2">Notebooks Generated!</h2>
          <p className="text-sm text-gray-500 mb-6">
            {files.filter((f) => !f.fixed).length + 2} notebooks created in <code className="text-xs bg-gray-100 px-1 rounded">{campaignDir}/Prg/</code>
          </p>
          <a
            href={launchUrl}
            className="inline-block bg-blue-600 hover:bg-blue-700 text-white rounded-lg px-6 py-2 text-sm font-medium mb-4"
          >
            Open in VS Code
          </a>
          <br />
          <button onClick={() => navigate("/tasks")} className="text-sm text-gray-500 underline mt-2">
            Back to campaigns
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <div className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between">
        <button onClick={() => navigate(-1)} className="text-sm text-gray-500 hover:text-gray-700">← Back</button>
        <h1 className="text-sm font-semibold text-gray-800">Notebook Structure</h1>
        <button
          onClick={handleGenerate}
          disabled={generating || !campaignDir}
          className="bg-green-600 hover:bg-green-700 disabled:bg-gray-300 text-white text-sm px-4 py-1.5 rounded-lg"
        >
          {generating ? "Generating…" : "Generate Skeletons"}
        </button>
      </div>

      {error && <div className="bg-red-50 text-red-700 text-sm px-6 py-2">{error}</div>}

      <div className="flex flex-1 overflow-hidden">
        {/* Left: instructions */}
        <div className="w-1/2 border-r border-gray-200 p-6 overflow-y-auto">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Naming Convention</p>
          <div className="space-y-2 text-sm text-gray-600">
            <p><code className="bg-gray-100 px-1 rounded text-xs">00_init.ipynb</code> — Fixed: initialization</p>
            <p><code className="bg-gray-100 px-1 rounded text-xs">11–19 stg_*</code> — Extraction layer</p>
            <p><code className="bg-gray-100 px-1 rounded text-xs">21–29 int_*</code> — Processing layer</p>
            <p><code className="bg-gray-100 px-1 rounded text-xs">31–39 mart_*</code> — Output layer</p>
            <p><code className="bg-gray-100 px-1 rounded text-xs">41–49</code> — Analysis layer</p>
            <p><code className="bg-gray-100 px-1 rounded text-xs">99_master.ipynb</code> — Fixed: orchestrator</p>
          </div>
          <div className="mt-6">
            <label className="block text-xs font-medium text-gray-700 mb-1">Campaign Directory Path</label>
            <input
              value={campaignDir}
              onChange={(e) => setCampaignDir(e.target.value)}
              placeholder="/Users/you/workspace/CAMP_202601_001"
              className="w-full text-sm border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Right: file list editor */}
        <div className="w-1/2 p-6 overflow-y-auto">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Notebook Files</p>

          <div className="space-y-2 mb-4">
            {[...FIXED_FILES, ...files.filter((f) => !f.fixed)].map((f) => (
              <div key={f.name} className="flex items-center justify-between bg-white border border-gray-200 rounded-lg px-3 py-2">
                <span className="text-sm font-mono text-gray-700">{f.name}</span>
                {f.fixed ? (
                  <span className="text-xs text-gray-400">fixed</span>
                ) : (
                  <button
                    onClick={() => removeFile(f.name)}
                    className="text-xs text-red-400 hover:text-red-600"
                  >
                    remove
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* Add new file */}
          <div className="flex gap-2">
            <select
              value={selectedLayer}
              onChange={(e) => setSelectedLayer(e.target.value)}
              className="text-sm border border-gray-300 rounded-lg px-2 py-1.5"
            >
              {LAYER_OPTIONS.map((l) => (
                <option key={l.prefix} value={l.prefix}>{l.label}</option>
              ))}
            </select>
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addFile()}
              placeholder="filename (no prefix)"
              className="flex-1 text-sm border border-gray-300 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-400"
            />
            <button
              onClick={addFile}
              className="bg-blue-600 hover:bg-blue-700 text-white text-sm px-3 py-1.5 rounded-lg"
            >
              Add
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
