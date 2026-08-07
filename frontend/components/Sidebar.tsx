"use client";

import {
  BarChart3,
  CreditCard,
  FileText,
  LayoutDashboard,
  LogOut,
  Moon,
  ScanSearch,
  Settings,
  Sparkles,
  Sun,
  Users,
  Wand2,
  Workflow,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useTheme } from "@/lib/theme-context";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/editor", label: "Editor", icon: FileText },
  { href: "/knowledge-base", label: "Knowledge Base", icon: Sparkles },
  { href: "/humanizer", label: "Humanizer", icon: Wand2 },
  { href: "/detector", label: "AI Detector", icon: ScanSearch },
  { href: "/ai-studio", label: "AI Studio", icon: Workflow },
];

// unbuilt: true -> page isn't built yet (still returns 404). Shown with a
// "Soon" badge instead of silently letting people click into a dead page.
const ORGANIZE_ITEMS = [
  { href: "/templates", label: "Templates", icon: FileText },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/team", label: "Team", icon: Users },
];

const ACCOUNT_ITEMS = [
  { href: "/billing", label: "Billing", icon: CreditCard },
  { href: "/settings", label: "Settings", icon: Settings },
];

function NavLink({
  href,
  label,
  icon: Icon,
  unbuilt,
}: {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  unbuilt?: boolean;
}) {
  const pathname = usePathname();
  const active = pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Link
      href={href}
      className={`flex items-center gap-2.5 rounded-s px-2.5 py-2 text-sm font-medium transition-colors ${
        active ? "bg-ink text-paper" : "text-ink-soft hover:bg-paper-sunken hover:text-ink"
      }`}
    >
      <Icon size={16} className="shrink-0 opacity-85" />
      <span className="flex-1">{label}</span>
      {unbuilt && (
        <span
          className={`shrink-0 rounded-full px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wide ${
            active ? "bg-white/15 text-white/80" : "bg-paper-sunken text-ink-faint"
          }`}
        >
          Soon
        </span>
      )}
    </Link>
  );
}

function UsageSummary() {
  const { token, user } = useAuth();
  const [stats, setStats] = useState<{ documents: number; sources: number } | null>(null);

  useEffect(() => {
    if (!token) return;
    api
      .analyticsSummary(token)
      .then((s) =>
        setStats({ documents: s.documents.total, sources: s.knowledge_base.total_sources }),
      )
      .catch(() => {});
  }, [token]);

  return (
    <div className="rounded-m border border-line p-3">
      <div className="mb-2 flex items-center justify-between text-[11.5px]">
        <span className="font-semibold capitalize">{user?.plan ?? "Free"} plan</span>
      </div>
      <div className="flex justify-between font-mono text-[11px] text-ink-faint">
        <span>{stats ? `${stats.documents} document${stats.documents === 1 ? "" : "s"}` : "…"}</span>
        <span>{stats ? `${stats.sources} source${stats.sources === 1 ? "" : "s"}` : "…"}</span>
      </div>
    </div>
  );
}

function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <button
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line text-ink-soft transition-colors hover:bg-paper-sunken hover:text-ink"
    >
      {isDark ? <Sun size={14} /> : <Moon size={14} />}
    </button>
  );
}

export function Sidebar() {
  const { user, logout } = useAuth();

  const initials = user?.full_name?.trim()?.[0]?.toUpperCase() ?? "?";

  return (
    <aside className="flex h-screen w-60 flex-col border-r border-line bg-paper p-3.5">
      <div className="mb-5 flex items-center gap-2 px-2 pt-1.5">
        <div className="h-6 w-6 rounded-md bg-gradient-to-br from-diamond to-teal" />
        <span className="flex-1 font-display text-[17px] font-semibold">WriteMind</span>
        <ThemeToggle />
      </div>

      <nav className="flex flex-col gap-1">
        <p className="px-2.5 pb-1 font-mono text-[10px] uppercase tracking-wider text-ink-faint">Workspace</p>
        {NAV_ITEMS.map((item) => (
          <NavLink key={item.href} {...item} />
        ))}
      </nav>

      <nav className="mt-4 flex flex-col gap-1">
        <p className="px-2.5 pb-1 font-mono text-[10px] uppercase tracking-wider text-ink-faint">Organize</p>
        {ORGANIZE_ITEMS.map((item) => (
          <NavLink key={item.href} {...item} />
        ))}
      </nav>

      <nav className="mt-4 flex flex-col gap-1">
        <p className="px-2.5 pb-1 font-mono text-[10px] uppercase tracking-wider text-ink-faint">Account</p>
        {ACCOUNT_ITEMS.map((item) => (
          <NavLink key={item.href} {...item} />
        ))}
      </nav>

      <div className="mt-auto flex flex-col gap-2.5 pt-4">
        <UsageSummary />

        <div className="flex items-center gap-2.5 rounded-m p-2 hover:bg-paper-sunken">
          {user?.avatar_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={user.avatar_url}
              alt=""
              className="h-[30px] w-[30px] shrink-0 rounded-full object-cover"
            />
          ) : (
            <div className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-teal to-diamond font-display text-[13px] font-semibold text-white">
              {initials}
            </div>
          )}
          <div className="min-w-0 text-[12.5px] leading-tight">
            <p className="truncate">{user?.full_name ?? "…"}</p>
            <p className="truncate text-ink-faint">{user?.email ?? ""}</p>
          </div>
          <button
            onClick={logout}
            aria-label="Log out"
            className="ml-auto shrink-0 text-ink-faint hover:text-ink"
          >
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </aside>
  );
}