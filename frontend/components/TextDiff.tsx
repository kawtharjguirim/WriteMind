"use client";

/** Diff mot-a-mot classique (plus longue sous-sequence commune), pour
 * montrer concretement ce que l'humaniseur a change plutot que de
 * laisser deux blocs de texte statiques cote a cote. */

type Token = { text: string; kind: "same" | "removed" | "added" };

function tokenize(text: string): string[] {
  return text.match(/\S+|\s+/g) ?? [];
}

function diffWords(original: string, humanized: string): { original: Token[]; humanized: Token[] } {
  const a = tokenize(original);
  const b = tokenize(humanized);
  const n = a.length;
  const m = b.length;

  // Table LCS classique
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  // Deux listes INDEPENDANTES: chaque cote garde ses propres tokens "same",
  // sans jamais les fusionner avec ceux de l'autre liste (c'etait le bug:
  // fusionner puis filtrer faisait fuir des tokens "same" du mauvais cote).
  const originalTokens: Token[] = [];
  const humanizedTokens: Token[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      originalTokens.push({ text: a[i], kind: "same" });
      humanizedTokens.push({ text: b[j], kind: "same" });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      originalTokens.push({ text: a[i], kind: "removed" });
      i++;
    } else {
      humanizedTokens.push({ text: b[j], kind: "added" });
      j++;
    }
  }
  while (i < n) {
    originalTokens.push({ text: a[i], kind: "removed" });
    i++;
  }
  while (j < m) {
    humanizedTokens.push({ text: b[j], kind: "added" });
    j++;
  }

  return { original: originalTokens, humanized: humanizedTokens };
}

function renderTokens(tokens: Token[]) {
  return tokens.map((t, i) => {
    if (t.kind === "same") return <span key={i}>{t.text}</span>;
    if (t.kind === "removed") {
      return (
        <span key={i} className="rounded-[2px] bg-flag-tint px-[1px] text-flag line-through decoration-2">
          {t.text}
        </span>
      );
    }
    return (
      <span key={i} className="animate-flag-pop-in rounded-[2px] bg-teal-tint px-[1px] text-teal-deep">
        {t.text}
      </span>
    );
  });
}

export function TextDiff({ original, humanized }: { original: string; humanized: string }) {
  const { original: originalTokens, humanized: humanizedTokens } = diffWords(original, humanized);
  const changedCount = [...originalTokens, ...humanizedTokens].filter((t) => t.kind !== "same").length;

  return (
    <>
      <div className="grid grid-cols-2 divide-x divide-line overflow-hidden rounded-m border border-line">
        <div className="bg-paper-sunken p-5">
          <h4 className="mb-3 font-mono text-[12.5px] uppercase tracking-wide text-ink-faint">
            Original text
          </h4>
          <p className="font-display text-[15.5px] leading-relaxed text-ink-soft">
            {renderTokens(originalTokens)}
          </p>
        </div>
        <div className="p-5">
          <h4 className="mb-3 font-mono text-[12.5px] uppercase tracking-wide text-ink-faint">
            Humanized text
          </h4>
          <p className="font-display text-[15.5px] leading-relaxed text-ink-soft">
            {renderTokens(humanizedTokens)}
          </p>
        </div>
      </div>
      {changedCount > 0 && (
        <p className="mt-2.5 font-mono text-[11px] text-ink-faint">
          <span className="text-flag line-through">struck-through</span> = removed ·{" "}
          <span className="text-teal-deep">highlighted</span> = added/changed
        </p>
      )}
    </>
  );
}
