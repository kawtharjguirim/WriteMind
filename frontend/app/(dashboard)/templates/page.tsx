"use client";

import {
  Award,
  Briefcase,
  BookOpen,
  CalendarCheck,
  ClipboardList,
  FileText,
  GraduationCap,
  Handshake,
  Mail,
  Megaphone,
  PenTool,
  Presentation,
  RotateCcw,
  Rocket,
  Sparkles,
  Star,
  Terminal,
  Trash2,
  TrendingUp,
  UserCircle,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError, api, DocumentDetail, TemplateOut, UserTemplateOut } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

// Une icone specifique par modele: plus parlant qu'une seule icone
// generique repetee sur les 16 cartes, chacune reflete concretement
// le role du modele (ex: une fusee pour un sprint, une poignee de main
// pour une proposition commerciale...).
const TEMPLATE_ICONS: Record<string, LucideIcon> = {
  "meeting-notes": Presentation,
  "sprint-review": Rocket,
  "research-paper": GraduationCap,
  "professional-resume": UserCircle,
  "cover-letter": Mail,
  "business-proposal": Handshake,
  "api-documentation": Terminal,
  "case-study": TrendingUp,
  "product-requirements": ClipboardList,
  "weekly-status-report": CalendarCheck,
  "job-posting": Briefcase,
  "performance-review": Award,
  "blog-post-outline": PenTool,
  "press-release": Megaphone,
  "literature-review": BookOpen,
  "sprint-retrospective": RotateCcw,
};

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  Business: Briefcase,
  Technical: FileText,
  Research: BookOpen,
  HR: Users,
  Marketing: Megaphone,
  Custom: Star,
};

function templateIcon(id: string, category: string): LucideIcon {
  return TEMPLATE_ICONS[id] ?? CATEGORY_ICONS[category] ?? FileText;
}

function categoryIcon(category: string): LucideIcon {
  return CATEGORY_ICONS[category] ?? FileText;
}

// Un exemple pertinent par modele plutot qu'un seul placeholder generique
// repete partout ("Q3 budget review" n'a aucun sens pour un CV ou une
// revue de litterature).
const TEMPLATE_PLACEHOLDERS: Record<string, string> = {
  "meeting-notes": "e.g. Weekly sync with the design team about the new onboarding flow",
  "sprint-review": "e.g. Sprint 14 — shipped the new checkout flow, onboarding redesign still in progress",
  "research-paper": "e.g. A study on the effects of remote work on team productivity",
  "professional-resume": "e.g. Senior backend engineer with 5 years of experience, looking for a lead role",
  "cover-letter": "e.g. Applying for a Product Manager role at a fintech startup",
  "business-proposal": "e.g. Proposing a 3-month brand redesign project for a retail client",
  "api-documentation": "e.g. POST /api/users/invite endpoint that sends an invitation email",
  "case-study": "e.g. How Acme Corp cut onboarding time by 40% using our platform",
  "product-requirements": "e.g. A feature that lets users export their documents to PDF or Markdown",
  "weekly-status-report": "e.g. Marketing team's progress on the Q3 product launch campaign",
  "job-posting": "e.g. Remote Senior Backend Engineer role, Python/FastAPI, fintech startup",
  "performance-review": "e.g. Mid-year review for an engineer who led the API migration project",
  "blog-post-outline": "e.g. 5 mistakes startups make when hiring their first engineer",
  "press-release": "e.g. Company launches an AI-powered writing assistant for teams",
  "literature-review": "e.g. Recent research on how AI writing tools affect student learning",
  "sprint-retrospective": "e.g. Sprint 14 — deployment issues slowed us down, pairing sessions worked well",
};

function templatePlaceholder(id: string): string {
  return TEMPLATE_PLACEHOLDERS[id] ?? "e.g. What should this document actually be about?";
}

/** Bouton + petit formulaire inline pour generer le contenu du modele via
 * l'IA a partir d'un contexte donne par l'utilisateur, au lieu de la
 * structure vide avec des [placeholders]. */
