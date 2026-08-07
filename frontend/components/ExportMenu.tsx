"use client";

import type { Editor } from "@tiptap/react";
import { Download, FileCode, FileText, FileType } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { exportAsMarkdown, exportAsPdf, exportAsTxt } from "@/lib/export";

interface ExportMenuProps {
  title: string;
  html: string;
  editor: Editor | null;
}

export function ExportMenu({ title, html, editor }: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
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

  const docTitle = title || "Untitled document";

  const handleTxt = () => {
    exportAsTxt(docTitle, editor?.getText({ blockSeparator: "\n\n" }) ?? "");
    setOpen(false);
  };

  const handleMarkdown = () => {
    exportAsMarkdown(docTitle, html);
    setOpen(false);
  };

  const handlePdf = async () => {
    setIsExportingPdf(true);
    try {
      await exportAsPdf(docTitle, html);
    } finally {
      setIsExportingPdf(false);
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 rounded-m border border-line-strong px-3.5 py-2 text-sm font-semibold text-ink-soft hover:bg-paper-sunken"
      >
        <Download size={14} /> Export
      </button>

      {open && (
        <div className="absolute right-0 top-[calc(100%+6px)] z-20 w-48 overflow-hidden rounded-m border border-line bg-paper shadow-lg">
          <button
            onClick={handlePdf}
            disabled={isExportingPdf}
            className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13px] font-medium hover:bg-paper-sunken disabled:opacity-50"
          >
            <FileType size={15} className="text-flag" />
            {isExportingPdf ? "Generating…" : "Export as PDF"}
          </button>
          <button
            onClick={handleMarkdown}
            className="flex w-full items-center gap-2.5 border-t border-line px-3.5 py-2.5 text-left text-[13px] font-medium hover:bg-paper-sunken"
          >
            <FileCode size={15} className="text-diamond-deep" />
            Export as Markdown
          </button>
          <button
            onClick={handleTxt}
            className="flex w-full items-center gap-2.5 border-t border-line px-3.5 py-2.5 text-left text-[13px] font-medium hover:bg-paper-sunken"
          >
            <FileText size={15} className="text-teal-deep" />
            Export as .txt
          </button>
        </div>
      )}
    </div>
  );
}
