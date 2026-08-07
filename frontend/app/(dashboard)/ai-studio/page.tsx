"use client";

import { Plus, Workflow as WorkflowIcon, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, WorkflowListItem } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

export default function AiStudioPage() {
  const { token } = useAuth();
  const [workflows, setWorkflows] = useState<WorkflowListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [enabled, setEnabled] = useState(true);

  const load = () => {
    if (!token) return;
    api
      .listWorkflows(token)
      .then(setWorkflows)
      .finally(() => setLoading(false));
  };

  useEffect(load, [token]);

  useEffect(() => {
    api.workflowsEnabled().then((r) => setEnabled(r.enabled)).catch(() => {});
  }, []);

  const handleCreate = async () => {
    if (!token) return;
    setCreating(true);
    try {
      const workflow = await api.createWorkflow(token, {
        name: "Untitled workflow",
        description: "",
        nodes: [
          {
            id: "start",
            type: "block",
            position: { x: 60, y: 160 },
            data: { blockType: "start", config: {} },
          },
        ],
        edges: [],
      });
      window.location.href = `/ai-studio/${workflow.id}`;
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!token) return;
    if (!confirm("Delete this workflow? This can't be undone.")) return;
    await api.deleteWorkflow(token, id);
    setWorkflows((prev) => prev.filter((w) => w.id !== id));
  };

  return (
    <div>
      <header className="flex items-center justify-between border-b border-line px-7 py-3.5">
        <div>
          <h1 className="text-xl font-semibold">AI Studio</h1>
          <p className="font-mono text-[12.5px] text-ink-faint">Build multi-step AI workflows</p>
        </div>
        <button
          onClick={handleCreate}
          disabled={creating}
          className="flex items-center gap-1.5 rounded-m bg-ink px-4 py-2.5 text-sm font-semibold text-paper disabled:opacity-50"
        >
          <Plus size={15} />
          New workflow
        </button>
      </header>

      <div className="mx-auto max-w-[900px] p-7">
        {!enabled && (
          <div className="mb-5 rounded-l border border-flag/30 bg-flag-tint px-4 py-3 text-[13px] text-flag">
            AI Studio isn't fully configured on the server yet (Redis/Celery not reachable) — you can build
            workflows, but running them will fail until it's set up.
          </div>
        )}

        {loading ? (
          <p className="text-[13px] text-ink-faint">Loading…</p>
        ) : workflows.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-l border border-dashed border-line-strong py-16 text-center">
            <WorkflowIcon size={28} className="text-ink-faint" />
            <div>
              <p className="text-[14px] font-medium">No workflows yet</p>
              <p className="mt-1 text-[12.5px] text-ink-faint">
                Chain blocks like Writer, Humanizer, and Translator into a workflow you can run in one click.
              </p>
            </div>
            <button
              onClick={handleCreate}
              disabled={creating}
              className="mt-2 rounded-m bg-ink px-4 py-2.5 text-sm font-semibold text-paper disabled:opacity-50"
            >
              Create your first workflow
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {workflows.map((w) => (
              <Link
                key={w.id}
                href={`/ai-studio/${w.id}`}
                className="group flex flex-col rounded-l border border-line bg-paper p-5 shadow-sm hover:border-diamond-deep"
              >
                <div className="flex items-start justify-between">
                  <h3 className="text-[14.5px] font-semibold">{w.name}</h3>
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      handleDelete(w.id);
                    }}
                    className="text-ink-faint opacity-0 hover:text-flag group-hover:opacity-100"
                    aria-label="Delete workflow"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
                {w.description && <p className="mt-1 text-[12.5px] text-ink-faint">{w.description}</p>}
                <p className="mt-3 font-mono text-[11.5px] text-ink-faint">
                  {w.node_count} block{w.node_count === 1 ? "" : "s"} · updated{" "}
                  {new Date(w.updated_at).toLocaleDateString()}
                </p>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
