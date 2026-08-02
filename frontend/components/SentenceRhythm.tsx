"use client";

import { useMemo, useState } from "react";

interface SentenceRhythmProps {
  text: string;
  flags: { text: string; severity: "high" | "medium" }[];
}

interface SentenceInfo {
  text: string;
  wordCount: number;
  severity?: "high" | "medium";
}

function splitSentences(text: string): string[] {
  return text
    .trim()
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Visualise ce que "burstiness" mesure vraiment: un texte humain alterne
 * phrases courtes et longues (barres irregulieres), un texte IA tend a
 * produire des phrases de longueur tres similaire (barres uniformes).
 * Ce n'est pas une decoration — c'est litteralement le signal utilise
 * par le detecteur, rendu visible et explorable. */
export function SentenceRhythm({ text, flags }: SentenceRhythmProps) {
  const [active, setActive] = useState<number | null>(null);

  const sentences: SentenceInfo[] = useMemo(() => {
    const raw = splitSentences(text);
    return raw.map((s) => {
      const flag = flags.find((f) => f.text.trim() === s);
      return { text: s, wordCount: s.split(/\s+/).filter(Boolean).length, severity: flag?.severity };
    });
  }, [text, flags]);

  if (sentences.length < 2) return null;

  const maxWords = Math.max(...sentences.map((s) => s.wordCount), 1);
  const activeSentence = active !== null ? sentences[active] : null;

  const colorFor = (s: SentenceInfo) => {
    if (s.severity === "high") return "bg-flag";
    if (s.severity === "medium") return "bg-diamond";
    return "bg-teal-deep";
  };

  return (
    <div className="rounded-l border border-line bg-white p-5 shadow-sm">
      <div className="mb-1 flex items-center justify-between">
        <h3 className="text-[15px] font-semibold">Sentence rhythm</h3>
        <div className="flex items-center gap-3 font-mono text-[10.5px] text-ink-faint">
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-teal-deep" /> normal
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-diamond" /> flagged
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-flag" /> high risk
          </span>
        </div>
      </div>
      <p className="mb-4 text-[12px] text-ink-faint">
        Each bar is one sentence, height = word count. Human writing swings between short and long
        sentences; AI text tends to keep them suspiciously even. Hover a bar to read it.
      </p>

      <div className="flex h-[110px] items-end gap-[3px]">
        {sentences.map((s, i) => (
          <button
            key={i}
            onMouseEnter={() => setActive(i)}
            onMouseLeave={() => setActive((cur) => (cur === i ? null : cur))}
            onFocus={() => setActive(i)}
            style={{ height: `${Math.max(8, (s.wordCount / maxWords) * 100)}%` }}
            className={`group relative flex-1 rounded-t-[3px] transition-all duration-150 ${colorFor(s)} ${
              active === i ? "opacity-100" : active === null ? "opacity-80" : "opacity-30"
            } hover:scale-x-125`}
            aria-label={`Sentence ${i + 1}, ${s.wordCount} words`}
          />
        ))}
      </div>

      <div className="mt-3 min-h-[52px] rounded-m bg-paper-sunken px-3.5 py-2.5">
        {activeSentence ? (
          <>
            <p className="mb-1 font-mono text-[10.5px] text-ink-faint">
              {activeSentence.wordCount} words
              {activeSentence.severity ? ` · flagged (${activeSentence.severity})` : " · not flagged"}
            </p>
            <p className="text-[12.5px] leading-snug text-ink-soft">{activeSentence.text}</p>
          </>
        ) : (
          <p className="text-[12px] text-ink-faint">Hover any bar above to read that sentence.</p>
        )}
      </div>
    </div>
  );
}
