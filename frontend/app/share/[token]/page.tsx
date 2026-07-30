"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";

interface PublicDoc {
  title: string;
  content: string;
  updated_at: string;
}

export default function SharedDocumentPage() {
  const params = useParams<{ token: string }>();
  const [doc, setDoc] = useState<PublicDoc | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getPublicDocument(params.token)
      .then(setDoc)
      .catch((err) => {
        setError(err instanceof ApiError && err.status === 404 ? "not_found" : "error");
      });
  }, [params.token]);

  if (error) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-paper-sunken px-4 text-center">
        <div className="flex items-center gap-2">
          <div className="h-6 w-6 rounded-md bg-gradient-to-br from-diamond to-teal" />
          <span className="font-display text-lg font-semibold">WriteMind AI</span>
        </div>
        <p className="text-ink-faint">
          {error === "not_found"
            ? "This link is no longer valid — the document may have been unshared."
            : "Couldn't load this document. Try again in a moment."}
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-paper-sunken px-4 py-10">
      <div className="mx-auto max-w-[760px] rounded-l border border-line bg-white p-10 shadow-sm">
        <div className="mb-6 flex items-center gap-2 border-b border-line pb-5">
          <div className="h-5 w-5 rounded-md bg-gradient-to-br from-diamond to-teal" />
          <span className="font-display text-[14px] font-semibold">WriteMind AI</span>
          <span className="ml-auto font-mono text-[11px] text-ink-faint">Read-only shared view</span>
        </div>

        {!doc ? (
          <p className="text-ink-faint">Loading…</p>
        ) : (
          <>
            <h1 className="mb-4 font-display text-3xl font-medium">{doc.title || "Untitled document"}</h1>
            <div
              className="prose-editor font-display text-[16.5px] leading-[1.85] text-ink-soft"
              dangerouslySetInnerHTML={{ __html: doc.content }}
            />
          </>
        )}
      </div>
    </main>
  );
}
