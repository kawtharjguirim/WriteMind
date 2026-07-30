"use client";

import { Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { SourceRow } from "@/components/KnowledgeSourceRow";
import { api, Citation, KnowledgeSource } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface ChatMessage {
  role: "user" | "assistant";
  text: string;
  citations?: Citation[];
}

const TYPE_LABELS: Record<string, string> = {
  pdf: "PDF",
  pptx: "PowerPoint",
  docx: "Word",
  csv: "Excel / CSV",
  md: "Markdown",
  txt: "Text",
};

function TypeBreakdown({ sources }: { sources: KnowledgeSource[] }) {
  const counts = new Map<string, number>();
  for (const s of sources) {
    counts.set(s.file_type, (counts.get(s.file_type) ?? 0) + 1);
  }
  const rows = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  const max = Math.max(...rows.map(([, count]) => count), 1);

  return (
    <div className="mt-4 rounded-l border border-line bg-white shadow-sm">
      <div className="border-b border-line px-5 py-4">
        <h3 className="text-[15px] font-semibold">Breakdown by type</h3>
      </div>
      <div className="px-5 py-1.5">
        {rows.map(([type, count]) => (
          <div key={type} className="flex items-center justify-between border-b border-line py-2.5 last:border-0">
            <span className="text-[13px] text-ink-soft">{TYPE_LABELS[type] ?? type.toUpperCase()}</span>
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-[12.5px] font-semibold">{count}</span>
              <div className="h-[5px] w-[70px] overflow-hidden rounded-full bg-paper-sunken">
                <div
                  className="h-full bg-diamond-deep"
                  style={{ width: `${(count / max) * 100}%` }}
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function KnowledgeBasePage() {
  const { token } = useAuth();
  const [sources, setSources] = useState<KnowledgeSource[] | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState("");
  const [isAsking, setIsAsking] = useState(false);

  const refreshSources = () => {
    if (!token) return;
    api.listKnowledgeSources(token).then(setSources);
  };

  useEffect(refreshSources, [token]);

  const handleFiles = async (files: FileList | null) => {
    if (!token || !files || files.length === 0) return;
    setUploadError(null);
    setIsUploading(true);
    try {
      for (const file of Array.from(files)) {
        await api.uploadKnowledgeSource(token, file);
      }
      refreshSources();
    } catch {
      setUploadError("Couldn't upload this file. Supported formats: .txt, .md, .csv, .pdf, .pptx, .docx.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleRename = async (id: number, filename: string) => {
    if (!token) return;
    await api.updateKnowledgeSource(token, id, { filename });
    refreshSources();
  };

  const handleTogglePin = async (id: number, pinned: boolean) => {
    if (!token) return;
    await api.updateKnowledgeSource(token, id, { pinned });
    refreshSources();
  };

  const handleDelete = async (id: number) => {
    if (!token) return;
    await api.deleteKnowledgeSource(token, id);
    refreshSources();
  };

  const handleAsk = async () => {
    if (!token || !question.trim()) return;
    const q = question.trim();
    setMessages((prev) => [...prev, { role: "user", text: q }]);
    setQuestion("");
    setIsAsking(true);
    try {
      const res = await api.askKnowledgeBase(token, q);
      setMessages((prev) => [...prev, { role: "assistant", text: res.answer, citations: res.citations }]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: "Something went wrong answering that. Try again." },
      ]);
    } finally {
      setIsAsking(false);
    }
  };

  return (
    <div>
      <header className="border-b border-line px-7 py-3.5">
        <h1 className="text-xl font-semibold">Knowledge Base</h1>
        <p className="font-mono text-[12.5px] text-ink-faint">
          {sources ? `${sources.length} source${sources.length === 1 ? "" : "s"} indexed` : "Loading…"}
        </p>
        <input
          ref={fileInputRef}
          type="file"
          accept=".txt,.md,.csv,.pdf,.pptx,.docx"
          multiple
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
      </header>

      <div className="mx-auto grid max-w-[1220px] grid-cols-2 gap-5 p-7">
        <div>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFiles(e.dataTransfer.files);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`mb-4 cursor-pointer rounded-l border-[1.5px] border-dashed p-10 text-center transition-colors ${
              isDragging ? "border-diamond-deep bg-diamond-tint" : "border-line-strong bg-white"
            }`}
          >
            <Upload size={26} className="mx-auto mb-3 text-diamond-deep" />
            <h4 className="mb-1 text-[14.5px] font-semibold">
              {isUploading ? "Uploading…" : "Drop your files here"}
            </h4>
            <p className="text-[12.5px] text-ink-faint">Supported: .txt, .md, .csv, .pdf, .pptx, .docx (max 20MB)</p>
            {uploadError && <p className="mt-2 text-[12.5px] text-flag">{uploadError}</p>}
          </div>

          <div className="rounded-l border border-line bg-white shadow-sm">
            {sources?.length === 0 && (
              <p className="p-5 text-sm text-ink-faint">No sources yet — import a file to get started.</p>
            )}
            {sources?.map((s) => (
              <SourceRow
                key={s.id}
                source={s}
                onRename={handleRename}
                onTogglePin={handleTogglePin}
                onDelete={handleDelete}
              />
            ))}
          </div>

          {sources && sources.length > 0 && <TypeBreakdown sources={sources} />}
        </div>

        <div className="flex flex-col rounded-l border border-line bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h3 className="text-[15px] font-semibold">Ask your sources</h3>
            <span className="rounded-full bg-teal-tint px-2.5 py-1 font-mono text-[11px] text-teal-deep">
              RAG active
            </span>
          </div>
          <div className="scrollbar-thin flex-1 overflow-y-auto px-5 py-3" style={{ maxHeight: 480 }}>
            {messages.length === 0 && (
              <p className="py-6 text-center text-[13px] text-ink-faint">
                Ask something about the sources you've imported.
              </p>
            )}
            <div className="flex flex-col gap-3.5">
              {messages.map((m, i) => (
                <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[88%] rounded-m px-4 py-2.5 text-[13.5px] leading-relaxed ${
                      m.role === "user" ? "bg-ink text-white" : "bg-paper-sunken text-ink"
                    }`}
                  >
                    <p>{m.text}</p>
                    {m.citations && m.citations.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {m.citations.map((c, j) => (
                          <span
                            key={j}
                            className="rounded-full border border-line-strong bg-white px-2.5 py-1 font-mono text-[10.5px] text-ink-soft"
                          >
                            {c.filename}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="flex gap-2.5 border-t border-line px-5 py-3.5">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAsk()}
              placeholder="Ask your knowledge base…"
              className="flex-1 rounded-m border border-line-strong px-3 py-2 text-[13.5px] outline-none focus:border-diamond-deep"
            />
            <button
              onClick={handleAsk}
              disabled={isAsking || !question.trim()}
              className="rounded-m bg-diamond px-4 py-2 text-sm font-semibold text-[#04231A] disabled:opacity-50"
            >
              {isAsking ? "…" : "Send"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
