"use client";

import { Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { api, CommentOut } from "@/lib/api";

function timeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function CommentsTab({ token, documentId }: { token: string | null; documentId: number }) {
  const [comments, setComments] = useState<CommentOut[] | null>(null);
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);

  const refresh = () => {
    if (!token) return;
    api.listComments(token, documentId).then(setComments);
  };

  useEffect(refresh, [token, documentId]);

  const handleSend = async () => {
    if (!token || !draft.trim()) return;
    setIsSending(true);
    try {
      await api.createComment(token, documentId, draft.trim());
      setDraft("");
      refresh();
    } finally {
      setIsSending(false);
    }
  };

  const handleDelete = async (commentId: number) => {
    if (!token) return;
    await api.deleteComment(token, documentId, commentId);
    refresh();
  };

  return (
    <div className="flex h-full flex-col">
      <div className="scrollbar-thin flex-1 overflow-y-auto p-3.5">
        {comments?.length === 0 && (
          <p className="py-6 text-center text-[12.5px] text-ink-faint">
            No comments yet — leave a note for yourself or a teammate.
          </p>
        )}
        <div className="flex flex-col gap-2.5">
          {comments?.map((c) => (
            <div key={c.id} className="rounded-m border border-line bg-paper-sunken p-3">
              <div className="mb-1 flex items-center justify-between">
                <span className="text-[12px] font-semibold">{c.author_name}</span>
                <button onClick={() => handleDelete(c.id)} className="text-ink-faint hover:text-flag">
                  <Trash2 size={12} />
                </button>
              </div>
              <p className="text-[13px] leading-relaxed text-ink-soft">{c.content}</p>
              <span className="mt-1 block font-mono text-[10.5px] text-ink-faint">{timeAgo(c.created_at)}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="flex gap-2 border-t border-line p-3.5">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSend()}
          placeholder="Add a comment…"
          className="flex-1 rounded-m border border-line-strong px-3 py-2 text-[13px] outline-none focus:border-diamond-deep"
        />
        <button
          onClick={handleSend}
          disabled={isSending || !draft.trim()}
          className="rounded-m bg-ink px-3.5 py-2 text-[13px] font-semibold text-paper disabled:opacity-50"
        >
          Add
        </button>
      </div>
    </div>
  );
}
