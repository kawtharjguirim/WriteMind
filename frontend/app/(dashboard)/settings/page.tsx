"use client";

import { useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { useTheme } from "@/lib/theme-context";

function Toggle({ checked, onChange }: { checked: boolean; onChange: () => void }) {
  return (
    <button
      onClick={onChange}
      role="switch"
      aria-checked={checked}
      className={`flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 transition-colors ${
        checked ? "justify-end border-diamond-deep/30 bg-diamond-tint" : "justify-start border-line-strong bg-paper-sunken"
      }`}
    >
      <span className={`h-5 w-5 rounded-full shadow-sm transition-colors ${checked ? "bg-diamond-deep" : "bg-ink-faint"}`} />
    </button>
  );
}

function Row({
  label,
  value,
  control,
}: {
  label: string;
  value?: string;
  control?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between border-b border-line py-3.5 last:border-0">
      <span className="text-[13.5px] text-ink-soft">{label}</span>
      {control ?? <span className="text-[13.5px] text-ink-faint">{value}</span>}
    </div>
  );
}

export default function SettingsPage() {
  const { user, updateProfile } = useAuth();
  const { theme, toggleTheme } = useTheme();

  // Ces preferences (2FA, suggestions IA) ne sont pas encore persistees cote
  // backend (aucun champ correspondant sur UserOut) : etat local pour l'instant.
  const [twoFactor, setTwoFactor] = useState(false);
  const [applyStyleProfile, setApplyStyleProfile] = useState(true);
  const [factChecking, setFactChecking] = useState(true);
  const [continuousHumanization, setContinuousHumanization] = useState(false);
  const [autoCitations, setAutoCitations] = useState(true);

  const isGoogleLinked = user?.oauth_provider === "google";
  const isGithubLinked = user?.oauth_provider === "github";

  const handleLinkGoogle = async () => {
    // TODO: brancher sur le flux OAuth Google reel une fois disponible ici.
  };

  const handleLinkGithub = async () => {
    // TODO: brancher sur le flux OAuth GitHub reel une fois disponible ici.
  };

  return (
    <div>
      <header className="border-b border-line px-7 py-3.5">
        <h1 className="text-xl font-semibold">Settings</h1>
        <p className="font-mono text-[12.5px] text-ink-faint">Account, appearance, and AI preferences</p>
      </header>

      <div className="grid grid-cols-1 gap-5 p-7 lg:grid-cols-[1fr_1fr]">
        <div className="rounded-l border border-line bg-paper p-6 shadow-sm">
          <h3 className="mb-4 text-[15px] font-semibold">Profile</h3>

          <Row label="Name" value={user?.full_name ?? "—"} />
          <Row label="Email" value={user?.email ?? "—"} />
          <Row
            label="Two-factor authentication"
            control={<Toggle checked={twoFactor} onChange={() => setTwoFactor((v) => !v)} />}
          />
          <Row
            label="Log in Google"
            control={<Toggle checked={isGoogleLinked} onChange={handleLinkGoogle} />}
          />
          <Row
            label="Log in GitHub"
            control={<Toggle checked={isGithubLinked} onChange={handleLinkGithub} />}
          />
        </div>

        <div className="rounded-l border border-line bg-paper p-6 shadow-sm">
          <h3 className="mb-4 text-[15px] font-semibold">AI preferences</h3>

          <Row
            label="Apply my style profile automatically"
            control={<Toggle checked={applyStyleProfile} onChange={() => setApplyStyleProfile((v) => !v)} />}
          />
          <Row
            label="Real-time fact-checking"
            control={<Toggle checked={factChecking} onChange={() => setFactChecking((v) => !v)} />}
          />
          <Row
            label="Continuous humanization suggestions"
            control={
              <Toggle checked={continuousHumanization} onChange={() => setContinuousHumanization((v) => !v)} />
            }
          />
          <Row
            label="Automatic citations from the knowledge base"
            control={<Toggle checked={autoCitations} onChange={() => setAutoCitations((v) => !v)} />}
          />

          <h3 className="mb-1 mt-6 text-[15px] font-semibold">Appearance</h3>
          <Row
            label="Dark mode"
            control={<Toggle checked={theme === "dark"} onChange={toggleTheme} />}
          />
        </div>
      </div>
    </div>
  );
}
