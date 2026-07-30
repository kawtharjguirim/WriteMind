"use client";

import { BarChart3, BookOpen, CheckCircle2, FileText } from "lucide-react";
import { useEffect, useState } from "react";
import { StatCard } from "@/components/StatCard";
import { AnalyticsSummary, api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

export default function AnalyticsPage() {
  const { token } = useAuth();
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);

  useEffect(() => {
    if (!token) return;
    api.analyticsSummary(token).then(setSummary);
  }, [token]);

  return (
    <div>
      <header className="border-b border-line px-7 py-3.5">
        <h1 className="text-xl font-semibold">Analytics</h1>
        <p className="font-mono text-[12.5px] text-ink-faint">Real numbers from your account</p>
      </header>

      <div className="mx-auto max-w-[1220px] p-7">
        <div className="mb-5 grid grid-cols-4 gap-4">
          <StatCard
            icon={FileText}
            iconTint="diamond"
            value={summary?.documents.total ?? "—"}
            label="Total documents"
          />
          <StatCard
            icon={BarChart3}
            iconTint="teal"
            value={summary?.documents.total_words.toLocaleString() ?? "—"}
            label="Words across all documents"
          />
          <StatCard
            icon={CheckCircle2}
            iconTint="diamond"
            value={summary ? `${summary.documents.avg_human_score}/100` : "—"}
            label="Average human score"
          />
          <StatCard
            icon={BookOpen}
            iconTint="teal"
            value={summary?.knowledge_base.total_sources ?? "—"}
            label="Knowledge base sources"
          />
        </div>

        <div className="grid grid-cols-2 gap-5">
          <div className="rounded-l border border-line bg-white shadow-sm">
            <div className="border-b border-line px-5 py-4">
              <h3 className="text-[15px] font-semibold">Documents</h3>
            </div>
            <div className="px-5 py-1.5">
              <div className="flex items-center justify-between border-b border-line py-2.5">
                <span className="text-[13px] text-ink-soft">Draft</span>
                <span className="font-mono text-[13px] font-semibold">{summary?.documents.draft ?? "—"}</span>
              </div>
              <div className="flex items-center justify-between border-b border-line py-2.5">
                <span className="text-[13px] text-ink-soft">Published</span>
                <span className="font-mono text-[13px] font-semibold">
                  {summary?.documents.published ?? "—"}
                </span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="text-[13px] text-ink-soft">Average human score</span>
                <span className="font-mono text-[13px] font-semibold">
                  {summary ? `${summary.documents.avg_human_score}/100` : "—"}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-l border border-line bg-white shadow-sm">
            <div className="border-b border-line px-5 py-4">
              <h3 className="text-[15px] font-semibold">Knowledge base</h3>
            </div>
            <div className="px-5 py-1.5">
              <div className="flex items-center justify-between border-b border-line py-2.5">
                <span className="text-[13px] text-ink-soft">Indexed sources</span>
                <span className="font-mono text-[13px] font-semibold">
                  {summary?.knowledge_base.indexed_sources ?? "—"}
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-line py-2.5">
                <span className="text-[13px] text-ink-soft">Unsupported / failed</span>
                <span className="font-mono text-[13px] font-semibold">
                  {summary?.knowledge_base.unsupported_or_failed_sources ?? "—"}
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-line py-2.5">
                <span className="text-[13px] text-ink-soft">Pinned sources</span>
                <span className="font-mono text-[13px] font-semibold">
                  {summary?.knowledge_base.pinned_sources ?? "—"}
                </span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="text-[13px] text-ink-soft">Total chunks indexed</span>
                <span className="font-mono text-[13px] font-semibold">
                  {summary?.knowledge_base.total_chunks ?? "—"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
