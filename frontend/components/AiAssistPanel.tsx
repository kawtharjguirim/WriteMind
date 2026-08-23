"use client";

import type { Editor } from "@tiptap/react";
import {
  ArrowRightCircle,
  Briefcase,
  Feather,
  FileText,
  GraduationCap,
  Languages,
  LucideIcon,
  Maximize2,
  Minimize2,
  Smile,
  SpellCheck2,
  Wand2,
} from "lucide-react";
import { useState } from "react";
import { ApiError, api, AssistAction } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

const ACTIONS: { action: AssistAction; label: string; icon: LucideIcon }[] = [
  { action: "continue", label: "Continue writing", icon: ArrowRightCircle },
  { action: "improve", label: "Improve writing", icon: Wand2 },
  { action: "simplify", label: "Simplify", icon: Feather },
  { action: "shorten", label: "Shorten", icon: Minimize2 },
  { action: "expand", label: "Expand", icon: Maximize2 },
  { action: "summarize", label: "Summarize", icon: FileText },
  { action: "fix_grammar", label: "Fix grammar", icon: SpellCheck2 },
  { action: "professional_tone", label: "Professional tone", icon: Briefcase },
  { action: "casual_tone", label: "Casual tone", icon: Smile },
  { action: "academic_tone", label: "Academic tone", icon: GraduationCap },
];

const LANGUAGES = [
  "French",
  "English",
  "Spanish",
  "Arabic",
  "German",
  "Portuguese",
  "Italian",
  "Chinese",
  "Japanese",
];

function textToHtml(text: string): string {
  return text
    .split(/\n{2,}/)
    .map((para) => `<p>${para.replace(/\n/g, "<br>")}</p>`)
    .join("");
}

interface AiAssistPanelProps {
  editor: Editor | null;
  token: string | null;
  selectedText: string;
}

export function AiAssistPanel({ editor, token, selectedText }: AiAssistPanelProps) {
  const [runningAction, setRunningAction] = useState<AssistAction | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<{ label: string } | null>(null);
  const { user } = useAuth();
  const [targetLanguage, setTargetLanguage] = useState(user?.default_translate_language ?? LANGUAGES[0]);

  const applyResult = (result: string, hasSelection: boolean, from: number, to: number, action: AssistAction) => {
    if (!editor) return;
    if (hasSelection) {
      editor.chain().focus().deleteRange({ from, to }).insertContent(result).run();
    } else if (action === "continue") {
      editor.chain().focus("end").insertContent(" " + result).run();
    } else {
      editor.chain().focus().setContent(textToHtml(result), { emitUpdate: true }).run();
    }
  };

  const runAction = async (action: AssistAction, language?: string) => {
    if (!editor || !token) return;
    setError(null);
    setRunningAction(action);
    try {
      const { from, to } = editor.state.selection;
      const hasSelection = from !== to;
      const sourceText = hasSelection ? selectedText : editor.getText();
      if (!sourceText.trim()) {
        setError("Write something first, or select some text.");
        return;
      }

      const { result } = await api.assist(token, action, sourceText, language);
      const label =
        action === "translate"
          ? `Translate to ${language}`
          : ACTIONS.find((a) => a.action === action)?.label ?? action;
      setLastResult({ label });
      applyResult(result, hasSelection, from, to, action);
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) {
        setError("AI assist needs a Groq API key configured on the backend. See the README.");
      } else if (err instanceof ApiError && err.status === 422) {
        setError(err.message);
      } else if (err instanceof ApiError && err.status === 502) {
        setError(`Groq call failed: ${err.message}`);
      } else {
        setError("Something went wrong. Try again in a moment.");
      }
    } finally {
      setRunningAction(null);
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-line px-4 py-2.5">
        <p className="text-[11.5px] text-ink-faint">
          {selectedText ? "Applies to your selection" : "Applies to the whole document"}
        </p>
      </div>

      <div className="scrollbar-thin flex-1 overflow-y-auto p-3.5">
        <div className="flex flex-col gap-1.5">
          {ACTIONS.map(({ action, label, icon: Icon }) => (
            <button
              key={action}
              onClick={() => runAction(action)}
              disabled={runningAction !== null}
              className="flex items-center gap-2.5 rounded-m border border-line-strong px-3 py-2 text-left text-[13px] font-medium hover:border-diamond-deep hover:bg-paper-sunken disabled:opacity-50"
            >
              <Icon size={15} className="shrink-0 text-diamond-deep" />
              {runningAction === action ? "Working…" : label}
            </button>
          ))}
        </div>

        <div className="mt-4 border-t border-line pt-3.5">
          <div className="mb-2 flex items-center gap-1.5 text-[12px] font-semibold text-ink-soft">
            <Languages size={14} className="text-diamond-deep" />
            Translate
          </div>
          <div className="flex gap-1.5">
            <select
              value={targetLanguage}
              onChange={(e) => setTargetLanguage(e.target.value)}
              className="flex-1 rounded-m border border-line-strong bg-paper px-2.5 py-2 text-[13px] outline-none focus:border-diamond-deep"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
            <button
              onClick={() => runAction("translate", targetLanguage)}
              disabled={runningAction !== null}
              className="rounded-m bg-diamond px-3.5 py-2 text-[13px] font-semibold text-[#04231A] disabled:opacity-50"
            >
              {runningAction === "translate" ? "…" : "Go"}
            </button>
          </div>
        </div>

        {error && <div className="mt-3 rounded-m bg-flag-tint p-3 text-[12.5px] text-flag">{error}</div>}

        {lastResult && !error && (
          <div className="mt-3 rounded-m bg-teal-tint p-3 text-[12px] text-teal-deep">
            Applied "{lastResult.label}" to your document.
          </div>
        )}
      </div>
    </div>
  );
}
