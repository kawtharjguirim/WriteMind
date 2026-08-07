"use client";

import {
  BarChart3,
  Check,
  ChevronDown,
  FileText,
  Globe,
  LayoutTemplate,
  Menu,
  Moon,
  Palette,
  Quote,
  Repeat,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  Sun,
  Wand2,
  Workflow,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTheme } from "@/lib/theme-context";

const NAV_LINKS = [
  { href: "#features", label: "Modules" },
  { href: "#agents", label: "AI Agents" },
  { href: "#pricing", label: "Pricing" },
];

const HERO_STATS = [
  { value: "6", label: "AI modules" },
  { value: "16", label: "templates" },
  { value: "4", label: "plans" },
];

const STATS = [
  { value: "6", label: "AI tools in one workspace" },
  { value: "16", label: "ready-made document templates" },
  { value: "40+", label: "file types indexed for citations" },
  { value: "4", label: "plans, from free to enterprise" },
];

const FEATURES = [
  {
    icon: FileText,
    title: "Editor",
    description:
      "Write long-form documents with an AI assistant beside you — continue, simplify, shorten, or fix grammar without leaving the page.",
  },
  {
    icon: Wand2,
    title: "Humanizer",
    description:
      "Rewrite AI-sounding text so it reads like you wrote it, with a live before/after diff and a human score for every pass.",
  },
  {
    icon: ScanSearch,
    title: "AI Detector",
    description:
      "Check any text for AI patterns before you publish it, with a sentence-by-sentence breakdown of what got flagged.",
  },
  {
    icon: Sparkles,
    title: "Knowledge Base",
    description:
      "Upload your PDFs, Word docs, and slides, then ask questions and get answers cited straight from your own sources.",
  },
  {
    icon: Workflow,
    title: "AI Studio",
    description:
      "Chain writing, research, and review steps into a repeatable workflow — no code required.",
  },
  {
    icon: LayoutTemplate,
    title: "Templates",
    description:
      "Start from a ready-made structure for meeting notes, resumes, or proposals, or generate one instantly from a short brief.",
  },
];

const AGENTS = [
  { icon: FileText, name: "AI Writer", description: "Drafts text from a prompt or brief." },
  { icon: Sparkles, name: "Knowledge Base", description: "Answers using your uploaded sources." },
  { icon: Globe, name: "Web Search", description: "Pulls in live context from the web." },
  { icon: LayoutTemplate, name: "Summarizer", description: "Condenses text down to key points." },
  { icon: Repeat, name: "Rewriter", description: "Restructures text in a new form." },
  { icon: Wand2, name: "Humanizer", description: "Rewrites AI-sounding text naturally." },
  { icon: ScanSearch, name: "Translator", description: "Translates text into another language." },
  { icon: Palette, name: "Style Adapter", description: "Shifts tone: professional, casual, academic." },
  { icon: ShieldCheck, name: "Reviewer", description: "Checks quality and flags issues." },
  { icon: Quote, name: "Citation Generator", description: "Generates citations from sources used." },
];

const STEPS = [
  {
    number: "01",
    title: "Draft",
    icon: FileText,
    description: "Write in the editor, or generate a first draft from a template in seconds.",
  },
  {
    number: "02",
    title: "Refine & verify",
    icon: ScanSearch,
    description: "Humanize the tone, then run the Detector to confirm it reads naturally.",
  },
  {
    number: "03",
    title: "Cite your sources",
    icon: Sparkles,
    description: "Ask your Knowledge Base to ground the final version in your own documents.",
  },
];

