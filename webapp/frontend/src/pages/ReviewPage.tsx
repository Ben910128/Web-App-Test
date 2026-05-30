import DOMPurify from "dompurify";
import mammoth from "mammoth";
import { useCallback, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { confirmParsed, updateField, uploadDocument } from "../api/documents";
import { useAuthStore } from "../store/authStore";
import type { ParsedField, UploadResponse } from "../types";

export default function ReviewPage() {
  const { campaignId } = useParams<{ campaignId: string }>();
  const isNew = campaignId === "new";
  const navigate = useNavigate();
  const employeeId = useAuthStore((s) => s.employeeId);

  const [docHtml, setDocHtml] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [fields, setFields] = useState<Record<string, ParsedField>>({});
  const [sections, setSections] = useState<Record<string, string>>({});
  const [parseErrors, setParseErrors] = useState<{ field: string; reason: string }[]>([]);
  const [uploading, setUploading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const debounceTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      // Generate Word HTML preview via mammoth, then sanitize before render
      const arrayBuffer = await file.arrayBuffer();
      const { value: rawHtml } = await mammoth.convertToHtml({ arrayBuffer });
      setDocHtml(DOMPurify.sanitize(rawHtml));

      // Upload to backend
      const res = await uploadDocument(file, employeeId);
      const data: UploadResponse = res.data;
      setSessionId(data.session_id);
      setFields(data.fields);
      setSections(data.sections);
      setParseErrors(data.parse_errors);
    } catch {
      setError("Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  const handleFieldChange = useCallback(
    (fieldName: string, value: string) => {
      setFields((prev) => ({
        ...prev,
        [fieldName]: { ...prev[fieldName], confirmed_value: value, is_corrected: true },
      }));
      clearTimeout(debounceTimers.current[fieldName]);
      debounceTimers.current[fieldName] = setTimeout(() => {
        if (sessionId) updateField(sessionId, fieldName, value).catch(() => {});
      }, 1000);
    },
    [sessionId]
  );

  const handleConfirm = async () => {
    if (!sessionId) return;
    setConfirming(true);
    try {
      await confirmParsed(sessionId);
      navigate(`/analysis/${sessionId}`);
    } catch {
      setError("Confirm failed. Please try again.");
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between">
        <button onClick={() => navigate("/tasks")} className="text-sm text-gray-500 hover:text-gray-700">
          ← Back
        </button>
        <h1 className="text-sm font-semibold text-gray-800">
          {isNew ? "New Campaign — Word Review" : `Campaign ${campaignId} — Review`}
        </h1>
        <button
          onClick={handleConfirm}
          disabled={!sessionId || confirming}
          className="bg-green-600 hover:bg-green-700 disabled:bg-gray-300 text-white text-sm px-4 py-1.5 rounded-lg"
        >
          {confirming ? "Confirming…" : "Confirm & Save"}
        </button>
      </div>

      {error && (
        <div className="bg-red-50 text-red-700 text-sm px-6 py-2 border-b border-red-100">{error}</div>
      )}

      {/* Two-panel layout */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left: Word preview */}
        <div className="w-1/2 border-r border-gray-200 overflow-y-auto p-6">
          {!docHtml && !uploading && (
            <label className="flex flex-col items-center justify-center h-64 border-2 border-dashed border-gray-300 rounded-xl cursor-pointer hover:border-blue-400 transition-colors">
              <span className="text-gray-400 text-sm mb-2">Drop or click to upload .docx</span>
              <input type="file" accept=".docx" className="hidden" onChange={handleFileSelect} />
            </label>
          )}
          {uploading && <p className="text-gray-400 text-sm">Uploading and parsing…</p>}
          {docHtml && (
            <div
              className="prose prose-sm max-w-none"
              dangerouslySetInnerHTML={{ __html: docHtml }}
            />
          )}
        </div>

        {/* Right: Parsed fields editor */}
        <div className="w-1/2 overflow-y-auto p-6">
          {!sessionId ? (
            <p className="text-gray-400 text-sm">Upload a document to see parsed fields.</p>
          ) : (
            <>
              {parseErrors.length > 0 && (
                <div className="mb-4 bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                  <p className="text-xs font-medium text-yellow-800 mb-1">Parse warnings:</p>
                  {parseErrors.map((e) => (
                    <p key={e.field} className="text-xs text-yellow-700">• {e.field}: {e.reason}</p>
                  ))}
                </div>
              )}

              {Object.keys(sections).length > 0 && (
                <div className="mb-4">
                  <p className="text-xs text-gray-400 font-medium uppercase tracking-wide mb-2">Detected Sections</p>
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(sections).map(([key, val]) => (
                      <span key={key} className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded-full">
                        {key}: {val}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {Object.keys(fields).length === 0 ? (
                <p className="text-sm text-gray-400">No structured fields extracted. You can add fields manually below.</p>
              ) : (
                <div className="space-y-3">
                  {Object.entries(fields).map(([name, field]) => (
                    <div key={name} className="bg-white border border-gray-200 rounded-lg p-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-medium text-gray-700">{name}</span>
                        <span className={`text-xs px-1.5 py-0.5 rounded ${field.is_corrected ? "bg-yellow-100 text-yellow-700" : "bg-gray-100 text-gray-500"}`}>
                          {field.field_type}
                        </span>
                      </div>
                      <input
                        value={String(field.confirmed_value ?? "")}
                        onChange={(e) => handleFieldChange(name, e.target.value)}
                        className="w-full text-sm border-0 bg-gray-50 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-blue-400"
                      />
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
