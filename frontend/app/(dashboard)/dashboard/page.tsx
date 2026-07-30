"use client";

import { CheckCircle2, Clock, FileText, TrendingUp } from "lucide-react";
import { useEffect, useState } from "react";
import { ActivityItem, DocumentRow } from "@/components/DocumentList";
import { StatCard } from "@/components/StatCard";
import { api, DashboardSummary } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

export default function DashboardPage() {
  const { token, user } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    api
      .dashboardSummary(token)
      .then(setSummary)
      .catch(() => setError("Couldn't load your dashboard data."));
  }, [token]);

  return (
    <div>
      <header className="flex items-center justify-between border-b border-line px-7 py-3.5">
        <div>
          <h1 className="text-xl font-semibold">Dashboard</h1>
          <p className="font-mono text-[12.5px] text-ink-faint">Welcome, {user?.full_name ?? "…"}</p>
        </div>
      </header>

      <div className="mx-auto max-w-[1220px] p-7">
        {error && <p className="mb-4 text-sm text-flag">{error}</p>}

        <div className="mb-5 grid grid-cols-4 gap-4">
          <StatCard
            icon={FileText}
            iconTint="diamond"
            value={summary?.stats.documents_created ?? "—"}
            label="Documents created"
          />
          <StatCard
            icon={TrendingUp}
            iconTint="teal"
            value={summary?.stats.words_this_month.toLocaleString() ?? "—"}
            label="Words written this month"
          />
          <StatCard
            icon={Clock}
            iconTint="flag"
            value={summary ? `${summary.stats.time_saved_hours}h` : "—"}
            label="Time saved"
          />
          <StatCard
            icon={CheckCircle2}
            iconTint="diamond"
            value={summary ? `${summary.stats.avg_writing_score}/100` : "—"}
            label="Average writing score"
          />
        </div>

        <div className="grid grid-cols-[2fr_1fr] gap-5">
          <div className="rounded-l border border-line bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <h3 className="text-[15px] font-semibold">Recent documents</h3>
            </div>
            <div className="p-2">
              {summary?.recent_documents.length ? (
                summary.recent_documents.map((doc) => <DocumentRow key={doc.id} doc={doc} />)
              ) : (
                <p className="p-4 text-sm text-ink-faint">
                  No documents yet — your first draft will show up here.
                </p>
              )}
            </div>
          </div>

          <div className="rounded-l border border-line bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <h3 className="text-[15px] font-semibold">Recent activity</h3>
            </div>
            <div className="p-2">
              {summary?.recent_activity.length ? (
                summary.recent_activity.map((activity, i) => <ActivityItem key={i} activity={activity} />)
              ) : (
                <p className="p-4 text-sm text-ink-faint">No activity yet.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