const PLANS = [
  {
    name: "Free",
    price: "€0",
    tagline: "To try out the workspace",
    features: ["3 documents", "2 sources in the knowledge base", "Humanizer & Detector (5 passes/month)", "1 user"],
    cta: "Get started",
    href: "/register",
  },
  {
    name: "Pro",
    price: "€19",
    tagline: "For individual creators",
    features: [
      "Unlimited documents",
      "Unlimited Humanizer & Detector",
      "Full knowledge base (RAG)",
      "Personal writing style engine",
      "Multi-agent AI",
    ],
    cta: "Try Pro",
    href: "/register",
    featured: true,
  },
  {
    name: "Business",
    price: "€49",
    tagline: "For teams",
    features: [
      "Everything in Pro, per seat",
      "Up to 50 seats",
      "Real-time collaboration & comments",
      "Editor / viewer roles",
      "Team analytics",
    ],
    cta: "Try Business",
    href: "/register",
  },
  {
    name: "Enterprise",
    price: "€199",
    tagline: "For organizations",
    features: ["Everything in Business", "Unlimited seats", "SSO / SAML", "Dedicated support"],
    cta: "Contact sales",
    href: "mailto:sales@writemind.ai?subject=Enterprise plan",
  },
];

function Reveal({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className={visible ? "animate-fade-in-up" : "opacity-0"} style={{ animationDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

function Logo({ size = "text-xl" }: { size?: string }) {
  return (
    <Link href="/" className="flex items-center gap-2">
      <div className="h-7 w-7 shrink-0 rounded-md bg-gradient-to-br from-diamond to-teal" />
      <span className={`font-display ${size} font-semibold`}>WriteMind AI</span>
    </Link>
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
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line text-ink-soft transition-colors hover:bg-paper-sunken hover:text-ink"
    >
      {isDark ? <Sun size={15} /> : <Moon size={15} />}
    </button>
  );
}

function NavDropdown({
  label,
  items,
  anchor,
}: {
  label: string;
  items: { icon: typeof FileText; name: string; description: string }[];
  anchor: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex items-center gap-1 text-sm font-medium text-ink-soft transition-colors hover:text-ink"
      >
        {label}
        <ChevronDown size={14} className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="animate-fade-in-up absolute left-1/2 top-full z-40 mt-3 w-[380px] -translate-x-1/2 rounded-l border border-line bg-paper p-2 shadow-[0_20px_45px_-20px_rgba(14,21,18,0.35)]">
          <div className="grid grid-cols-2 gap-1">
            {items.map((item) => (
              <a
                key={item.name}
                href={anchor}
                onClick={() => setOpen(false)}
                className="flex items-start gap-2.5 rounded-m p-2.5 text-left transition-colors hover:bg-paper-sunken"
              >
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-m bg-diamond-tint text-diamond-deep">
                  <item.icon size={14} />
                </div>
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-ink">{item.name}</p>
                  <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug text-ink-faint">{item.description}</p>
                </div>
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Nav() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5">
        <Logo />

        <nav className="hidden items-center gap-7 md:flex">
          <NavDropdown
            label="Modules"
            anchor="#features"
            items={FEATURES.map((f) => ({ icon: f.icon, name: f.title, description: f.description }))}
          />
          <NavDropdown label="AI Agents" anchor="#agents" items={AGENTS.map((a) => ({ icon: a.icon, name: a.name, description: a.description }))} />
          <a href="#pricing" className="text-sm font-medium text-ink-soft transition-colors hover:text-ink">
            Pricing
          </a>
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <ThemeToggle />
          <Link href="/login" className="text-sm font-semibold text-ink-soft transition-colors hover:text-ink">
            Log in
          </Link>
          <Link
            href="/register"
            className="rounded-m bg-ink px-4 py-2 text-sm font-semibold text-paper transition-transform active:scale-[0.97]"
          >
            Start free trial
          </Link>
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <ThemeToggle />
          <button
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Close menu" : "Open menu"}
            className="flex h-9 w-9 items-center justify-center rounded-m border border-line text-ink"
          >
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-line px-5 py-4 md:hidden">
          <nav className="flex flex-col gap-3.5">
            {NAV_LINKS.map((link) => (
              <a
                key={link.label}
                href={link.href}
                onClick={() => setOpen(false)}
                className="text-sm font-medium text-ink-soft"
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div className="mt-4 flex flex-col gap-2.5 border-t border-line pt-4">
            <Link href="/login" className="rounded-m border border-line-strong py-2.5 text-center text-sm font-semibold">
              Log in
            </Link>
            <Link
              href="/register"
              className="rounded-m bg-ink py-2.5 text-center text-sm font-semibold text-paper"
            >
              Start free trial
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}

function ScoreRing({ score }: { score: number }) {
  const radius = 30;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - score / 100);

  return (
    <div className="relative flex h-[76px] w-[76px] shrink-0 items-center justify-center">
      <svg viewBox="0 0 76 76" className="h-full w-full -rotate-90">
        <circle cx="38" cy="38" r={radius} fill="none" stroke="currentColor" strokeWidth="5" className="text-line" />
        <circle
          cx="38"
          cy="38"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="text-diamond-deep transition-[stroke-dashoffset] duration-700"
        />
      </svg>
      <span className="absolute font-display text-lg font-semibold text-ink">{score}</span>
    </div>
  );
}

function HeroDemo() {
  return (
    <div className="relative">
      <div className="overflow-hidden rounded-l border border-line bg-paper shadow-[0_20px_60px_-25px_rgba(14,21,18,0.25)]">
        <div className="flex items-center gap-2 border-b border-line bg-paper-sunken px-4 py-3">
          <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
          <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
          <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
          <span className="ml-2 font-mono text-[11.5px] text-ink-faint">
            quarterly-update.docx — Humanizer active
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-[1.4fr_1fr] sm:divide-x sm:divide-line">
          <div className="p-6">
            <p className="font-display text-[15.5px] leading-relaxed text-ink">
              Sector growth{" "}
              <span className="rounded-[2px] bg-flag-tint px-[1px] text-flag line-through decoration-2">
                was fairly good
              </span>{" "}
              <span className="rounded-[2px] bg-teal-tint px-[1px] text-teal-deep">beat forecasts by 12%</span> in the
              third quarter, driven by the adoption of remote collaboration tools.
            </p>
          </div>
          <div className="flex flex-col justify-center gap-5 bg-paper-sunken p-6">
            <div className="flex items-center gap-3">
              <ScoreRing score={96} />
              <div>
                <p className="font-mono text-[10px] uppercase tracking-wide text-ink-faint">Human score</p>
                <p className="font-display text-base font-semibold text-ink">96 / 100</p>
              </div>
            </div>
            <div>
              <p className="font-mono text-[10px] uppercase tracking-wide text-ink-faint">Tone</p>
              <p className="mt-1 text-[13px] text-ink-soft">Professional, assertive</p>
            </div>
            <div>
              <p className="font-mono text-[10px] uppercase tracking-wide text-ink-faint">Source</p>
              <p className="mt-1 text-[13px] text-ink-soft">quarterly-report.pdf, p.4</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Hero() {
  return (
    <section className="mx-auto max-w-6xl px-5 pb-20 pt-14 sm:pb-28 sm:pt-20">
      <div className="grid items-center gap-14 lg:grid-cols-[1.05fr_1fr]">
        <div className="animate-fade-in-up">
          <p className="mb-4 flex items-center gap-2 font-mono text-[12px] uppercase tracking-wider text-diamond-deep">
            <span className="h-px w-5 bg-diamond-deep" />
            The AI-augmented writing studio
          </p>
          <h1 className="max-w-xl text-4xl leading-[1.1] sm:text-5xl">
            Write with <em className="text-diamond-deep italic">precision</em>. Think with your own
            sources.
          </h1>
          <p className="mt-5 max-w-md text-[16px] leading-relaxed text-ink-soft">
            WriteMind brings writing, humanizing, AI detection, and your knowledge base into one
            workspace — calibrated to your style, never generic.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/register"
              className="rounded-m bg-ink px-5 py-2.5 text-sm font-semibold text-paper transition-transform active:scale-[0.97]"
            >
              Open the workspace
            </Link>
            <a
              href="#features"
              className="rounded-m border border-line-strong px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-paper-sunken"
            >
              See the AI modules
            </a>
          </div>
          <p className="mt-4 font-mono text-[11.5px] text-ink-faint">
            No credit card required · Free plan includes 3 documents
          </p>

          <div className="mt-10 flex items-center gap-8 border-t border-line pt-6">
            {HERO_STATS.map((stat) => (
              <div key={stat.label}>
                <p className="font-display text-2xl font-semibold text-ink">{stat.value}</p>
                <p className="mt-0.5 font-mono text-[11px] uppercase tracking-wide text-ink-faint">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="animate-fade-in-up" style={{ animationDelay: "0.1s" }}>
          <HeroDemo />
        </div>
      </div>
    </section>
  );
}

function StatsStrip() {
  return (
    <section className="border-y border-line bg-paper-sunken">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-8 px-5 py-10 sm:grid-cols-4">
        {STATS.map((stat) => (
          <div key={stat.label}>
            <p className="font-display text-3xl font-semibold text-ink sm:text-4xl">{stat.value}</p>
            <p className="mt-1 text-[13.5px] leading-snug text-ink-soft">{stat.label}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function Features() {
  return (
    <section id="features" className="mx-auto max-w-6xl px-5 py-20 sm:py-28">
      <div className="max-w-lg">
        <p className="mb-3 flex items-center gap-2 font-mono text-[12px] uppercase tracking-wider text-diamond-deep">
          <span className="h-px w-5 bg-diamond-deep" />
          Everything in one place
        </p>
        <h2 className="text-3xl sm:text-4xl">One workspace, not six separate tabs</h2>
        <p className="mt-4 text-[15.5px] leading-relaxed text-ink-soft">
          Every tool shares the same documents, the same sources, and the same writing style — so
          nothing gets lost between drafting, humanizing, and fact-checking.
        </p>
      </div>

      <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((feature, i) => (
          <Reveal key={feature.title} delay={i * 70}>
            <div className="group rounded-l border border-line bg-paper p-6 transition-all hover:-translate-y-1 hover:shadow-[0_16px_40px_-20px_rgba(14,21,18,0.25)]">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-m bg-diamond-tint text-diamond-deep transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                <feature.icon size={19} />
              </div>
              <h3 className="text-[16px] font-semibold text-ink">{feature.title}</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">{feature.description}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function AgentsSection() {
  const [hovered, setHovered] = useState<number | null>(null);

  return (
    <section id="agents" className="bg-gradient-to-br from-[#04231A] via-[#00614A] to-[#00A87D]">
      <div className="mx-auto max-w-6xl px-5 py-20 sm:py-28">
        <div className="max-w-lg">
          <p className="mb-3 flex items-center gap-2 font-mono text-[12px] uppercase tracking-wider text-diamond">
            <span className="h-px w-5 bg-diamond" />
            AI Studio
          </p>
          <h2 className="text-3xl text-white sm:text-4xl">10 agents, chained however you need</h2>
          <p className="mt-4 text-[15.5px] leading-relaxed text-white/70">
            Each agent does one job well. Connect them into a workflow — no code required — and run
            the whole chain in one pass.
          </p>
        </div>

        <div className="relative mt-14">
          <div className="pointer-events-none absolute left-0 right-0 top-1/2 hidden h-px -translate-y-1/2 bg-white/15 sm:block" />
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-5">
            {AGENTS.map((agent, i) => (
              <Reveal key={agent.name} delay={i * 60}>
                <div
                  onMouseEnter={() => setHovered(i)}
                  onMouseLeave={() => setHovered(null)}
                  className="relative flex flex-col items-center text-center"
                >
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-full border-2 transition-all duration-200 ${
                      hovered === i
                        ? "border-diamond bg-white/10 text-diamond shadow-[0_10px_25px_-10px_rgba(0,217,163,0.6)]"
                        : "border-white/25 bg-white/5 text-white/70"
                    }`}
                  >
                    <agent.icon size={18} />
                  </div>
                  <p className="mt-3 text-[12.5px] font-semibold text-white">{agent.name}</p>
                  <p
                    className={`mt-1 max-w-[130px] text-[11px] leading-snug text-white/60 transition-opacity duration-200 ${
                      hovered === i ? "opacity-100" : "opacity-0 sm:opacity-70"
                    }`}
                  >
                    {agent.description}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>

        <div className="mt-14 flex justify-center">
          <Link
            href="/register"
            className="rounded-m bg-white px-5 py-2.5 text-sm font-semibold text-[#04231A] transition-transform active:scale-[0.97]"
          >
            Build a workflow
          </Link>
        </div>
      </div>
    </section>
  );
}

function Typewriter({ text }: { text: string }) {
  return (
    <span
      className="inline-block overflow-hidden whitespace-nowrap border-r-2 border-ink align-bottom"
      style={{
        animation: `typing ${Math.max(text.length * 0.045, 0.6)}s steps(${text.length}) forwards, typing-caret 0.8s step-end infinite`,
      }}
    >
      {text}
    </span>
  );
}

function DraftDemo() {
  return (
    <div className="p-6">
      <p className="font-mono text-[10px] uppercase tracking-wide text-ink-faint">Untitled document</p>
      <p className="mt-3 font-display text-[17px] leading-relaxed text-ink">
        <Typewriter text="Q3 growth accelerated across every region, led by" />
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        {["Continue writing", "Improve writing", "Fix grammar"].map((action) => (
          <span key={action} className="rounded-full border border-line-strong px-3 py-1 font-mono text-[11px] text-ink-soft">
            {action}
          </span>
        ))}
      </div>
    </div>
  );
}

function RefineDemo() {
  return (
    <div className="p-6">
      <div className="relative overflow-hidden rounded-m border border-line bg-paper-sunken p-4">
        <p className="font-display text-[14.5px] leading-relaxed text-ink">
          Leveraging synergistic solutions,{" "}
          <span className="rounded-[2px] bg-flag-tint px-[1px] text-flag line-through decoration-2">
            our team is committed to best-in-class results.
          </span>
        </p>
        <div className="pointer-events-none absolute inset-y-0 left-0 w-1/3 animate-scan-sweep bg-gradient-to-r from-transparent via-diamond/25 to-transparent" />
      </div>
      <div className="mt-4 flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[3px] border-diamond-deep font-display text-[13px] font-semibold text-ink">
          92
        </div>
        <div>
          <p className="font-mono text-[10px] uppercase tracking-wide text-ink-faint">Human score</p>
          <p className="text-[13px] text-ink-soft">Reads naturally — ready to publish</p>
        </div>
      </div>
    </div>
  );
}

function CiteDemo() {
  const sources = ["Q2-report.pdf", "brand-guide.docx", "user-interviews.pdf"];
  return (
    <div className="p-6">
      <p className="font-mono text-[10px] uppercase tracking-wide text-ink-faint">Ask your sources</p>
      <p className="mt-3 text-[14px] leading-relaxed text-ink-soft">What drove the Q2 growth?</p>
      <p className="mt-3 rounded-m bg-paper-sunken p-3 text-[13.5px] leading-relaxed text-ink">
        Growth was driven by the adoption of remote collaboration tools, cited across two sources.
      </p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {sources.map((source, i) => (
          <span
            key={source}
            className="animate-flag-pop-in rounded-full border border-line-strong px-2.5 py-1 font-mono text-[10.5px] text-ink-soft"
            style={{ animationDelay: `${i * 0.15}s` }}
          >
            {source}
          </span>
        ))}
      </div>
    </div>
  );
}

const STEP_DEMOS = [DraftDemo, RefineDemo, CiteDemo];
const STEP_DURATION_MS = 4500;

function HowItWorksDemo({ active }: { active: number }) {
  const ActiveDemo = STEP_DEMOS[active];
  return (
    <div className="overflow-hidden rounded-l border border-line bg-paper shadow-[0_20px_60px_-25px_rgba(14,21,18,0.25)]">
      <div className="flex items-center gap-2 border-b border-line bg-paper-sunken px-4 py-3">
        <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
        <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
        <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
        <span className="ml-2 font-mono text-[11.5px] text-ink-faint">
          {STEPS[active].title.toLowerCase()} — step {STEPS[active].number}
        </span>
      </div>
      <div key={active} className="animate-fade-in-up">
        <ActiveDemo />
      </div>
    </div>
  );
}

function HowItWorks() {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setActive((i) => (i + 1) % STEPS.length);
    }, STEP_DURATION_MS);
    return () => clearInterval(timer);
  }, [active]);

  return (
    <section id="how-it-works" className="border-y border-line bg-paper-sunken">
      <div className="mx-auto max-w-6xl px-5 py-20 sm:py-28">
        <div className="max-w-lg">
          <p className="mb-3 flex items-center gap-2 font-mono text-[12px] uppercase tracking-wider text-diamond-deep">
            <span className="h-px w-5 bg-diamond-deep" />
            How it works
          </p>
          <h2 className="text-3xl sm:text-4xl">From blank page to cited draft</h2>
        </div>

        <div className="mt-12 grid grid-cols-1 items-center gap-12 lg:grid-cols-[1fr_1.1fr]">
          <div className="flex flex-col gap-2">
            {STEPS.map((step, i) => (
              <button
                key={step.number}
                onClick={() => setActive(i)}
                className={`flex items-start gap-4 rounded-m p-4 text-left transition-colors ${
                  i === active ? "bg-paper shadow-[0_8px_24px_-16px_rgba(14,21,18,0.25)]" : "hover:bg-paper/60"
                }`}
              >
                <div className="relative shrink-0">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-full font-display text-[15px] font-semibold transition-colors ${
                      i === active ? "bg-ink text-paper" : "bg-paper text-ink-faint"
                    }`}
                  >
                    {step.number}
                  </div>
                  {i < STEPS.length - 1 && <div className="absolute left-1/2 top-10 h-6 w-px -translate-x-1/2 bg-line-strong" />}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-[16px] font-semibold text-ink">{step.title}</h3>
                  <p className="mt-1 text-[13.5px] leading-relaxed text-ink-soft">{step.description}</p>
                  {i === active && (
                    <div className="mt-3 h-[3px] w-full overflow-hidden rounded-full bg-line">
                      <div
                        key={active}
                        className="h-full animate-progress-fill rounded-full bg-diamond-deep"
                        style={{ animationDuration: `${STEP_DURATION_MS}ms` }}
                      />
                    </div>
                  )}
                </div>
              </button>
            ))}
          </div>

          <HowItWorksDemo active={active} />
        </div>
      </div>
    </section>
  );
}

function Pricing() {
  return (
    <section id="pricing" className="mx-auto max-w-6xl px-5 py-20 sm:py-28">
      <div className="mx-auto max-w-xl text-center">
        <p className="mb-3 flex items-center justify-center gap-2 font-mono text-[12px] uppercase tracking-wider text-diamond-deep">
          <span className="h-px w-5 bg-diamond-deep" />
          Pricing
        </p>
        <h2 className="text-3xl sm:text-4xl">A plan for every scale of writing</h2>
        <p className="mt-4 text-[15.5px] leading-relaxed text-ink-soft">
          Every plan includes the full editor. Humanizer, Detector, and knowledge-base limits scale
          with your team.
        </p>
      </div>

      <div className="mt-14 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {PLANS.map((plan) => (
          <div
            key={plan.name}
            className={`relative flex flex-col rounded-l border bg-paper p-6 transition-shadow ${
              plan.featured
                ? "border-diamond-deep shadow-[0_20px_45px_-20px_rgba(0,168,125,0.35)] lg:-translate-y-3"
                : "border-line hover:shadow-[0_16px_40px_-24px_rgba(14,21,18,0.25)]"
            }`}
          >
            {plan.featured && (
              <span className="absolute -top-3 left-1/2 w-fit -translate-x-1/2 whitespace-nowrap rounded-full bg-diamond px-3 py-1 font-mono text-[10px] uppercase tracking-wide text-[#04231A]">
                Most popular
              </span>
            )}

            <h3 className="text-[15px] font-semibold text-ink">{plan.name}</h3>
            <p className="mt-3 flex items-baseline gap-1">
              <span className="font-display text-4xl font-semibold text-ink">{plan.price}</span>
              {plan.price !== "€0" && <span className="text-[13px] text-ink-faint">/mo</span>}
            </p>
            <p className="mt-1 text-[12.5px] text-ink-faint">{plan.tagline}</p>

            <ul className="mt-6 flex flex-1 flex-col gap-2.5">
              {plan.features.map((feature) => (
                <li key={feature} className="flex items-start gap-2 text-[13.5px] leading-snug text-ink-soft">
                  <Check size={15} className="mt-0.5 shrink-0 text-diamond-deep" />
                  {feature}
                </li>
              ))}
            </ul>

            <a
              href={plan.href}
              className={`mt-6 rounded-m py-2.5 text-center text-sm font-semibold transition-transform active:scale-[0.97] ${
                plan.featured ? "bg-ink text-paper" : "border border-line-strong text-ink hover:bg-paper-sunken"
              }`}
            >
              {plan.cta}
            </a>
          </div>
        ))}
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="bg-gradient-to-br from-[#04231A] via-[#00614A] to-[#00A87D]">
      <div className="mx-auto max-w-6xl px-5 py-20 text-center sm:py-24">
        <h2 className="text-3xl text-white sm:text-4xl">Ready to write like yourself?</h2>
        <p className="mx-auto mt-4 max-w-md text-[15.5px] leading-relaxed text-white/70">
          Start on the free plan — no credit card required.
        </p>
        <Link
          href="/register"
          className="mt-8 inline-block rounded-m bg-white px-6 py-3 text-sm font-semibold text-[#04231A] transition-transform active:scale-[0.97]"
        >
          Start free trial
        </Link>
      </div>
    </section>
  );
}

const FOOTER_COLUMNS = [
  {
    title: "Product",
    links: [
      { label: "Editor", href: "/login" },
      { label: "Humanizer", href: "/login" },
      { label: "AI Detector", href: "/login" },
      { label: "Knowledge Base", href: "/login" },
      { label: "AI Studio", href: "/login" },
      { label: "Templates", href: "/login" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About", href: "#" },
      { label: "Blog", href: "#" },
      { label: "Careers", href: "#" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy policy", href: "#" },
      { label: "Terms of service", href: "#" },
    ],
  },
];

function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto max-w-6xl px-5 py-14">
        <div className="grid grid-cols-2 gap-10 sm:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Logo size="text-lg" />
            <p className="mt-3 max-w-[220px] text-[13.5px] leading-relaxed text-ink-faint">
              The AI writing workspace that keeps your voice, your sources, and your standards in
              one place.
            </p>
          </div>
          {FOOTER_COLUMNS.map((col) => (
            <div key={col.title}>
              <h4 className="font-mono text-[11px] uppercase tracking-wider text-ink-faint">{col.title}</h4>
              <ul className="mt-3 flex flex-col gap-2.5">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <a href={link.href} className="text-[13.5px] text-ink-soft hover:text-ink">
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-12 flex flex-col gap-2 border-t border-line pt-6 text-[12.5px] text-ink-faint sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 WriteMind AI. All rights reserved.</p>
          <div className="flex items-center gap-1.5">
            <BarChart3 size={13} />
            <span>Built with real usage data, not vanity metrics.</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default function HomePage() {
  return (
    <main className="min-h-screen bg-paper">
      <Nav />
      <Hero />
      <StatsStrip />
      <Features />
      <AgentsSection />
      <HowItWorks />
      <Pricing />
      <FinalCta />
      <Footer />
    </main>
  );
}