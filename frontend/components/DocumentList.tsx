import { FileText } from "lucide-react";
import { ActivityOut, DocumentListItem } from "@/lib/api";

function timeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function statusBadge(doc: DocumentListItem) {
  if (doc.human_score > 0) {
    const tone = doc.human_score >= 80 ? "bg-teal-tint text-teal-deep" : "bg-flag-tint text-flag";
    const label = doc.human_score >= 80 ? "human" : "likely AI";
    return <span className={`rounded-full px-2.5 py-1 font-mono text-[11px] ${tone}`}>{doc.human_score} · {label}</span>;
  }
  return (
    <span className="rounded-full bg-diamond-tint px-2.5 py-1 font-mono text-[11px] capitalize text-diamond-deep">
      {doc.status}
    </span>
  );
}

export function DocumentRow({ doc }: { doc: DocumentListItem }) {
  return (
    <div className="flex items-center gap-3 rounded-m p-3 hover:bg-paper-sunken">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-m bg-paper-sunken">
        <FileText size={16} />
      </div>
      <div className="min-w-0 flex-1">
        <h4 className="truncate text-[13.5px] font-semibold">{doc.title}</h4>
        <span className="font-mono text-[11.5px] text-ink-faint">Edited {timeAgo(doc.updated_at)}</span>
      </div>
      {statusBadge(doc)}
    </div>
  );
}

export function ActivityItem({ activity }: { activity: ActivityOut }) {
  return (
    <div className="flex gap-3 p-2.5">
      <div className="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-teal to-diamond font-display text-[11px] font-semibold text-white">
        {activity.actor_name[0]?.toUpperCase()}
      </div>
      <p className="text-[13px] text-ink-soft">
        <b className="font-semibold text-ink">{activity.actor_name}</b> {activity.action}
        <br />
        <time className="font-mono text-[11px] text-ink-faint">{timeAgo(activity.created_at)}</time>
      </p>
    </div>
  );
}
