"use client";

import { useState } from "react";
import { MetricRow } from "@/components/MetricRow";
import { ScoreGauge } from "@/components/ScoreGauge";
import { api, HumanizeResponse } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

const PLACEHOLDER =
  "Paste a paragraph here — the humanizer works best on text that sounds a little stiff or generic.";

export default function HumanizerPage() {
  const { token } = useAuth();
  const [input, setInput] = useState("");
  const [result, setResult] = useState<HumanizeResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleHumanize = async () => {
    if (!token || !input.trim()) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await api.humanize(token, input);
      setResult(res);
    } catch {
      setError("Couldn't humanize this text. Try again in a moment.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div>
      <header className="flex items-center justify-between border-b border-line px-7 py-3.5">
        <div>
          <h1 className="text-xl font-semibold">AI Humanizer</h1>
          <p className="font-mono text-[12.5px] text-ink-faint">Natural rewriting, meaning preserved</p>
        </div>
      </header>

      <div className="mx-auto max-w-[1220px] p-7">
        <div className="mb-5 rounded-l border border-line bg-white p-6 shadow-sm">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={PLACEHOLDER}
            rows={5}
            className="w-full resize-none rounded-m border border-line-strong p-3 text-[14px] outline-none focus:border-diamond-deep"
          />
          <div className="mt-3 flex items-center justify-between">
            {error && <p className="text-[13px] text-flag">{error}</p>}
            <button
              onClick={handleHumanize}
              disabled={isLoading || !input.trim()}
              className="ml-auto rounded-m bg-diamond px-5 py-2.5 text-sm font-semibold text-[#04231A] disabled:opacity-50"
            >
              {isLoading ? "Humanizing…" : "Humanize this text"}
            </button>
          </div>
        </div>

        {result && (
          <>
            <div className="mb-5 grid grid-cols-[2fr_1fr] gap-5">
              <div className="rounded-l border border-line bg-white p-6 shadow-sm">
                <h3 className="mb-4 text-[15px] font-semibold">Before / after</h3>
                <div className="grid grid-cols-2 divide-x divide-line overflow-hidden rounded-m border border-line">
                  <div className="bg-paper-sunken p-5">
                    <div className="mb-3 flex items-center justify-between">
                      <h4 className="font-mono text-[12.5px] uppercase tracking-wide text-ink-faint">
                        Original text
                      </h4>
                      <span className="rounded-full bg-flag-tint px-2.5 py-1 font-mono text-[11px] text-flag">
                        {result.score_before} · likely AI
                      </span>
                    </div>
                    <p className="font-display text-[15.5px] leading-relaxed text-ink-soft">
                      {result.original_text}
                    </p>
                  </div>
                  <div className="p-5">
                    <div className="mb-3 flex items-center justify-between">
                      <h4 className="font-mono text-[12.5px] uppercase tracking-wide text-ink-faint">
                        Humanized text
                      </h4>
                      <span className="rounded-full bg-teal-tint px-2.5 py-1 font-mono text-[11px] text-teal-deep">
                        {result.score_after} · human
                      </span>
                    </div>
                    <p className="font-display text-[15.5px] leading-relaxed text-ink-soft">
                      {result.humanized_text}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col items-center justify-center rounded-l border border-line bg-white p-6 shadow-sm">
                <ScoreGauge value={result.score_after} label="Human score" />
                <p className="mt-3.5 max-w-[26ch] text-center text-[12.5px] text-ink-faint">
                  Higher confidence this text will read as written by a human.
                </p>
              </div>
            </div>

            <div className="rounded-l border border-line bg-white shadow-sm">
              <div className="border-b border-line px-5 py-4">
                <h3 className="text-[15px] font-semibold">Metric breakdown (after)</h3>
              </div>
              <div className="px-5 py-1.5">
                <MetricRow label="Vocabulary diversity" value={result.metrics_after.vocabulary_richness} />
                <MetricRow label="Rhythm variation (burstiness)" value={result.metrics_after.burstiness} />
                <MetricRow label="Repetition control" value={result.metrics_after.repetition_score} />
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
