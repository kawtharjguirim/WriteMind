"use client";

import { Clock } from "lucide-react";
import { DocumentDetail } from "@/lib/api";

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function HistoryTab({ doc }: { doc: DocumentDetail | null }) {
  if (!doc) return null;

  return (
    <div className="p-3.5">
      <div className="rounded-m border border-line bg-paper-sunken p-3.5">
        <div className="mb-2 flex items-center gap-1.5 text-[12.5px] font-semibold text-ink-soft">
          <Clock size={13} />
          Last edited
        </div>
        <p className="text-[13px] text-ink">{formatDateTime(doc.updated_at)}</p>
      </div>

      <div className="mt-2.5 rounded-m border border-line bg-paper-sunken p-3.5">
        <div className="mb-2 flex items-center gap-1.5 text-[12.5px] font-semibold text-ink-soft">
          <Clock size={13} />
          Created
        </div>
        <p className="text-[13px] text-ink">{formatDateTime(doc.created_at)}</p>
      </div>

      <p className="mt-3.5 text-[12px] leading-relaxed text-ink-faint">
        Full version history (a list of every past edit you can restore) isn't built yet — this shows
        the real created/last-edited timestamps for this document.
      </p>
    </div>
  );
}
