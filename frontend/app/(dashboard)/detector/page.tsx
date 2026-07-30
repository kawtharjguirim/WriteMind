"use client";

import { useState } from "react";
import { MetricRow } from "@/components/MetricRow";
import { ScoreGauge } from "@/components/ScoreGauge";
import { api, DetectResponse } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

const PLACEHOLDER = "Paste a document or paragraph here to check how likely it is to be AI-generated.";

function renderFlaggedText(text: string, flags: DetectResponse["flags"]) {
  if (flags.length === 0) return <p className="font-display text-[16px] leading-[1.9]">{text}</p>;

  let remaining = text;
  const parts: { text: string; severity?: "high" | "medium" }[] = [];

  for (const flag of flags) {
    const index = remaining.indexOf(flag.text);
    if (index === -1) continue;
    if (index > 0) parts.push({ text: remaining.slice(0, index) });
    parts.push({ text: flag.text, severity: flag.severity });
    remaining = remaining.slice(index + flag.text.length);
  }
  if (remaining) parts.push({ text: remaining });

  return (
    <p className="font-display text-[16px] leading-[1.9]">
      {parts.map((part, i) =>
        part.severity ? (
          <span
            key={i}
            className={
              part.severity === "high"
                ? "rounded-[3px] bg-flag-tint px-0.5 [border-bottom:2px_solid_#FF4438]"
                : "rounded-[3px] bg-diamond-tint px-0.5 [border-bottom:2px_solid_#00A87D]"
            }
          >
            {part.text}
          </span>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </p>
  );
}

export default function DetectorPage() {
  const { token } = useAuth();
  const [input, setInput] = useState("");
  const [result, setResult] = useState<DetectResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDetect = async () => {
    if (!token || !input.trim()) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await api.detect(token, input);
      setResult(res);
    } catch {
      setError("Couldn't analyze this text. Try again in a moment.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div>
      <header className="flex items-center justify-between border-b border-line px-7 py-3.5">
        <div>
          <h1 className="text-xl font-semibold">AI Detector</h1>
          <p className="font-mono text-[12.5px] text-ink-faint">Paste text to analyze</p>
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
              onClick={handleDetect}
              disabled={isLoading || !input.trim()}
              className="ml-auto rounded-m bg-ink px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {isLoading ? "Analyzing…" : "Analyze this text"}
            </button>
          </div>
        </div>

        {result && (
          <div className="grid grid-cols-[2fr_1fr] gap-5">
            <div className="rounded-l border border-line bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-line px-5 py-4">
                <h3 className="text-[15px] font-semibold">Analyzed text</h3>
                <span className="rounded-full bg-flag-tint px-2.5 py-1 font-mono text-[11px] text-flag">
                  {result.flags.length} suspicious passage{result.flags.length === 1 ? "" : "s"}
                </span>
              </div>
              <div className="p-6">{renderFlaggedText(input, result.flags)}</div>
            </div>

            <div className="flex flex-col gap-4">
              <div className="rounded-l border border-line bg-white p-6 text-center shadow-sm">
                <ScoreGauge value={result.human_score} label="Human score" tone={result.human_score >= 60 ? "diamond" : "flag"} />
                <span className="mt-3.5 inline-block rounded-full bg-flag-tint px-3 py-1.5 font-mono text-[12px] text-flag">
                  AI probability: {result.ai_probability}%
                </span>
              </div>
              <div className="rounded-l border border-line bg-white shadow-sm">
                <div className="border-b border-line px-5 py-4">
                  <h3 className="text-[15px] font-semibold">Explanatory report</h3>
                </div>
                <div className="px-5 py-1.5">
                  <MetricRow label="Burstiness (variation)" value={result.metrics.burstiness} />
                  <MetricRow label="Vocabulary richness" value={result.metrics.vocabulary_richness} />
                  <MetricRow label="Repetition control" value={result.metrics.repetition_score} />
                </div>
                <p className="px-5 pb-5 text-[12px] leading-relaxed text-ink-faint">
                  Highlighted passages show repetitive sentence structure, generic phrasing, or low
                  length variation — signals often found in generated text.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
