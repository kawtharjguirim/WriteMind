"use client";

import type { Editor } from "@tiptap/react";
import { ArrowLeft, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { EditorSidePanel } from "@/components/EditorSidePanel";
import { ExportMenu } from "@/components/ExportMenu";
import { RichTextEditor } from "@/components/RichTextEditor";
import { SaveTemplateMenu } from "@/components/SaveTemplateMenu";
import { ShareMenu } from "@/components/ShareMenu";
import { api, DocumentDetail } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

type SaveState = "idle" | "saving" | "saved" | "error";

const AUTOSAVE_DELAY_MS = 1200;

export default function DocumentEditorPage() {
  const { token } = useAuth();
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const documentId = Number(params.id);

  const [doc, setDoc] = useState<DocumentDetail | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [selectedText, setSelectedText] = useState("");
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [editorInstance, setEditorInstance] = useState<Editor | null>(null);
  const [shareToken, setShareToken] = useState<string | null>(null);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isFirstLoad = useRef(true);

  useEffect(() => {
    if (!token || Number.isNaN(documentId)) return;
    api.getDocument(token, documentId).then((data) => {
      setDoc(data);
      setTitle(data.title);
      setContent(data.content);
      setShareToken(data.share_token);
      isFirstLoad.current = true;
    });
  }, [token, documentId]);

  const save = useCallback(
    async (nextTitle: string, nextContent: string) => {
      if (!token) return;
      setSaveState("saving");
      try {
        const updated = await api.updateDocument(token, documentId, {
          title: nextTitle,
          content: nextContent,
        });
        setDoc(updated);
        setSaveState("saved");
      } catch {
        setSaveState("error");
      }
    },
    [token, documentId],
  );

  // Autosave: debounce title/content changes, skip the very first load
  useEffect(() => {
    if (isFirstLoad.current) {
      isFirstLoad.current = false;
      return;
    }
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => save(title, content), AUTOSAVE_DELAY_MS);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, content]);

  const handleDelete = async () => {
    if (!token) return;
    if (!window.confirm("Delete this document? This can't be undone.")) return;
    await api.deleteDocument(token, documentId);
    router.push("/editor");
  };

  const statusDotColor =
    saveState === "saving" ? "bg-diamond" : saveState === "error" ? "bg-flag" : "bg-teal";

  const statusLabel =
    saveState === "saving"
      ? "Saving…"
      : saveState === "saved"
        ? "Saved"
        : saveState === "error"
          ? "Couldn't save"
          : "";

  return (
    <div className="flex h-screen flex-col">
      <header className="flex items-center justify-between border-b border-line px-7 py-3.5">
        <div className="flex items-center gap-3">
          <Link href="/editor" className="text-ink-faint hover:text-ink">
            <ArrowLeft size={18} />
          </Link>
          <div>
            <h1 className="text-xl font-semibold">{doc?.title || "Loading…"}</h1>
            {statusLabel && (
              <p className="flex items-center gap-1.5 font-mono text-[12px] text-ink-faint">
                <span className={`h-1.5 w-1.5 rounded-full ${statusDotColor}`} />
                {statusLabel}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <ShareMenu
            token={token}
            documentId={documentId}
            shareToken={shareToken}
            onShareTokenChange={setShareToken}
          />
          <ExportMenu title={title} html={content} editor={editorInstance} />
          <SaveTemplateMenu token={token} documentId={documentId} />
          <button
            onClick={handleDelete}
            className="flex items-center gap-1.5 rounded-m border border-line-strong px-3.5 py-2 text-sm font-semibold text-flag"
          >
            <Trash2 size={14} /> Delete
          </button>
        </div>
      </header>

      <div className="grid flex-1 grid-cols-[1fr_320px] overflow-hidden">
        <div className="flex flex-col overflow-hidden border-r border-line">
          <div className="border-b border-line px-8 pb-2 pt-6">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Untitled document"
              className="mb-2 w-full border-none font-display text-3xl font-medium outline-none placeholder:text-ink-faint"
            />
          </div>
          <div className="flex-1 overflow-hidden">
            <RichTextEditor
              content={content}
              onChange={setContent}
              onSelectionText={setSelectedText}
              editorRef={setEditorInstance}
            />
          </div>
        </div>

        <EditorSidePanel
          editor={editorInstance}
          token={token}
          selectedText={selectedText}
          documentId={documentId}
          doc={doc}
        />
      </div>
    </div>
  );
}
