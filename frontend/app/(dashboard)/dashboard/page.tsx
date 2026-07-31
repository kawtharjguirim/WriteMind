"use client";

import {
  Briefcase,
  BookOpen,
  FileText,
  Megaphone,
  Star,
  Trash2,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, TemplateOut, UserTemplateOut } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  Business: Briefcase,
  Technical: FileText,
  Research: BookOpen,
  HR: Users,
  Marketing: Megaphone,
  Custom: Star,
};

function categoryIcon(category: string): LucideIcon {
  return CATEGORY_ICONS[category] ?? FileText;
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

  const handleUse = async (templateId: string) => {
    if (!token) return;
    setCreatingId(templateId);
    try {
      const doc = await api.useTemplate(token, templateId);
      router.push(`/editor/${doc.id}`);
    } finally {
      setCreatingId(null);
    }
  };

  const handleUseCustom = async (id: number) => {
    if (!token) return;
    const key = `custom-${id}`;
    setCreatingId(key);
    try {
      const doc = await api.useMyTemplate(token, id);
      router.push(`/editor/${doc.id}`);
    } finally {
      setCreatingId(null);
    }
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
                  <div className="mb-3 flex h-24 items-center justify-center rounded-m bg-diamond-tint">
                    <Icon size={26} className="text-diamond-deep" />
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
                </div>
              );
            })}

          {filteredBuiltIn?.map((t) => {
            const Icon = categoryIcon(t.category);
            return (
              <div key={t.id} className="flex flex-col rounded-l border border-line bg-white p-4 shadow-sm">
                <div className="mb-3 flex h-24 items-center justify-center rounded-m bg-paper-sunken">
                  <Icon size={26} className="text-diamond-deep" />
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
