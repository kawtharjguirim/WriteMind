"use client";

import { Check, FileText, Pencil, Pin, Trash2 } from "lucide-react";
import { useState } from "react";
import { KnowledgeSource } from "@/lib/api";

const TYPE_BADGES: Record<string, { bg: string; text: string; label: string }> = {
  pdf: { bg: "bg-flag-tint", text: "text-flag", label: "PDF" },
  docx: { bg: "bg-teal-tint", text: "text-teal-deep", label: "DOCX" },
  pptx: { bg: "bg-diamond-tint", text: "text-diamond-deep", label: "PPTX" },
  csv: { bg: "bg-teal-tint", text: "text-teal-deep", label: "CSV" },
  md: { bg: "bg-paper-sunken", text: "text-ink-soft", label: "MD" },
  txt: { bg: "bg-paper-sunken", text: "text-ink-faint", label: "TXT" },
};

function typeBadge(fileType: string) {
  return TYPE_BADGES[fileType] ?? { bg: "bg-paper-sunken", text: "text-ink-faint", label: fileType.toUpperCase() };
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function statusLabel(s: KnowledgeSource): string {
  switch (s.status) {
    case "indexed":
      return `Indexed · ${s.chunk_count} chunks`;
    case "unsupported":
      return "Format not supported yet";
    case "empty":
      return "No extractable text found";
    default:
      return "Failed to index";
  }
}

interface SourceRowProps {
  source: KnowledgeSource;
  onRename: (id: number, filename: string) => Promise<void>;
  onTogglePin: (id: number, pinned: boolean) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
}

export function SourceRow({ source, onRename, onTogglePin, onDelete }: SourceRowProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftName, setDraftName] = useState(source.filename);
  const badge = typeBadge(source.file_type);

  const saveRename = async () => {
    const trimmed = draftName.trim();
    setIsEditing(false);
    if (trimmed && trimmed !== source.filename) {
      await onRename(source.id, trimmed);
    } else {
      setDraftName(source.filename);
    }
  };

  const handleDeleteClick = async () => {
    await onDelete(source.id);
  };

  return (
    <div className="flex items-center gap-3 border-b border-line p-3 last:border-0">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-m bg-paper-sunken">
        <FileText size={16} />
      </div>

      <div className="min-w-0 flex-1">
        {isEditing ? (
          <div className="flex items-center gap-1.5">
            <input
              autoFocus
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") saveRename();
                if (e.key === "Escape") {
                  setDraftName(source.filename);
                  setIsEditing(false);
                }
              }}
              className="w-full rounded-s border border-diamond-deep px-1.5 py-0.5 text-[13px] outline-none"
            />
            <button onClick={saveRename} className="shrink-0 text-teal-deep">
              <Check size={15} />
            </button>
          </div>
        ) : (
          <h4
            onClick={() => setIsEditing(true)}
            title="Click to rename"
            className="cursor-text truncate text-[13px] font-semibold hover:underline"
          >
            {source.filename}
          </h4>
        )}
        <span className="font-mono text-[11px] text-ink-faint">{statusLabel(source)}</span>
      </div>

      <span className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${badge.bg} ${badge.text}`}>
        {badge.label}
      </span>

      <span className="font-mono text-[11px] text-ink-faint">{formatSize(source.size_bytes)}</span>

      <button
        onClick={() => onTogglePin(source.id, !source.pinned)}
        title={source.pinned ? "Unpin" : "Pin this source"}
        className={source.pinned ? "text-diamond-deep" : "text-ink-faint hover:text-diamond-deep"}
      >
        <Pin size={15} fill={source.pinned ? "currentColor" : "none"} />
      </button>

      {!isEditing && (
        <button
          onClick={() => setIsEditing(true)}
          title="Rename"
          className="text-ink-faint hover:text-diamond-deep"
        >
          <Pencil size={15} />
        </button>
      )}

      <button onClick={handleDeleteClick} title="Delete" className="text-ink-faint hover:text-flag">
        <Trash2 size={15} />
      </button>
    </div>
  );
}
