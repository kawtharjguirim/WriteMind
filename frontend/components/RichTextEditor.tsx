"use client";

import CharacterCount from "@tiptap/extension-character-count";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import { Mathematics } from "@tiptap/extension-mathematics";
import Placeholder from "@tiptap/extension-placeholder";
import { TableKit } from "@tiptap/extension-table";
import Underline from "@tiptap/extension-underline";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  Bold,
  Code,
  Image as ImageIcon,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Quote,
  Redo,
  Sigma,
  Table as TableIcon,
  Underline as UnderlineIcon,
  Undo,
} from "lucide-react";
import { useEffect, useState } from "react";
import "katex/dist/katex.min.css";

interface RichTextEditorProps {
  content: string;
  onChange: (html: string) => void;
  onSelectionText: (text: string) => void;
  editorRef?: (editor: Editor | null) => void;
}

const BLOCK_TYPES = [
  { value: "paragraph", label: "Paragraph" },
  { value: "h1", label: "Heading 1" },
  { value: "h2", label: "Heading 2" },
  { value: "h3", label: "Heading 3" },
  { value: "blockquote", label: "Quote" },
  { value: "codeBlock", label: "Code block" },
];

function ToolbarButton({
  onClick,
  active,
  disabled,
  title,
  children,
}: {
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`flex h-[32px] w-[32px] items-center justify-center rounded-m transition-colors disabled:opacity-30 ${
        active ? "bg-diamond-tint text-diamond-deep" : "text-ink-soft hover:bg-paper-sunken hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}

function currentBlockType(editor: Editor): string {
  if (editor.isActive("heading", { level: 1 })) return "h1";
  if (editor.isActive("heading", { level: 2 })) return "h2";
  if (editor.isActive("heading", { level: 3 })) return "h3";
  if (editor.isActive("blockquote")) return "blockquote";
  if (editor.isActive("codeBlock")) return "codeBlock";
  return "paragraph";
}

function applyBlockType(editor: Editor, value: string) {
  const chain = editor.chain().focus();
  switch (value) {
    case "h1":
      chain.setHeading({ level: 1 }).run();
      break;
    case "h2":
      chain.setHeading({ level: 2 }).run();
      break;
    case "h3":
      chain.setHeading({ level: 3 }).run();
      break;
    case "blockquote":
      chain.setBlockquote().run();
      break;
    case "codeBlock":
      chain.setCodeBlock().run();
      break;
    default:
      chain.setParagraph().run();
  }
}

export function RichTextEditor({ content, onChange, onSelectionText, editorRef }: RichTextEditorProps) {
  const [, forceRerender] = useState(0);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: false, underline: false }),
      Underline,
      Link.configure({ openOnClick: false, autolink: true }),
      Image,
      TableKit.configure({ table: { resizable: true } }),
      Mathematics,
      Placeholder.configure({ placeholder: "Start writing, or paste in a draft to work on…" }),
      CharacterCount,
    ],
    content,
    editorProps: {
      attributes: {
        class:
          "prose-editor font-display text-[16.5px] leading-[1.85] text-ink-soft outline-none min-h-[50vh]",
      },
    },
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
    onSelectionUpdate: ({ editor }) => {
      const { from, to } = editor.state.selection;
      onSelectionText(from === to ? "" : editor.state.doc.textBetween(from, to, " "));
      forceRerender((n) => n + 1); // pour rafraichir l'etat actif des boutons de la barre d'outils
    },
  });

  useEffect(() => {
    if (editorRef) editorRef(editor);
    return () => {
      if (editorRef) editorRef(null);
    };
  }, [editor, editorRef]);

  useEffect(() => {
    if (editor && content !== editor.getHTML()) {
      editor.commands.setContent(content, { emitUpdate: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [content, editor]);

  if (!editor) return null;

  const wordCount = editor.storage.characterCount?.words() ?? 0;

  const insertImage = () => {
    const url = window.prompt("Image URL");
    if (url) editor.chain().focus().setImage({ src: url }).run();
  };

  const insertTable = () => {
    editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
  };

  const insertMath = () => {
    const latex = window.prompt("LaTeX expression (e.g. E = mc^2)");
    if (latex) editor.chain().focus().insertContent(`$${latex}$`).run();
  };

  const toggleLink = () => {
    if (editor.isActive("link")) {
      editor.chain().focus().unsetLink().run();
      return;
    }
    const url = window.prompt("URL");
    if (url) editor.chain().focus().setLink({ href: url }).run();
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-1 border-b border-line bg-paper px-4 py-2.5">
        <div className="flex items-center gap-0.5 rounded-l border border-line bg-paper-sunken/60 p-0.5">
          <ToolbarButton title="Bold (Ctrl+B)" active={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()}>
            <Bold size={15} />
          </ToolbarButton>
          <ToolbarButton title="Italic (Ctrl+I)" active={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()}>
            <Italic size={15} />
          </ToolbarButton>
          <ToolbarButton title="Underline (Ctrl+U)" active={editor.isActive("underline")} onClick={() => editor.chain().focus().toggleUnderline().run()}>
            <UnderlineIcon size={15} />
          </ToolbarButton>
        </div>

        <select
          value={currentBlockType(editor)}
          onChange={(e) => applyBlockType(editor, e.target.value)}
          className="ml-1 rounded-m border border-line-strong bg-paper px-2.5 py-1.5 text-[12.5px] font-medium text-ink-soft outline-none focus:border-diamond-deep"
        >
          {BLOCK_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>

        <div className="mx-1 h-6 w-px bg-line" />

        <div className="flex items-center gap-0.5">
          <ToolbarButton title="Bullet list" active={editor.isActive("bulletList")} onClick={() => editor.chain().focus().toggleBulletList().run()}>
            <List size={15} />
          </ToolbarButton>
          <ToolbarButton title="Numbered list" active={editor.isActive("orderedList")} onClick={() => editor.chain().focus().toggleOrderedList().run()}>
            <ListOrdered size={15} />
          </ToolbarButton>
          <ToolbarButton title="Quote" active={editor.isActive("blockquote")} onClick={() => editor.chain().focus().toggleBlockquote().run()}>
            <Quote size={15} />
          </ToolbarButton>
          <ToolbarButton title="Code block" active={editor.isActive("codeBlock")} onClick={() => editor.chain().focus().toggleCodeBlock().run()}>
            <Code size={15} />
          </ToolbarButton>
          <ToolbarButton title="Link" active={editor.isActive("link")} onClick={toggleLink}>
            <LinkIcon size={15} />
          </ToolbarButton>
        </div>

        <div className="mx-1 h-6 w-px bg-line" />

        <div className="flex items-center gap-0.5">
          <ToolbarButton title="Insert image" onClick={insertImage}>
            <ImageIcon size={15} />
          </ToolbarButton>
          <ToolbarButton title="Insert table" onClick={insertTable}>
            <TableIcon size={15} />
          </ToolbarButton>
          <ToolbarButton title="Insert LaTeX formula" onClick={insertMath}>
            <Sigma size={15} />
          </ToolbarButton>
        </div>

        <div className="mx-1 h-6 w-px bg-line" />

        <div className="ml-auto flex items-center gap-0.5">
          <ToolbarButton title="Undo (Ctrl+Z)" onClick={() => editor.chain().focus().undo().run()} disabled={!editor.can().undo()}>
            <Undo size={15} />
          </ToolbarButton>
          <ToolbarButton title="Redo (Ctrl+Shift+Z)" onClick={() => editor.chain().focus().redo().run()} disabled={!editor.can().redo()}>
            <Redo size={15} />
          </ToolbarButton>
        </div>
      </div>

      <div className="scrollbar-thin flex-1 overflow-y-auto px-8 py-6" onClick={() => editor.chain().focus().run()}>
        <EditorContent editor={editor} />
      </div>

      <div className="flex gap-4 border-t border-line px-4 py-2 font-mono text-[11px] text-ink-faint">
        <span>{wordCount} words</span>
        <span>{Math.max(1, Math.round(wordCount / 200))} min read</span>
      </div>
    </div>
  );
}
