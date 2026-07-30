import { LucideIcon } from "lucide-react";

interface StatCardProps {
  icon: LucideIcon;
  iconTint: "diamond" | "teal" | "flag";
  value: string | number;
  label: string;
  delta?: string;
}

const TINT_CLASSES: Record<StatCardProps["iconTint"], { bg: string; text: string }> = {
  diamond: { bg: "bg-diamond-tint", text: "text-diamond-deep" },
  teal: { bg: "bg-teal-tint", text: "text-teal-deep" },
  flag: { bg: "bg-flag-tint", text: "text-flag" },
};

export function StatCard({ icon: Icon, iconTint, value, label, delta }: StatCardProps) {
  const tint = TINT_CLASSES[iconTint];

  return (
    <div className="rounded-l border border-line bg-white p-5 shadow-sm">
      <div className="mb-3.5 flex items-start justify-between">
        <div className={`flex h-[34px] w-[34px] items-center justify-center rounded-m ${tint.bg}`}>
          <Icon size={17} className={tint.text} />
        </div>
        {delta && (
          <span className="rounded-full bg-teal-tint px-1.5 py-0.5 font-mono text-[11px] text-teal-deep">
            {delta}
          </span>
        )}
      </div>
      <div className="font-display text-[28px] font-semibold">{value}</div>
      <div className="mt-0.5 text-[12.5px] text-ink-faint">{label}</div>
    </div>
  );
}
