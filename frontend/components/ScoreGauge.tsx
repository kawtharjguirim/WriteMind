interface GaugeProps {
  value: number; // 0-100
  label: string;
  tone?: "diamond" | "flag";
}

const CIRCUMFERENCE = 2 * Math.PI * 50;

export function ScoreGauge({ value, label, tone = "diamond" }: GaugeProps) {
  const offset = CIRCUMFERENCE - (Math.min(100, Math.max(0, value)) / 100) * CIRCUMFERENCE;
  const strokeColor = tone === "diamond" ? "#00B88A" : "#FF4438";

  return (
    <div className="relative mx-auto h-[150px] w-[150px]">
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
        <circle cx="60" cy="60" r="50" fill="none" stroke="#F0FAF6" strokeWidth="11" />
        <circle
          cx="60"
          cy="60"
          r="50"
          fill="none"
          stroke={strokeColor}
          strokeWidth="11"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 1s ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <strong className="font-display text-3xl font-semibold">{value}</strong>
        <span className="font-mono text-[10.5px] uppercase tracking-wide text-ink-faint">{label}</span>
      </div>
    </div>
  );
}