function GenerateWithAI({
  disabled,
  placeholder,
  onGenerate,
}: {
  disabled: boolean;
  placeholder?: string;
  onGenerate: (context: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [context, setContext] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (!context.trim()) return;
    setIsGenerating(true);
    setError(null);
    try {
      await onGenerate(context.trim());
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) {
        setError("Needs a Groq API key configured on the backend to generate content.");
      } else {
        setError("Something went wrong. Try again.");
      }
    } finally {
      setIsGenerating(false);
    }
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        disabled={disabled}
        className="mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-m border border-diamond-deep py-1.5 text-[12px] font-semibold text-diamond-deep hover:bg-diamond-tint disabled:opacity-50"
      >
        <Sparkles size={12} /> Generate with AI
      </button>
    );
  }

  return (
    <div className="mt-1.5">
      <textarea
        value={context}
        onChange={(e) => setContext(e.target.value)}
        placeholder={placeholder ?? "What should this document actually be about?"}
        rows={2}
        className="mb-1.5 w-full resize-none rounded-m border border-line-strong px-2.5 py-2 text-[12px] outline-none focus:border-diamond-deep"
      />
      {error && <p className="mb-1.5 text-[11px] text-flag">{error}</p>}
      <div className="flex gap-1.5">
        <button
          onClick={() => {
            setOpen(false);
            setError(null);
          }}
          className="flex-1 rounded-m border border-line-strong py-1.5 text-[12px] font-semibold text-ink-soft"
        >
          Cancel
        </button>
        <button
          onClick={handleGenerate}
          disabled={isGenerating || !context.trim()}
          className="flex-1 rounded-m bg-diamond-deep py-1.5 text-[12px] font-semibold text-white disabled:opacity-50"
        >
          {isGenerating ? "Generating…" : "Generate"}
        </button>
      </div>
    </div>
  );
}

