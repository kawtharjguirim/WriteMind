"use client";

import { FileText, History, Trash2, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { MetricRow } from "@/components/MetricRow";
import { ScoreGauge } from "@/components/ScoreGauge";
import { ApiError, api, DetectHistoryOut, DetectResponse } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

const PLACEHOLDER = "Paste a document or paragraph here to check how likely it is to be AI-generated.";

const SEVERITY_TOOLTIP: Record<"high" | "medium", string> = {
  high: "High confidence: long sentence + generic AI phrasing",
  medium: "Worth a look: unusually long sentence or a common AI cliché",
};

const STATUS_MESSAGES: Record<string, string> = {
  empty: "This file was recognized but no readable text was found in it (e.g. a scanned PDF with no text layer).",
  unsupported: "Unsupported file type. Try .txt, .md, .csv, .pdf, .pptx, or .docx.",
  failed: "Couldn't read this file — it may be corrupted or malformed.",
};

function timeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function renderFlaggedText(text: string, flags: DetectResponse["flags"]) {
  if (flags.length === 0) return <p className="font-display text-[16px] leading-[1.9]">{text}</p>;

  let remaining = text;
  const parts: { text: string; severity?: "high" | "medium" }[] = [];

  for (const flag of flags) {
    const index = remaining.indexOf(flag.text);
    if (index === -1) continue;
    if (index > 0) parts.push({ text: remaining.slice(0, index) });
    parts.push({ text: flag.text, severity: flag.severity });
    remaining = remaining.slice(index + flag.text.length);
  }
  if (remaining) parts.push({ text: remaining });

  let flagIndex = 0;

  return (
    <p className="font-display text-[16px] leading-[1.9]">
      {parts.map((part, i) => {
        if (!part.severity) return <span key={i}>{part.text}</span>;
        const delay = flagIndex * 120;
        flagIndex += 1;
        return (
          <span
            key={i}
            title={SEVERITY_TOOLTIP[part.severity]}
            className={`animate-flag-pop-in relative cursor-help rounded-[3px] px-0.5 transition-colors hover:brightness-95 ${
              part.severity === "high"
                ? "bg-flag-tint [border-bottom:2px_solid_#FF4438]"
                : "bg-diamond-tint [border-bottom:2px_solid_#00A87D]"
            }`}
            style={{ animationDelay: `${delay}ms` }}
          >
            {part.text}
          </span>
        );
      })}
    </p>
  );
}

export default function DetectorPage() {
  const { token } = useAuth();
  const [inputMode, setInputMode] = useState<"paste" | "upload">("paste");
  const [input, setInput] = useState("");
  const [result, setResult] = useState<DetectResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [uploadedName, setUploadedName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [showHistory, setShowHistory] = useState(false);
  const [history, setHistory] = useState<DetectHistoryOut[] | null>(null);

  const refreshHistory = () => {
    if (!token) return;
    api.listDetectHistory(token).then(setHistory);
  };

  useEffect(() => {
    if (showHistory) refreshHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showHistory]);

  const handleFileSelected = async (file: File | undefined) => {
    if (!file || !token) return;
    setError(null);
    setIsExtracting(true);
    try {
      const { text, status: extractStatus } = await api.extractTextFromFile(token, file);
      if (extractStatus !== "indexed") {
        setError(STATUS_MESSAGES[extractStatus] ?? "Couldn't extract text from this file.");
        return;
      }
      setInput(text);
      setUploadedName(file.name);
      setInputMode("paste");
    } catch {
      setError("Couldn't upload or read this file. Try again.");
    } finally {
      setIsExtracting(false);
    }
  };

  const handleDetect = async () => {
    if (!token || !input.trim()) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await api.detect(token, input);
      setResult(res);
      if (showHistory) refreshHistory();
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) {
        setError("This requires a Groq API key configured on the backend — there's no lower-quality local fallback for this feature by design.");
      } else if (err instanceof ApiError && err.status === 502) {
        setError(`Groq call failed: ${err.message}`);
      } else {
        setError("Couldn't analyze this text. Try again in a moment.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoadHistoryEntry = (entry: DetectHistoryOut) => {
    setInput(entry.text);
    setResult({
      human_score: entry.human_score,
      ai_probability: entry.ai_probability,
      flags: entry.flags,
      metrics: entry.metrics,
      powered_by: "groq",
    });
    setShowHistory(false);
  };

  const handleDeleteHistoryEntry = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!token) return;
    await api.deleteDetectHistory(token, id);
    refreshHistory();
  };

  return (
    <div>
      <header className="flex items-center justify-between border-b border-line px-7 py-3.5">
        <div>
          <h1 className="text-xl font-semibold">AI Detector</h1>
          <p className="font-mono text-[12.5px] text-ink-faint">Paste text to analyze</p>
        </div>
        <button
          onClick={() => setShowHistory((v) => !v)}
          className={`flex items-center gap-1.5 rounded-m border px-3.5 py-2 text-[13px] font-semibold transition-colors ${
            showHistory ? "border-diamond-deep bg-diamond-tint text-diamond-deep" : "border-line-strong text-ink-soft hover:bg-paper-sunken"
          }`}
        >
          <History size={14} /> History
        </button>
      </header>

      <div className="mx-auto max-w-[1220px] p-7">
        {showHistory && (
          <div className="animate-fade-in-up mb-5 rounded-l border border-line bg-paper shadow-sm">
            <div className="border-b border-line px-5 py-3.5">
              <h3 className="text-[15px] font-semibold">Past analyses</h3>
            </div>
            {history === null ? (
              <p className="px-5 py-4 text-[13px] text-ink-faint">Loading…</p>
            ) : history.length === 0 ? (
              <p className="px-5 py-4 text-[13px] text-ink-faint">Nothing yet — analyze some text to build a history.</p>
            ) : (
              <div className="max-h-[320px] overflow-y-auto">
                {history.map((entry) => (
                  <button
                    key={entry.id}
                    onClick={() => handleLoadHistoryEntry(entry)}
                    className="flex w-full items-center justify-between gap-3 border-b border-line px-5 py-3 text-left last:border-0 hover:bg-paper-sunken"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] text-ink-soft">{entry.text}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-ink-faint">
                        {entry.human_score}/100 human · {entry.flags.length} flagged · {timeAgo(entry.created_at)}
                      </p>
                    </div>
                    <button
                      onClick={(e) => handleDeleteHistoryEntry(entry.id, e)}
                      title="Delete this entry"
                      className="shrink-0 text-ink-faint hover:text-flag"
                    >
                      <Trash2 size={14} />
                    </button>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="relative mb-5 overflow-hidden rounded-l border border-line bg-paper p-6 shadow-sm">
          <div className="mb-3 flex items-center gap-1 rounded-m border border-line bg-paper-sunken p-0.5">
            <button
              onClick={() => setInputMode("paste")}
              className={`flex items-center gap-1.5 rounded-s px-3 py-1.5 text-[12.5px] font-semibold transition-colors ${
                inputMode === "paste" ? "bg-paper text-ink shadow-sm" : "text-ink-faint hover:text-ink-soft"
              }`}
            >
              Paste text
            </button>
            <button
              onClick={() => setInputMode("upload")}
              className={`flex items-center gap-1.5 rounded-s px-3 py-1.5 text-[12.5px] font-semibold transition-colors ${
                inputMode === "upload" ? "bg-paper text-ink shadow-sm" : "text-ink-faint hover:text-ink-soft"
              }`}
            >
              <Upload size={13} /> Upload a file
            </button>
          </div>

          {inputMode === "paste" ? (
            <>
              {uploadedName && (
                <p className="mb-2 flex items-center gap-1.5 font-mono text-[11.5px] text-ink-faint">
                  <FileText size={12} /> Extracted from {uploadedName}
                </p>
              )}
              <textarea
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  setUploadedName(null);
                }}
                placeholder={PLACEHOLDER}
                rows={5}
                disabled={isLoading}
                className="w-full resize-none rounded-m border border-line-strong bg-paper p-3 text-[14px] text-ink outline-none transition-colors focus:border-diamond-deep disabled:bg-paper-sunken"
              />
            </>
          ) : (
            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFileSelected(e.dataTransfer.files?.[0]);
              }}
              className="flex cursor-pointer flex-col items-center justify-center rounded-m border-[1.5px] border-dashed border-line-strong bg-paper-sunken py-10 text-center transition-colors hover:border-diamond-deep"
            >
              <Upload size={22} className="mb-2 text-diamond-deep" />
              <p className="text-[13.5px] font-semibold">
                {isExtracting ? "Extracting text…" : "Drop a file here or click to browse"}
              </p>
              <p className="mt-1 text-[12px] text-ink-faint">Supported: .txt, .md, .csv, .pdf, .pptx, .docx</p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md,.csv,.pdf,.pptx,.docx"
                className="hidden"
                onChange={(e) => handleFileSelected(e.target.files?.[0])}
              />
            </div>
          )}

          {isLoading && (
            <div className="pointer-events-none absolute inset-x-6 bottom-[68px] top-[120px] overflow-hidden rounded-m">
              <div className="animate-scan-sweep h-full w-1/3 bg-gradient-to-r from-transparent via-diamond/25 to-transparent" />
            </div>
          )}
          <div className="mt-3 flex items-center justify-between">
            {error && <p className="text-[13px] text-flag">{error}</p>}
            <button
              onClick={handleDetect}
              disabled={isLoading || !input.trim()}
              className="ml-auto rounded-m bg-ink px-5 py-2.5 text-sm font-semibold text-paper transition-transform disabled:opacity-50 active:scale-[0.97]"
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Analyzing…
                </span>
              ) : (
                "Analyze this text"
              )}
            </button>
          </div>
        </div>

        {result && (
          <div key={JSON.stringify(result)} className="animate-fade-in-up grid grid-cols-[2fr_1fr] gap-5">
            <div className="rounded-l border border-line bg-paper shadow-sm">
              <div className="flex items-center justify-between border-b border-line px-5 py-4">
                <h3 className="text-[15px] font-semibold">Analyzed text</h3>
                <span className="rounded-full bg-flag-tint px-2.5 py-1 font-mono text-[11px] text-flag">
                  {result.flags.length} suspicious passage{result.flags.length === 1 ? "" : "s"}
                </span>
              </div>
              <div className="p-6">{renderFlaggedText(input, result.flags)}</div>
              {result.flags.length > 0 && (
                <p className="border-t border-line px-6 py-3 font-mono text-[11px] text-ink-faint">
                  Hover a highlighted passage to see why it was flagged.
                </p>
              )}
            </div>

            <div className="flex flex-col gap-4">
              <div className="rounded-l border border-line bg-paper p-6 text-center shadow-sm">
                <ScoreGauge value={result.human_score} label="Human score" tone={result.human_score >= 60 ? "diamond" : "flag"} />
                <span className="mt-3.5 inline-block rounded-full bg-flag-tint px-3 py-1.5 font-mono text-[12px] text-flag">
                  AI probability: {result.ai_probability}%
                </span>
              </div>
              <div className="rounded-l border border-line bg-paper shadow-sm">
                <div className="border-b border-line px-5 py-4">
                  <h3 className="text-[15px] font-semibold">Explanatory report</h3>
                </div>
                <div className="px-5 py-1.5">
                  <MetricRow label="Burstiness (variation)" value={result.metrics.burstiness} />
                  <MetricRow label="Vocabulary richness" value={result.metrics.vocabulary_richness} />
                  <MetricRow label="Repetition control" value={result.metrics.repetition_score} />
                </div>
                <p className="px-5 pb-5 text-[12px] leading-relaxed text-ink-faint">
                  Highlighted passages show repetitive sentence structure, generic phrasing, or low
                  length variation — signals often found in generated text.
                </p>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
