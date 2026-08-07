"use client";

import { BookmarkPlus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";

const CATEGORIES = ["Custom", "Business", "Technical", "Research", "HR", "Marketing"];

interface SaveTemplateMenuProps {
  token: string | null;
  documentId: number;
}

export function SaveTemplateMenu({ token, documentId }: SaveTemplateMenuProps) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Custom");
  const [description, setDescription] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSave = async () => {
    if (!token || !title.trim()) return;
    setIsSaving(true);
    try {
      await api.createMyTemplate(token, {
        title: title.trim(),
        category,
        description: description.trim(),
        document_id: documentId,
      });
      setSaved(true);
      setTimeout(() => {
        setOpen(false);
        setSaved(false);
        setTitle("");
        setDescription("");
        setCategory("Custom");
      }, 1200);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        title="Save as a reusable template"
        className="flex items-center gap-1.5 rounded-m border border-line-strong px-3.5 py-2 text-sm font-semibold text-ink-soft hover:bg-paper-sunken"
      >
        <BookmarkPlus size={14} /> Save as Template
      </button>

      {open && (
        <div className="absolute right-0 top-[calc(100%+6px)] z-20 w-80 rounded-m border border-line bg-paper p-4 shadow-lg">
          {saved ? (
            <p className="py-2 text-center text-[13px] font-semibold text-teal-deep">
              Saved — find it under Templates.
            </p>
          ) : (
            <>
              <p className="mb-3 text-[13px] text-ink-soft">
                Save this document's current content as a reusable template. Editing it later won't
                change the saved template.
              </p>
              <label className="mb-1 block text-[11.5px] font-semibold text-ink-faint">Title</label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. My Weekly Report"
                className="mb-2.5 w-full rounded-m border border-line-strong px-2.5 py-2 text-[13px] outline-none focus:border-diamond-deep"
              />
              <label className="mb-1 block text-[11.5px] font-semibold text-ink-faint">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mb-2.5 w-full rounded-m border border-line-strong bg-paper px-2.5 py-2 text-[13px] outline-none focus:border-diamond-deep"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <label className="mb-1 block text-[11.5px] font-semibold text-ink-faint">
                Description (optional)
              </label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What is this template for?"
                className="mb-3 w-full rounded-m border border-line-strong px-2.5 py-2 text-[13px] outline-none focus:border-diamond-deep"
              />
              <button
                onClick={handleSave}
                disabled={isSaving || !title.trim()}
                className="w-full rounded-m bg-ink py-2 text-[13px] font-semibold text-white disabled:opacity-50"
              >
                {isSaving ? "Saving…" : "Save Template"}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