export default function TemplatesPage() {
  const { token } = useAuth();
  const router = useRouter();
  const [templates, setTemplates] = useState<TemplateOut[] | null>(null);
  const [myTemplates, setMyTemplates] = useState<UserTemplateOut[] | null>(null);
  const [activeCategory, setActiveCategory] = useState("All");
  const [creatingId, setCreatingId] = useState<string | null>(null);

  const refreshMyTemplates = () => {
    if (!token) return;
    api.listMyTemplates(token).then(setMyTemplates);
  };

  useEffect(() => {
    if (!token) return;
    api.listTemplates(token).then(setTemplates);
    refreshMyTemplates();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const categories = [
    "All",
    ...Array.from(new Set(templates?.map((t) => t.category) ?? [])),
    ...(myTemplates && myTemplates.length > 0 ? ["Custom"] : []),
  ];

  const filteredBuiltIn =
    activeCategory === "All" || activeCategory !== "Custom"
      ? templates?.filter((t) => activeCategory === "All" || t.category === activeCategory)
      : [];
  const showCustom = activeCategory === "All" || activeCategory === "Custom";

  const goToDocument = (doc: DocumentDetail) => router.push(`/editor/${doc.id}`);

  const handleUse = async (templateId: string) => {
    if (!token) return;
    setCreatingId(templateId);
    try {
      goToDocument(await api.useTemplate(token, templateId));
    } finally {
      setCreatingId(null);
    }
  };

  const handleUseCustom = async (id: number) => {
    if (!token) return;
    const key = `custom-${id}`;
    setCreatingId(key);
    try {
      goToDocument(await api.useMyTemplate(token, id));
    } finally {
      setCreatingId(null);
    }
  };

  const handleGenerate = async (templateId: string, context: string) => {
    if (!token) return;
    goToDocument(await api.generateFromTemplate(token, templateId, context));
  };

  const handleGenerateCustom = async (id: number, context: string) => {
    if (!token) return;
    goToDocument(await api.generateFromMyTemplate(token, id, context));
  };

  const handleDeleteCustom = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!token) return;
    if (!window.confirm("Delete this custom template? This can't be undone.")) return;
    await api.deleteMyTemplate(token, id);
    refreshMyTemplates();
  };

  const totalCount = (templates?.length ?? 0) + (myTemplates?.length ?? 0);

  return (
    <div>
      <header className="border-b border-line px-7 py-3.5">
        <h1 className="text-xl font-semibold">Templates</h1>
        <p className="font-mono text-[12.5px] text-ink-faint">
          {templates ? `${totalCount} template${totalCount === 1 ? "" : "s"}` : "Loading…"}
        </p>
      </header>

      <div className="p-7">
        <div className="mb-5 flex items-center gap-1 border-b border-line">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`border-b-2 px-3.5 pb-2.5 text-[13.5px] font-medium transition-colors ${
                activeCategory === cat
                  ? "border-diamond-deep text-ink"
                  : "border-transparent text-ink-faint hover:text-ink-soft"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-4 gap-4">
          {showCustom &&
            myTemplates?.map((t) => {
              const Icon = categoryIcon("Custom");
              const key = `custom-${t.id}`;
              return (
                <div
                  key={key}
                  className="flex flex-col rounded-l border border-line-strong bg-white p-4 shadow-sm"
                >
                  <div className="mb-3 flex h-24 items-center justify-center rounded-m bg-gradient-to-br from-diamond-tint to-teal-tint">
                    <Icon size={30} strokeWidth={1.75} className="text-diamond-deep" />
                  </div>
                  <div className="mb-1 flex items-center justify-between">
                    <h4 className="text-[14px] font-semibold">{t.title}</h4>
                    <button
                      onClick={(e) => handleDeleteCustom(t.id, e)}
                      title="Delete this custom template"
                      className="shrink-0 text-ink-faint hover:text-flag"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <span className="mb-2 font-mono text-[10.5px] uppercase tracking-wide text-diamond-deep">
                    Your template
                  </span>
                  <p className="mb-4 flex-1 text-[12.5px] leading-relaxed text-ink-soft">
                    {t.description || "No description."}
                  </p>
                  <button
                    onClick={() => handleUseCustom(t.id)}
                    disabled={creatingId !== null}
                    className="rounded-m bg-ink py-2 text-[13px] font-semibold text-white disabled:opacity-50"
                  >
                    {creatingId === key ? "Creating…" : "Use this template"}
                  </button>
                  <GenerateWithAI
                    disabled={creatingId !== null}
                    placeholder={t.description ? `e.g. ${t.description}` : undefined}
                    onGenerate={(context) => handleGenerateCustom(t.id, context)}
                  />
                </div>
              );
            })}

          {filteredBuiltIn?.map((t) => {
            const Icon = templateIcon(t.id, t.category);
            return (
              <div key={t.id} className="flex flex-col rounded-l border border-line bg-white p-4 shadow-sm">
                <div className="mb-3 flex h-24 items-center justify-center rounded-m bg-gradient-to-br from-diamond-tint to-teal-tint">
                  <Icon size={30} strokeWidth={1.75} className="text-diamond-deep" />
                </div>
                <h4 className="mb-1 text-[14px] font-semibold">{t.title}</h4>
                <span className="mb-2 font-mono text-[10.5px] uppercase tracking-wide text-ink-faint">
                  {t.category}
                </span>
                <p className="mb-4 flex-1 text-[12.5px] leading-relaxed text-ink-soft">{t.description}</p>
                <button
                  onClick={() => handleUse(t.id)}
                  disabled={creatingId !== null}
                  className="rounded-m bg-ink py-2 text-[13px] font-semibold text-white disabled:opacity-50"
                >
                  {creatingId === t.id ? "Creating…" : "Use this template"}
                </button>
                <GenerateWithAI
                  disabled={creatingId !== null}
                  placeholder={templatePlaceholder(t.id)}
                  onGenerate={(context) => handleGenerate(t.id, context)}
                />
              </div>
            );
          })}
        </div>

        {templates?.length === 0 && (myTemplates?.length ?? 0) === 0 && (
          <p className="text-sm text-ink-faint">No templates available.</p>
        )}
      </div>
    </div>
  );
}
