"use client";

import { BarChart3, BookOpen, CheckCircle2, FileText } from "lucide-react";
import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { StatCard } from "@/components/StatCard";
import { AnalyticsSummary, api, Granularity, TimeseriesPoint } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

const DIAMOND = "#00D9A3";
const DIAMOND_DEEP = "#00A87D";
const TEAL = "#00B88A";
const TEAL_DEEP = "#00785D";
const LINE = "#DCEFE7";
const INK_FAINT = "#7C8D86";
const FLAG = "#FF4438";

const GRANULARITIES: { value: Granularity; label: string }[] = [
  { value: "day", label: "Day" },
  { value: "month", label: "Month" },
  { value: "year", label: "Year" },
];

function formatPeriod(period: string, granularity: Granularity): string {
  if (granularity === "year") return period;
  if (granularity === "month") {
    const [y, m] = period.split("-");
    const date = new Date(Number(y), Number(m) - 1, 1);
    return date.toLocaleDateString(undefined, { month: "short", year: "2-digit" });
  }
  const date = new Date(period + "T00:00:00");
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function ChartCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-l border border-line bg-paper p-5 shadow-sm">
      <h3 className="text-[15px] font-semibold">{title}</h3>
      <p className="mb-3 font-mono text-[11.5px] text-ink-faint">{subtitle}</p>
      <div className="h-[220px]">{children}</div>
    </div>
  );
}

function BarTooltip({
  active,
  payload,
  label,
  suffix,
}: {
  active?: boolean;
  payload?: { value: number }[];
  label?: string;
  suffix?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-m border border-line bg-paper px-3 py-2 shadow-lg">
      <p className="font-mono text-[11px] text-ink-faint">{label}</p>
      <p className="text-[13px] font-semibold text-ink">
        {payload[0].value}
        {suffix}
      </p>
    </div>
  );
}

function DonutCard({
  title,
  subtitle,
  data,
  colors,
  total,
  totalLabel,
}: {
  title: string;
  subtitle: string;
  data: { name: string; value: number }[];
  colors: string[];
  total: number;
  totalLabel: string;
}) {
  const hasData = total > 0;
  return (
    <div className="rounded-l border border-line bg-paper p-5 shadow-sm">
      <h3 className="text-[15px] font-semibold">{title}</h3>
      <p className="mb-3 font-mono text-[11.5px] text-ink-faint">{subtitle}</p>
      {hasData ? (
        <div className="relative h-[220px]">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                innerRadius={55}
                outerRadius={80}
                paddingAngle={data.length > 1 ? 3 : 0}
                strokeWidth={0}
              >
                {data.map((_, i) => (
                  <Cell key={i} fill={colors[i % colors.length]} />
                ))}
              </Pie>
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  return (
                    <div className="rounded-m border border-line bg-paper px-3 py-2 shadow-lg">
                      <p className="text-[13px] font-semibold text-ink">
                        {payload[0].name}: {payload[0].value}
                      </p>
                    </div>
                  );
                }}
              />
              <Legend
                verticalAlign="bottom"
                height={28}
                iconType="circle"
                iconSize={8}
                formatter={(value) => <span className="text-[12px] text-ink-soft">{value}</span>}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute left-0 right-0 top-[74px] text-center">
            <div className="font-display text-[22px] font-semibold">{total}</div>
            <div className="text-[10.5px] text-ink-faint">{totalLabel}</div>
          </div>
        </div>
      ) : (
        <div className="flex h-[220px] items-center justify-center text-[13px] text-ink-faint">
          No data yet
        </div>
      )}
    </div>
  );
}

