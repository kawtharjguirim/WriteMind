"use client";

import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";

interface MetricsRadarProps {
  burstiness: number;
  vocabularyRichness: number;
  repetitionScore: number;
}

export function MetricsRadar({ burstiness, vocabularyRichness, repetitionScore }: MetricsRadarProps) {
  const data = [
    { metric: "Burstiness", value: burstiness, full: "Sentence-length variation" },
    { metric: "Vocabulary", value: vocabularyRichness, full: "Vocabulary richness" },
    { metric: "Repetition", value: repetitionScore, full: "Repetition control" },
  ];

  return (
    <div className="h-[190px]">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={data} outerRadius="75%">
          <PolarGrid stroke="#DCEFE7" />
          <PolarAngleAxis dataKey="metric" tick={{ fontSize: 11, fill: "#3E4A45" }} />
          <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
          <Radar
            dataKey="value"
            stroke="#00A87D"
            strokeWidth={2}
            fill="#00D9A3"
            fillOpacity={0.35}
            animationDuration={700}
            animationEasing="ease-out"
          />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload || payload.length === 0) return null;
              const point = payload[0].payload as (typeof data)[number];
              return (
                <div className="rounded-m border border-line bg-white px-3 py-2 shadow-lg">
                  <p className="font-mono text-[11px] text-ink-faint">{point.full}</p>
                  <p className="text-[13px] font-semibold text-ink">{point.value}%</p>
                </div>
              );
            }}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
