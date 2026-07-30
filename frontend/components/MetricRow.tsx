export function MetricRow({ label, value, display }: { label: string; value: number; display?: string }) {
  return (
    <div className="flex items-center justify-between border-b border-line py-2.5 last:border-0">
      <span className="text-[13px] text-ink-soft">{label}</span>
      <div className="flex items-center gap-2.5">
        <span className="font-mono text-[12.5px] font-semibold">{display ?? `${Math.round(value)}%`}</span>
        <div className="h-[5px] w-[70px] overflow-hidden rounded-full bg-paper-sunken">
          <div
            className="h-full bg-diamond-deep"
            style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
          />
        </div>
      </div>
    </div>
  );
}
