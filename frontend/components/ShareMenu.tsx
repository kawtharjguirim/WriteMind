"use client";

import { Check, Copy, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";

interface ShareMenuProps {
  token: string | null;
  documentId: number;
  shareToken: string | null;
  onShareTokenChange: (token: string | null) => void;
}

export function ShareMenu({ token, documentId, shareToken, onShareTokenChange }: ShareMenuProps) {
  const [open, setOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [copied, setCopied] = useState(false);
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

  const shareUrl = shareToken ? `${window.location.origin}/share/${shareToken}` : null;

  const handleCreateLink = async () => {
    if (!token) return;
    setIsLoading(true);
    try {
      const { share_token } = await api.shareDocument(token, documentId);
      onShareTokenChange(share_token);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRevoke = async () => {
    if (!token) return;
    setIsLoading(true);
    try {
      await api.unshareDocument(token, documentId);
      onShareTokenChange(null);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = () => {
    if (!shareUrl) return;
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 rounded-m border border-line-strong px-3.5 py-2 text-sm font-semibold text-ink-soft hover:bg-paper-sunken"
      >
        <Share2 size={14} /> Share
      </button>

      {open && (
        <div className="absolute right-0 top-[calc(100%+6px)] z-20 w-80 rounded-m border border-line bg-paper p-4 shadow-lg">
          {!shareToken ? (
            <>
              <p className="mb-3 text-[13px] text-ink-soft">
                Create a public read-only link — anyone with it can view this document, no account
                needed. No editing.
              </p>
              <button
                onClick={handleCreateLink}
                disabled={isLoading}
                className="w-full rounded-m bg-ink py-2 text-[13px] font-semibold text-white disabled:opacity-50"
              >
                {isLoading ? "Creating…" : "Create share link"}
              </button>
            </>
          ) : (
            <>
              <p className="mb-2 text-[12px] font-semibold text-ink-soft">Anyone with this link can view</p>
              <div className="mb-3 flex items-center gap-1.5">
                <input
                  readOnly
                  value={shareUrl ?? ""}
                  onFocus={(e) => e.currentTarget.select()}
                  className="flex-1 truncate rounded-m border border-line-strong bg-paper-sunken px-2.5 py-2 text-[12px] text-ink-soft outline-none"
                />
                <button
                  onClick={handleCopy}
                  title="Copy link"
                  className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-m border border-line-strong hover:bg-paper-sunken"
                >
                  {copied ? <Check size={14} className="text-teal-deep" /> : <Copy size={14} />}
                </button>
              </div>
              <button
                onClick={handleRevoke}
                disabled={isLoading}
                className="w-full rounded-m border border-line-strong py-2 text-[13px] font-semibold text-flag hover:bg-flag-tint disabled:opacity-50"
              >
                {isLoading ? "…" : "Stop sharing"}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
