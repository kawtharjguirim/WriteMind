"use client";

import { Check, FileText, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { DocumentListItem } from "@/lib/api";

function timeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

interface DocumentRowProps {
  doc: DocumentListItem;
  onRename: (id: number, title: string) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
}

export function DocumentRow({ doc, onRename, onDelete }: DocumentRowProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(doc.title);

  const saveRename = async () => {
    const trimmed = draftTitle.trim();
    setIsEditing(false);
    if (trimmed && trimmed !== doc.title) {
      await onRename(doc.id, trimmed);
    } else {
      setDraftTitle(doc.title);
    }
  };

  const handleDeleteClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (window.confirm(`Delete "${doc.title}"? This can't be undone.`)) {
      await onDelete(doc.id);
    }
  };

  return (
    <div className="flex items-center gap-3 border-b border-line p-4 last:border-0 hover:bg-paper-sunken">
      <Link
        href={isEditing ? "#" : `/editor/${doc.id}`}
        onClick={(e) => isEditing && e.preventDefault()}
        className="flex min-w-0 flex-1 items-center gap-3"
      >
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-m bg-paper-sunken">
          <FileText size={16} />
        </div>
        <div className="min-w-0 flex-1">
          {isEditing ? (
            <div
              className="flex items-center gap-1.5"
              onClick={(e) => e.preventDefault()}
            >
              <input
                autoFocus
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") saveRename();
                  if (e.key === "Escape") {
                    setDraftTitle(doc.title);
                    setIsEditing(false);
                  }
                }}
                className="w-full rounded-s border border-diamond-deep px-1.5 py-0.5 text-[14px] font-semibold outline-none"
              />
              <button
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  saveRename();
                }}
                className="shrink-0 text-teal-deep"
              >
                <Check size={15} />
              </button>
            </div>
          ) : (
            <h4 className="truncate text-[14px] font-semibold">{doc.title}</h4>
          )}
          <span className="font-mono text-[11.5px] text-ink-faint">
            Edited {timeAgo(doc.updated_at)} · {doc.word_count} words
          </span>
        </div>
      </Link>

      <span className="rounded-full bg-diamond-tint px-2.5 py-1 font-mono text-[11px] capitalize text-diamond-deep">
        {doc.status}
      </span>

      {!isEditing && (
        <button
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsEditing(true);
          }}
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