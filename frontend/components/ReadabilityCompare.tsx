"use client";

import { ReadabilityOut } from "@/lib/api";

function gradeLabel(grade: number): string {
  if (grade <= 5) return "Elementary school";
  if (grade <= 8) return "Middle school";
  if (grade <= 12) return "High school";
  if (grade <= 16) return "College";
  return "Graduate level";
}

function easeLabel(ease: number): string {
  if (ease >= 90) return "Very easy";
  if (ease >= 70) return "Easy";
  if (ease >= 50) return "Standard";
  if (ease >= 30) return "Difficult";
  return "Very difficult";
}

function Bar({ label, before, after, max }: { label: string; before: number; after: number; max: number }) {
  return (
    <div className="mb-4 last:mb-0">
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-[12.5px] font-medium text-ink-soft">{label}</span>
      </div>
      <div className="mb-1 flex items-center gap-2">
        <span className="w-9 font-mono text-[10.5px] text-flag">Before</span>
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-paper-sunken">
          <div className="h-full rounded-full bg-flag/70" style={{ width: `${Math.min(100, (before / max) * 100)}%` }} />
        </div>
        <span className="w-9 text-right font-mono text-[11px] text-ink-faint">{before}</span>
      </div>
      <div className="flex items-center gap-2">
        <span className="w-9 font-mono text-[10.5px] text-teal-deep">After</span>
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-paper-sunken">
          <div className="h-full rounded-full bg-teal-deep" style={{ width: `${Math.min(100, (after / max) * 100)}%` }} />
        </div>
        <span className="w-9 text-right font-mono text-[11px] text-ink-faint">{after}</span>
      </div>
    </div>
  );
}

/** Comparaison de lisibilite reelle (formule de Flesch-Kincaid, calculee
 * cote serveur) — une dimension differente des 3 metriques deja
 * affichees dans "Metric breakdown", pas juste une autre facon de
 * montrer les memes chiffres. */
export function ReadabilityCompare({ before, after }: { before: ReadabilityOut; after: ReadabilityOut }) {
  return (
    <div className="px-5 py-4">
      <Bar label="Reading ease (0-100, higher = easier)" before={before.flesch_reading_ease} after={after.flesch_reading_ease} max={100} />
      <Bar label="Reading grade level (US school grade)" before={before.grade_level} after={after.grade_level} max={18} />

      <div className="mt-4 flex items-center justify-between rounded-m bg-paper-sunken px-3.5 py-2.5 text-[12px]">
        <span className="text-ink-faint">
          {easeLabel(before.flesch_reading_ease)}, {gradeLabel(before.grade_level)}
        </span>
        <span className="text-ink-faint">→</span>
        <span className="font-semibold text-teal-deep">
          {easeLabel(after.flesch_reading_ease)}, {gradeLabel(after.grade_level)}
        </span>
      </div>
    </div>
  );
}
