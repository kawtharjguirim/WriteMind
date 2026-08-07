"use client";

import { Plus, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { DocumentRow } from "@/components/DocumentRow";
import { api, DocumentListItem } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

export default function EditorListPage() {
  const { token } = useAuth();
  const router = useRouter();
  const [documents, setDocuments] = useState<DocumentListItem[] | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [query, setQuery] = useState("");

  const refresh = () => {
    if (!token) return;
    api.listDocuments(token).then(setDocuments);
  };

  useEffect(refresh, [token]);

  const handleCreate = async () => {
    if (!token) return;
    setIsCreating(true);
    try {
      const doc = await api.createDocument(token);
      router.push(`/editor/${doc.id}`);
    } finally {
      setIsCreating(false);
    }
  };

  const handleRename = async (id: number, title: string) => {
    if (!token) return;
    await api.updateDocument(token, id, { title });
    refresh();
  };

  const handleDelete = async (id: number) => {
    if (!token) return;
    await api.deleteDocument(token, id);
    refresh();
  };

  const filteredDocuments = documents?.filter((d) =>
    d.title.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <div>
      <header className="flex items-center justify-between border-b border-line px-7 py-3.5">
        <div>
          <h1 className="text-xl font-semibold">Editor</h1>
          <p className="font-mono text-[12.5px] text-ink-faint">
            {documents ? `${documents.length} document${documents.length === 1 ? "" : "s"}` : "Loading…"}
          </p>
        </div>
        <button
          onClick={handleCreate}
          disabled={isCreating}
          className="flex items-center gap-1.5 rounded-m bg-ink px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          <Plus size={15} /> New document
        </button>
      </header>

      <div className="mx-auto max-w-[900px] p-7">
        <div className="mb-4 flex items-center gap-2 rounded-m border border-line bg-paper px-3 py-2.5 focus-within:border-diamond-deep">
          <Search size={15} className="shrink-0 text-ink-faint" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search your documents…"
            className="w-full bg-transparent text-[13.5px] outline-none placeholder:text-ink-faint"
          />
          {query && (
            <button onClick={() => setQuery("")} className="shrink-0 text-ink-faint hover:text-ink">
              <X size={14} />
            </button>
          )}
        </div>

        <div className="rounded-l border border-line bg-paper shadow-sm">
          {documents === null && <p className="p-5 text-sm text-ink-faint">Loading documents…</p>}
          {documents?.length === 0 && (
            <p className="p-5 text-sm text-ink-faint">
              No documents yet — create your first one to start writing.
            </p>
          )}
          {documents && documents.length > 0 && filteredDocuments?.length === 0 && (
            <p className="p-5 text-sm text-ink-faint">No documents match "{query}".</p>
          )}
          {filteredDocuments?.map((doc) => (
            <DocumentRow key={doc.id} doc={doc} onRename={handleRename} onDelete={handleDelete} />
          ))}
        </div>
      </div>
    </div>
  );
}
