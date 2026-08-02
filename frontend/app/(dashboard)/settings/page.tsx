"use client";

import { FormEvent, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { useTheme } from "@/lib/theme-context";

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

function Toggle({ checked, onChange }: { checked: boolean; onChange: () => void }) {
  return (
    <button
      onClick={onChange}
      role="switch"
      aria-checked={checked}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
        checked ? "bg-diamond-deep" : "bg-line-strong"
      }`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
          checked ? "translate-x-[22px]" : "translate-x-0.5"
        }`}
      />
    </button>
  );
}

export default function SettingsPage() {
  const { user, updateProfile } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [fullName, setFullName] = useState(user?.full_name ?? "");
  const [isSaving, setIsSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [language, setLanguage] = useState(user?.default_translate_language ?? "French");
  const [isSavingLanguage, setIsSavingLanguage] = useState(false);
  const [languageSavedAt, setLanguageSavedAt] = useState<number | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    setError(null);
    setIsSaving(true);
    try {
      await updateProfile({ full_name: fullName.trim() });
      setSavedAt(Date.now());
    } catch {
      setError("Couldn't save your changes. Try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleLanguageChange = async (value: string) => {
    setLanguage(value);
    setIsSavingLanguage(true);
    try {
      await updateProfile({ default_translate_language: value });
      setLanguageSavedAt(Date.now());
    } finally {
      setIsSavingLanguage(false);
    }
  };

  return (
    <div>
      <header className="border-b border-line px-7 py-3.5">
        <h1 className="text-xl font-semibold">Settings</h1>
        <p className="font-mono text-[12.5px] text-ink-faint">Account, appearance, and AI preferences</p>
      </header>

      <div className="mx-auto max-w-[640px] p-7">
        <div className="mb-5 rounded-l border border-line bg-white p-6 shadow-sm">
          <h3 className="mb-5 text-[15px] font-semibold">Profile</h3>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div>
              <label htmlFor="fullName" className="mb-1 block text-[13px] font-medium text-ink-soft">
                Full name
              </label>
              <input
                id="fullName"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-m border border-line-strong px-3 py-2.5 text-[14px] outline-none focus:border-diamond-deep"
              />
            </div>

            <div>
              <label className="mb-1 block text-[13px] font-medium text-ink-soft">Email</label>
              <input
                value={user?.email ?? ""}
                disabled
                className="w-full rounded-m border border-line bg-paper-sunken px-3 py-2.5 text-[14px] text-ink-faint"
              />
            </div>

            <div className="flex items-center justify-between border-t border-line pt-4">
              <div>
                <span className="text-[13px] font-medium text-ink-soft">Plan</span>
                <p className="font-mono text-[12px] text-ink-faint capitalize">{user?.plan ?? "—"}</p>
              </div>
              <div className="text-right">
                <span className="text-[13px] font-medium text-ink-soft">Sign-in method</span>
                <p className="font-mono text-[12px] capitalize text-ink-faint">
                  {user?.oauth_provider ?? "Email & password"}
                </p>
              </div>
            </div>

            {error && <p className="text-[13px] text-flag">{error}</p>}

            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={isSaving}
                className="rounded-m bg-ink px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                {isSaving ? "Saving…" : "Save changes"}
              </button>
              {savedAt && Date.now() - savedAt < 4000 && (
                <span className="text-[12.5px] text-teal-deep">Saved</span>
              )}
            </div>
          </form>
        </div>

        <div className="mb-5 rounded-l border border-line bg-white p-6 shadow-sm">
          <h3 className="mb-1 text-[15px] font-semibold">Appearance</h3>
          <p className="mb-5 text-[12.5px] text-ink-faint">Applies across the whole app, saved on this device.</p>

          <div className="flex items-center justify-between">
            <div>
              <span className="text-[13px] font-medium text-ink-soft">Dark mode</span>
              <p className="text-[12px] text-ink-faint">
                {theme === "dark" ? "Currently on" : "Currently off"}
              </p>
            </div>
            <Toggle checked={theme === "dark"} onChange={toggleTheme} />
          </div>
        </div>

        <div className="rounded-l border border-line bg-white p-6 shadow-sm">
          <h3 className="mb-1 text-[15px] font-semibold">AI preferences</h3>
          <p className="mb-5 text-[12.5px] text-ink-faint">
            Only real, working preferences live here — nothing that just sits there without an effect.
          </p>

          <div className="flex items-center justify-between">
            <div>
              <span className="text-[13px] font-medium text-ink-soft">Default translate language</span>
              <p className="text-[12px] text-ink-faint">Pre-selected in the editor's Translate action</p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={language}
                onChange={(e) => handleLanguageChange(e.target.value)}
                disabled={isSavingLanguage}
                className="rounded-m border border-line-strong bg-white px-2.5 py-2 text-[13px] outline-none focus:border-diamond-deep disabled:opacity-50"
              >
                {LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
              {languageSavedAt && Date.now() - languageSavedAt < 3000 && (
                <span className="text-[12px] text-teal-deep">Saved</span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
