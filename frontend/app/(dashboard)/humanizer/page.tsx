"use client";

import {
  Check,
  Copy,
  Download,
  FileCode,
  FileText,
  FileType,
  History,
  RefreshCw,
  SendHorizonal,
  Trash2,
  Upload,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { MetricRow } from "@/components/MetricRow";
import { ReadabilityCompare } from "@/components/ReadabilityCompare";
import { ScoreGauge } from "@/components/ScoreGauge";
import { TextDiff } from "@/components/TextDiff";
import { ApiError, api, HumanizeHistoryOut, HumanizeResponse } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { exportAsMarkdown, exportAsPdf, exportAsTxt, textToHtml } from "@/lib/export";

const PLACEHOLDER =
  "Paste a paragraph here — the humanizer works best on text that sounds a little stiff or generic.";

type Intensity = "light" | "moderate" | "deep";
type Tone = "professional" | "casual" | "academic";

const INTENSITIES: { value: Intensity; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "moderate", label: "Moderate" },
  { value: "deep", label: "Deep" },
];

const TONES: { value: Tone | ""; label: string }[] = [
  { value: "", label: "No specific tone" },
  { value: "professional", label: "Professional" },
  { value: "casual", label: "Casual" },
  { value: "academic", label: "Academic" },
];

function DeltaBadge({ before, after }: { before: number; after: number }) {
  const delta = after - before;
  const [animated, setAnimated] = useState(0);
  const frameRef = useRef<number>();

  useEffect(() => {
    const start = performance.now();
    const duration = 800;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      setAnimated(Math.round(delta * (1 - Math.pow(1 - progress, 3))));
      if (progress < 1) frameRef.current = requestAnimationFrame(tick);
    };
    frameRef.current = requestAnimationFrame(tick);
    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [delta]);

  if (delta <= 0) return null;
  return (
    <span className="animate-fade-in-up inline-flex items-center gap-1 rounded-full bg-teal-tint px-3 py-1.5 font-mono text-[12px] font-semibold text-teal-deep">
      ▲ +{animated} points
    </span>
  );
}

/** Copier + exporter (txt/md/pdf) le texte humanise. Le texte est brut
 * (pas du HTML comme dans l'editeur), donc on l'enveloppe en <p> via
 * textToHtml avant de reutiliser exportAsMarkdown/exportAsPdf. */
