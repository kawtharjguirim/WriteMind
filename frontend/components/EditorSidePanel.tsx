"use client";

import type { Editor } from "@tiptap/react";
import { Sparkles } from "lucide-react";
import { useState } from "react";
import { AiAssistPanel } from "@/components/AiAssistPanel";
import { CommentsTab } from "@/components/CommentsTab";
import { HistoryTab } from "@/components/HistoryTab";
import { DocumentDetail } from "@/lib/api";

type TabId = "assistant" | "comments" | "history";

const TABS: { id: TabId; label: string }[] = [
  { id: "assistant", label: "Assistant" },
  { id: "comments", label: "Comments" },
  { id: "history", label: "History" },
];

interface EditorSidePanelProps {
  editor: Editor | null;
  token: string | null;
  selectedText: string;
  documentId: number;
  doc: DocumentDetail | null;
}

export function EditorSidePanel({ editor, token, selectedText, documentId, doc }: EditorSidePanelProps) {
  const [tab, setTab] = useState<TabId>("assistant");

  return (
    <div className="flex h-full flex-col bg-white">
      <div className="flex items-center gap-1.5 border-b border-line px-4 pb-0 pt-3.5">
        <Sparkles size={14} className="mb-2.5 mr-0.5 text-diamond-deep" />
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`border-b-2 px-2.5 pb-2.5 text-[13px] font-semibold transition-colors ${
              tab === t.id
                ? "border-diamond-deep text-ink"
                : "border-transparent text-ink-faint hover:text-ink-soft"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-hidden">
        {tab === "assistant" && <AiAssistPanel editor={editor} token={token} selectedText={selectedText} />}
        {tab === "comments" && <CommentsTab token={token} documentId={documentId} />}
        {tab === "history" && <HistoryTab doc={doc} />}
      </div>
    </div>
  );
}