export default function AnalyticsPage() {
  const { token } = useAuth();
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [granularity, setGranularity] = useState<Granularity>("day");
  const [points, setPoints] = useState<TimeseriesPoint[] | null>(null);

  useEffect(() => {
    if (!token) return;
    api.analyticsSummary(token).then(setSummary);
  }, [token]);

  useEffect(() => {
    if (!token) return;
    setPoints(null);
    api.analyticsTimeseries(token, granularity).then((res) => setPoints(res.points));
  }, [token, granularity]);

  const chartData =
    points?.map((p) => ({
      period: formatPeriod(p.period, granularity),
      documents: p.documents_created,
      words: p.words_written,
      score: p.avg_human_score ?? 0,
    })) ?? [];

  const statusData = summary
    ? [
        { name: "Draft", value: summary.documents.draft },
        { name: "Published", value: summary.documents.published },
      ].filter((d) => d.value > 0)
    : [];

  const kbData = summary
    ? [
        { name: "Indexed", value: summary.knowledge_base.indexed_sources },
        { name: "Unsupported / failed", value: summary.knowledge_base.unsupported_or_failed_sources },
      ].filter((d) => d.value > 0)
    : [];

  return (
    <div>
      <header className="flex items-center justify-between border-b border-line px-7 py-3.5">
        <div>
          <h1 className="text-xl font-semibold">Analytics</h1>
          <p className="font-mono text-[12.5px] text-ink-faint">Real numbers from your account</p>
        </div>
        <div className="flex items-center gap-0.5 rounded-m border border-line bg-paper-sunken p-0.5">
          {GRANULARITIES.map((g) => (
            <button
              key={g.value}
              onClick={() => setGranularity(g.value)}
              className={`rounded-s px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
                granularity === g.value ? "bg-ink text-white" : "text-ink-soft hover:text-ink"
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>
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

        <div className="mb-5 grid grid-cols-2 gap-5">
          <ChartCard
            title="Documents created"
            subtitle={`Per ${granularity} · last ${chartData.length || "…"} ${granularity}s`}
          >
            {points && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="docsBar" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={DIAMOND} />
                      <stop offset="100%" stopColor={DIAMOND_DEEP} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke={LINE} vertical={false} />
                  <XAxis
                    dataKey="period"
                    tick={{ fontSize: 11, fill: INK_FAINT }}
                    axisLine={{ stroke: LINE }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: INK_FAINT }}
                    axisLine={false}
                    tickLine={false}
                    width={28}
                  />
                  <Tooltip content={<BarTooltip suffix=" doc(s)" />} cursor={{ fill: LINE, opacity: 0.4 }} />
                  <Bar dataKey="documents" fill="url(#docsBar)" radius={[6, 6, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </ChartCard>

          <ChartCard title="Words written" subtitle={`Per ${granularity}`}>
            {points && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="wordsBar" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={TEAL} />
                      <stop offset="100%" stopColor={TEAL_DEEP} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke={LINE} vertical={false} />
                  <XAxis
                    dataKey="period"
                    tick={{ fontSize: 11, fill: INK_FAINT }}
                    axisLine={{ stroke: LINE }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: INK_FAINT }}
                    axisLine={false}
                    tickLine={false}
                    width={32}
                  />
                  <Tooltip content={<BarTooltip suffix=" words" />} cursor={{ fill: LINE, opacity: 0.4 }} />
                  <Bar dataKey="words" fill="url(#wordsBar)" radius={[6, 6, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </ChartCard>
        </div>

        <div className="mb-5 grid grid-cols-3 gap-5">
          <div className="col-span-2 rounded-l border border-line bg-paper p-5 shadow-sm">
            <h3 className="text-[15px] font-semibold">Human score trend</h3>
            <p className="mb-3 font-mono text-[11.5px] text-ink-faint">
              Average Humanizer score per {granularity} — 0 where no document was scored
            </p>
            <div className="h-[220px]">
              {points && (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="scoreBar" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={DIAMOND} />
                        <stop offset="100%" stopColor={DIAMOND_DEEP} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke={LINE} vertical={false} />
                    <XAxis
                      dataKey="period"
                      tick={{ fontSize: 11, fill: INK_FAINT }}
                      axisLine={{ stroke: LINE }}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fontSize: 11, fill: INK_FAINT }}
                      axisLine={false}
                      tickLine={false}
                      width={28}
                    />
                    <Tooltip content={<BarTooltip suffix="/100" />} cursor={{ fill: LINE, opacity: 0.4 }} />
                    <Bar dataKey="score" fill="url(#scoreBar)" radius={[6, 6, 0, 0]} maxBarSize={36} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <DonutCard
            title="Document status"
            subtitle="Draft vs. published"
            data={statusData}
            colors={[TEAL, DIAMOND]}
            total={summary?.documents.total ?? 0}
            totalLabel="documents"
          />
        </div>

        <div className="grid grid-cols-3 gap-5">
          <DonutCard
            title="Knowledge base health"
            subtitle="Indexed vs. unsupported/failed sources"
            data={kbData}
            colors={[DIAMOND, FLAG]}
            total={summary?.knowledge_base.total_sources ?? 0}
            totalLabel="sources"
          />

          <div className="col-span-2 rounded-l border border-line bg-paper shadow-sm">
            <div className="border-b border-line px-5 py-4">
              <h3 className="text-[15px] font-semibold">Details</h3>
            </div>
            <div className="grid grid-cols-2 gap-x-6 px-5 py-1.5">
              <div>
                <div className="flex items-center justify-between border-b border-line py-2.5">
                  <span className="text-[13px] text-ink-soft">Draft</span>
                  <span className="font-mono text-[13px] font-semibold">
                    {summary?.documents.draft ?? "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between border-b border-line py-2.5">
                  <span className="text-[13px] text-ink-soft">Published</span>
                  <span className="font-mono text-[13px] font-semibold">
                    {summary?.documents.published ?? "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-[13px] text-ink-soft">Avg. human score</span>
                  <span className="font-mono text-[13px] font-semibold">
                    {summary ? `${summary.documents.avg_human_score}/100` : "—"}
                  </span>
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between border-b border-line py-2.5">
                  <span className="text-[13px] text-ink-soft">Pinned sources</span>
                  <span className="font-mono text-[13px] font-semibold">
                    {summary?.knowledge_base.pinned_sources ?? "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between border-b border-line py-2.5">
                  <span className="text-[13px] text-ink-soft">Total chunks indexed</span>
                  <span className="font-mono text-[13px] font-semibold">
                    {summary?.knowledge_base.total_chunks ?? "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-[13px] text-ink-soft">Unsupported / failed</span>
                  <span className="font-mono text-[13px] font-semibold">
                    {summary?.knowledge_base.unsupported_or_failed_sources ?? "—"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