function CopyExportMenu({ title, text }: { title: string; text: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleTxt = () => {
    exportAsTxt(title, text);
    setOpen(false);
  };

  const handleMarkdown = () => {
    exportAsMarkdown(title, textToHtml(text));
    setOpen(false);
  };

  const handlePdf = async () => {
    setIsExportingPdf(true);
    try {
      await exportAsPdf(title, textToHtml(text));
    } finally {
      setIsExportingPdf(false);
      setOpen(false);
    }
  };

  return (
    <div className="flex items-center gap-1.5">
      <button
        onClick={handleCopy}
        title="Copy humanized text"
        className="flex items-center gap-1.5 rounded-m border border-line-strong px-3 py-1.5 text-[12.5px] font-semibold text-ink-soft hover:bg-paper-sunken"
      >
        {copied ? <Check size={13} className="text-teal-deep" /> : <Copy size={13} />}
        {copied ? "Copied" : "Copy"}
      </button>

      <div ref={containerRef} className="relative">
        <button
          onClick={() => setOpen((v) => !v)}
          className="flex items-center gap-1.5 rounded-m border border-line-strong px-3 py-1.5 text-[12.5px] font-semibold text-ink-soft hover:bg-paper-sunken"
        >
          <Download size={13} /> Export
        </button>
        {open && (
          <div className="absolute right-0 top-[calc(100%+6px)] z-20 w-44 overflow-hidden rounded-m border border-line bg-white shadow-lg">
            <button
              onClick={handlePdf}
              disabled={isExportingPdf}
              className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13px] font-medium hover:bg-paper-sunken disabled:opacity-50"
            >
              <FileType size={15} className="text-flag" />
              {isExportingPdf ? "Generating…" : "PDF"}
            </button>
            <button
              onClick={handleMarkdown}
              className="flex w-full items-center gap-2.5 border-t border-line px-3.5 py-2.5 text-left text-[13px] font-medium hover:bg-paper-sunken"
            >
              <FileCode size={15} className="text-diamond-deep" />
              Markdown
            </button>
            <button
              onClick={handleTxt}
              className="flex w-full items-center gap-2.5 border-t border-line px-3.5 py-2.5 text-left text-[13px] font-medium hover:bg-paper-sunken"
            >
              <FileText size={15} className="text-teal-deep" />
              .txt
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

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

export default function HumanizerPage() {
  const { token } = useAuth();
  const router = useRouter();
  const [inputMode, setInputMode] = useState<"paste" | "upload">("paste");
  const [input, setInput] = useState("");
  const [intensity, setIntensity] = useState<Intensity>("moderate");
  const [tone, setTone] = useState<Tone | "">("");
  const [result, setResult] = useState<HumanizeResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [uploadedName, setUploadedName] = useState<string | null>(null);
  const [isSendingToEditor, setIsSendingToEditor] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [showHistory, setShowHistory] = useState(false);
  const [history, setHistory] = useState<HumanizeHistoryOut[] | null>(null);

  const refreshHistory = () => {
    if (!token) return;
    api.listHumanizeHistory(token).then(setHistory);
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

  const runHumanize = async (text: string) => {
    if (!token || !text.trim()) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await api.humanize(token, text, { intensity, tone: tone || null });
      setResult(res);
      if (showHistory) refreshHistory();
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) {
        setError("This requires a Groq API key configured on the backend — there's no lower-quality local fallback for this feature by design.");
      } else if (err instanceof ApiError && err.status === 502) {
        setError(`Groq call failed: ${err.message}`);
      } else {
        setError("Couldn't humanize this text. Try again in a moment.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleHumanize = () => runHumanize(input);
  const handleRegenerate = () => runHumanize(input);

  const handleSendToEditor = async () => {
    if (!token || !result) return;
    setIsSendingToEditor(true);
    try {
      const doc = await api.createDocument(token, uploadedName ?? "Humanized document");
      await api.updateDocument(token, doc.id, { content: textToHtml(result.humanized_text) });
      router.push(`/editor/${doc.id}`);
    } finally {
      setIsSendingToEditor(false);
    }
  };

  const handleLoadHistoryEntry = (entry: HumanizeHistoryOut) => {
    setInput(entry.original_text);
    setResult({
      original_text: entry.original_text,
      humanized_text: entry.humanized_text,
      score_before: entry.score_before,
      score_after: entry.score_after,
      metrics_before: entry.metrics_before,
      metrics_after: entry.metrics_after,
      readability_before: entry.readability_before,
      readability_after: entry.readability_after,
      summary: entry.summary,
      powered_by: "groq",
    });
    setShowHistory(false);
  };

  const handleDeleteHistoryEntry = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!token) return;
    await api.deleteHumanizeHistory(token, id);
    refreshHistory();
  };

  return (
    <div>
      <header className="flex items-center justify-between border-b border-line px-7 py-3.5">
        <div>
          <h1 className="text-xl font-semibold">AI Humanizer</h1>
          <p className="font-mono text-[12.5px] text-ink-faint">Natural rewriting, meaning preserved</p>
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
          <div className="animate-fade-in-up mb-5 rounded-l border border-line bg-white shadow-sm">
            <div className="border-b border-line px-5 py-3.5">
              <h3 className="text-[15px] font-semibold">Past humanizations</h3>
            </div>
            {history === null ? (
              <p className="px-5 py-4 text-[13px] text-ink-faint">Loading…</p>
            ) : history.length === 0 ? (
              <p className="px-5 py-4 text-[13px] text-ink-faint">Nothing yet — humanize some text to build a history.</p>
            ) : (
              <div className="max-h-[320px] overflow-y-auto">
                {history.map((entry) => (
                  <button
                    key={entry.id}
                    onClick={() => handleLoadHistoryEntry(entry)}
                    className="flex w-full items-center justify-between gap-3 border-b border-line px-5 py-3 text-left last:border-0 hover:bg-paper-sunken"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] text-ink-soft">{entry.original_text}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-ink-faint">
                        {entry.score_before} → {entry.score_after} · {entry.intensity}
                        {entry.tone ? ` · ${entry.tone}` : ""} · {timeAgo(entry.created_at)}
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

        <div className="relative mb-5 overflow-hidden rounded-l border border-line bg-white p-6 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 rounded-m border border-line bg-paper-sunken p-0.5">
              <button
                onClick={() => setInputMode("paste")}
                className={`flex items-center gap-1.5 rounded-s px-3 py-1.5 text-[12.5px] font-semibold transition-colors ${
                  inputMode === "paste" ? "bg-white text-ink shadow-sm" : "text-ink-faint hover:text-ink-soft"
                }`}
              >
                Paste text
              </button>
              <button
                onClick={() => setInputMode("upload")}
                className={`flex items-center gap-1.5 rounded-s px-3 py-1.5 text-[12.5px] font-semibold transition-colors ${
                  inputMode === "upload" ? "bg-white text-ink shadow-sm" : "text-ink-faint hover:text-ink-soft"
                }`}
              >
                <Upload size={13} /> Upload a file
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1 rounded-m border border-line bg-paper-sunken p-0.5">
                {INTENSITIES.map((i) => (
                  <button
                    key={i.value}
                    onClick={() => setIntensity(i.value)}
                    title={
                      i.value === "light"
                        ? "Minimal changes, light polish only"
                        : i.value === "deep"
                          ? "Thorough rewrite, may restructure sentences significantly"
                          : "Balanced rewrite (default)"
                    }
                    className={`rounded-s px-2.5 py-1.5 text-[12px] font-semibold transition-colors ${
                      intensity === i.value ? "bg-white text-ink shadow-sm" : "text-ink-faint hover:text-ink-soft"
                    }`}
                  >
                    {i.label}
                  </button>
                ))}
              </div>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value as Tone | "")}
                className="rounded-m border border-line-strong bg-white px-2.5 py-[7px] text-[12px] font-semibold text-ink-soft outline-none focus:border-diamond-deep"
              >
                {TONES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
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
                className="w-full resize-none rounded-m border border-line-strong p-3 text-[14px] outline-none transition-colors focus:border-diamond-deep disabled:bg-paper-sunken"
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
              <div className="animate-scan-sweep h-full w-1/3 bg-gradient-to-r from-transparent via-teal/25 to-transparent" />
            </div>
          )}
          <div className="mt-3 flex items-center justify-between">
            {error && <p className="text-[13px] text-flag">{error}</p>}
            <button
              onClick={handleHumanize}
              disabled={isLoading || !input.trim()}
              className="ml-auto rounded-m bg-diamond px-5 py-2.5 text-sm font-semibold text-[#04231A] transition-transform disabled:opacity-50 active:scale-[0.97]"
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#04231A]/30 border-t-[#04231A]" />
                  Humanizing…
                </span>
              ) : (
                "Humanize this text"
              )}
            </button>
          </div>
        </div>

        {result && (
          <div key={JSON.stringify(result)} className="animate-fade-in-up">
            <div className="mb-5 grid grid-cols-[2fr_1fr] gap-5">
              <div className="rounded-l border border-line bg-white p-6 shadow-sm">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
                  <h3 className="text-[15px] font-semibold">Before / after</h3>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <DeltaBadge before={result.score_before} after={result.score_after} />
                    <button
                      onClick={handleRegenerate}
                      disabled={isLoading}
                      title="Run this text through the humanizer again"
                      className="flex items-center gap-1.5 rounded-m border border-line-strong px-3 py-1.5 text-[12.5px] font-semibold text-ink-soft hover:bg-paper-sunken disabled:opacity-50"
                    >
                      <RefreshCw size={13} /> Regenerate
                    </button>
                    <button
                      onClick={handleSendToEditor}
                      disabled={isSendingToEditor}
                      title="Create a new document with this humanized text"
                      className="flex items-center gap-1.5 rounded-m bg-ink px-3 py-1.5 text-[12.5px] font-semibold text-white disabled:opacity-50"
                    >
                      <SendHorizonal size={13} /> {isSendingToEditor ? "Sending…" : "Send to Editor"}
                    </button>
                    <CopyExportMenu title={uploadedName ?? "Humanized text"} text={result.humanized_text} />
                  </div>
                </div>
                <p className="mb-4 rounded-m border-l-[3px] border-diamond-deep bg-diamond-tint px-3.5 py-2.5 text-[13px] italic leading-snug text-ink-soft">
                  “{result.summary}”
                </p>
                <TextDiff original={result.original_text} humanized={result.humanized_text} />
              </div>

              <div className="flex flex-col items-center justify-center rounded-l border border-line bg-white p-6 shadow-sm">
                <ScoreGauge value={result.score_after} label="Human score" />
                <p className="mt-3.5 max-w-[26ch] text-center text-[12.5px] text-ink-faint">
                  Higher confidence this text will read as written by a human.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-[1fr_1fr] gap-5">
              <div className="rounded-l border border-line bg-white shadow-sm">
                <div className="border-b border-line px-5 py-4">
                  <h3 className="text-[15px] font-semibold">Readability</h3>
                </div>
                <ReadabilityCompare before={result.readability_before} after={result.readability_after} />
              </div>

              <div className="rounded-l border border-line bg-white shadow-sm">
                <div className="border-b border-line px-5 py-4">
                  <h3 className="text-[15px] font-semibold">Metric breakdown (after)</h3>
                </div>
                <div className="px-5 py-1.5">
                  <MetricRow label="Vocabulary diversity" value={result.metrics_after.vocabulary_richness} />
                  <MetricRow label="Rhythm variation (burstiness)" value={result.metrics_after.burstiness} />
                  <MetricRow label="Repetition control" value={result.metrics_after.repetition_score} />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
