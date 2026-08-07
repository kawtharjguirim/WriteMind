"use client";

import {
  BookMarked,
  Check,
  CheckCircle2,
  ChevronLeft,
  Download,
  Eraser,
  FileText,
  Globe,
  Languages,
  Loader2,
  type LucideIcon,
  Palette,
  PenLine,
  Play,
  Repeat,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import ReactFlow, {
  addEdge,
  Background,
  Connection,
  Controls,
  type EdgeProps,
  EdgeLabelRenderer,
  getBezierPath,
  Handle,
  MiniMap,
  Node,
  NodeProps,
  Position,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
} from "reactflow";
import "reactflow/dist/style.css";
import { jsPDF } from "jspdf";
import {
  api,
  BlockDescriptor,
  BlockType,
  WorkflowEdge as ApiEdge,
  WorkflowNode as ApiNode,
  WorkflowRunOut,
} from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

const ICONS: Record<string, LucideIcon> = {
  Play,
  PenLine,
  Sparkles,
  Globe,
  FileText,
  Repeat,
  Wand2,
  Languages,
  Palette,
  CheckCircle2,
  BookMarked,
  Download,
};

function iconFor(name: string) {
  return ICONS[name] ?? FileText;
}

// --- Custom node -----------------------------------------------------

type NodeData = { blockType: BlockType; config: Record<string, string>; label?: string };

function BlockNode({ data, selected }: NodeProps<NodeData>) {
  const Icon = iconFor(ICON_BY_BLOCK[data.blockType] ?? "FileText");
  const configPreview = Object.values(data.config || {}).find((v) => v && v.trim());
  return (
    <div
      className={`relative w-[190px] rounded-m border bg-paper px-3 py-2.5 shadow-sm ${
        selected ? "border-diamond-deep ring-1 ring-diamond-deep" : "border-line-strong"
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-3 !w-3 !border-2 !border-diamond-deep !bg-paper"
      />
      <div className="flex items-center gap-2">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-s bg-diamond-tint text-diamond-deep">
          <Icon size={13} />
        </span>
        <span className="truncate text-[12.5px] font-semibold">{data.label ?? BLOCK_LABELS[data.blockType]}</span>
      </div>
      {configPreview && <p className="mt-1.5 truncate text-[11px] text-ink-faint">{configPreview}</p>}
      <Handle
        type="source"
        position={Position.Right}
        className="!h-3 !w-3 !border-2 !border-diamond-deep !bg-paper"
      />
    </div>
  );
}

const nodeTypes = { block: BlockNode };

// --- Custom edge: bouton "x" au milieu du trait, visible au survol, pour
// supprimer une connexion sans avoir a la selectionner puis appuyer sur
// Suppr — plus decouvrable, sert de "gomme" pour les fleches.
function DeletableEdge({ id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, markerEnd, style }: EdgeProps) {
  const { setEdges } = useReactFlow();
  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  return (
    <>
      <path id={id} className="react-flow__edge-path" d={edgePath} markerEnd={markerEnd} style={style} />
      <EdgeLabelRenderer>
        <button
          onClick={() => setEdges((eds) => eds.filter((e) => e.id !== id))}
          className="edge-delete-btn nodrag nopan absolute flex h-5 w-5 items-center justify-center rounded-full border border-line-strong bg-paper text-ink-faint shadow-sm transition-colors hover:border-flag hover:text-flag"
          style={{
            transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
            pointerEvents: "all",
          }}
          aria-label="Delete connection"
        >
          <X size={11} />
        </button>
      </EdgeLabelRenderer>
    </>
  );
}

const edgeTypes = { deletable: DeletableEdge };

type DownloadFormat = "markdown" | "plain_text" | "pdf";

// Le bloc Export ne produit pour l'instant qu'une ligne de statut dans
// node_outputs ("Exported as markdown") — le vrai fichier telechargeable
// est genere ici, cote client, a partir du texte final. `format` vient du
// menu affiche a cote du bouton Download (voir plus bas), pas seulement du
// bloc Export — l'utilisateur peut choisir un format different a chaque
// telechargement sans avoir a rouvrir le canvas pour changer la config.
function downloadFinalOutput(text: string, format: DownloadFormat) {
  if (format === "pdf") {
    // jsPDF ne retourne pas les lignes a la ligne toute seule: on utilise
    // splitTextToSize pour respecter la largeur de page, et on pagine
    // manuellement quand le texte depasse une page.
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    const marginX = 48;
    const marginY = 56;
    const pageHeight = doc.internal.pageSize.getHeight();
    const usableWidth = doc.internal.pageSize.getWidth() - marginX * 2;
    const lineHeight = 16;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    const lines = doc.splitTextToSize(text, usableWidth);

    let y = marginY;
    for (const line of lines) {
      if (y > pageHeight - marginY) {
        doc.addPage();
        y = marginY;
      }
      doc.text(line, marginX, y);
      y += lineHeight;
    }
    doc.save("workflow-output.pdf");
    return;
  }

  const extension = format === "plain_text" ? "txt" : "md";
  const mime = format === "plain_text" ? "text/plain" : "text/markdown";
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `workflow-output.${extension}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// Filled in once the block catalog loads (see useEffect below) so the node
// renderer above can look up icon/label without prop-drilling the catalog
// into React Flow's node data.
const ICON_BY_BLOCK: Record<string, string> = {};
const BLOCK_LABELS: Record<string, string> = {};

// --- Page --------------------------------------------------------------

function BuilderInner() {
  const { token } = useAuth();
  const params = useParams();
  const workflowId = Number(params.id);
  const reactFlowWrapper = useRef<HTMLDivElement>(null);
  const { screenToFlowPosition } = useReactFlow();

  const [blocks, setBlocks] = useState<BlockDescriptor[]>([]);
  const [name, setName] = useState("");
  const [nodes, setNodes, onNodesChange] = useNodesState<NodeData>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [loaded, setLoaded] = useState(false);

  const [runPanelOpen, setRunPanelOpen] = useState(false);
  const [inputText, setInputText] = useState("");
  const [activeRun, setActiveRun] = useState<WorkflowRunOut | null>(null);
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Block catalog — populates the palette and the icon/label lookup used
  // by the node renderer.
  useEffect(() => {
    api.listWorkflowBlocks().then((list) => {
      setBlocks(list);
      list.forEach((b) => {
        ICON_BY_BLOCK[b.type] = b.icon;
        BLOCK_LABELS[b.type] = b.label;
      });
    });
  }, []);

  useEffect(() => {
    if (!token || !workflowId) return;
    api.getWorkflow(token, workflowId).then((w) => {
      setName(w.name);
      setNodes(
        w.nodes.map((n) => ({
          id: n.id,
          type: "block",
          position: n.position ?? { x: 60, y: 60 },
          data: n.data,
        })),
      );
      setEdges(w.edges.map((e) => ({ id: e.id, source: e.source, target: e.target, type: "deletable" })));
      setLoaded(true);
    });
  }, [token, workflowId, setNodes, setEdges]);

  const selectedNode = nodes.find((n) => n.id === selectedId) ?? null;
  const selectedBlock = blocks.find((b) => b.type === selectedNode?.data.blockType) ?? null;

  const onConnect = useCallback(
    (connection: Connection) => setEdges((eds) => addEdge({ ...connection, type: "deletable" }, eds)),
    [setEdges],
  );

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  }, []);

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const blockType = e.dataTransfer.getData("application/x-block-type") as BlockType;
      if (!blockType) return;
      const position = screenToFlowPosition({ x: e.clientX, y: e.clientY });
      const id = `${blockType}-${Date.now()}`;
      const newNode: Node<NodeData> = {
        id,
        type: "block",
        position,
        data: { blockType, config: {} },
      };
      setNodes((nds) => nds.concat(newNode));
    },
    [screenToFlowPosition, setNodes],
  );

  const updateSelectedConfig = (key: string, value: string) => {
    if (!selectedId) return;
    setNodes((nds) =>
      nds.map((n) =>
        n.id === selectedId ? { ...n, data: { ...n.data, config: { ...n.data.config, [key]: value } } } : n,
      ),
    );
  };

  const deleteSelected = () => {
    if (!selectedId) return;
    setNodes((nds) => nds.filter((n) => n.id !== selectedId));
    setEdges((eds) => eds.filter((e) => e.source !== selectedId && e.target !== selectedId));
    setSelectedId(null);
  };

  const handleSave = async () => {
    if (!token) return;
    setSaving(true);
    try {
      const payload: { name: string; nodes: ApiNode[]; edges: ApiEdge[] } = {
        name,
        nodes: nodes.map((n) => ({
          id: n.id,
          type: n.type,
          position: n.position,
          data: n.data,
        })),
        edges: edges.map((e) => ({ id: e.id, source: e.source!, target: e.target! })),
      };
      await api.updateWorkflow(token, workflowId, payload);
      setSavedAt(Date.now());
    } finally {
      setSaving(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // permet de re-uploader le meme fichier a la suite
    if (!file || !token) return;

    setUploadError(null);
    setExtracting(true);
    try {
      const { text, status: extractStatus } = await api.extractTextFromFile(token, file);
      if (extractStatus !== "ok" && !text.trim()) {
        setUploadError("Couldn't extract text from this file.");
        return;
      }
      // Ajoute au texte deja present plutot que de l'ecraser, au cas ou
      // l'utilisateur avait deja tape un brief avant d'uploader un fichier.
      setInputText((prev) => (prev.trim() ? `${prev.trim()}\n\n${text}` : text));
      setUploadedFileName(file.name);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Couldn't extract text from this file.");
    } finally {
      setExtracting(false);
    }
  };

  const handleRun = async () => {
    if (!token) return;
    setRunError(null);
    setRunning(true);
    setActiveRun(null);
    try {
      await handleSave();
      const run = await api.runWorkflow(token, workflowId, inputText);
      setActiveRun(run);
    } catch (e) {
      setRunError(e instanceof Error ? e.message : "Couldn't start the run.");
      setRunning(false);
    }
  };

  // Poll the active run until it leaves queued/running.
  useEffect(() => {
    if (!activeRun || !token) return;
    if (activeRun.status !== "queued" && activeRun.status !== "running") {
      setRunning(false);
      return;
    }
    const timer = setTimeout(async () => {
      const updated = await api.getWorkflowRun(token, activeRun.id);
      setActiveRun(updated);
    }, 1500);
    return () => clearTimeout(timer);
  }, [activeRun, token]);

  const nodeLabel = (nodeId: string) => {
    const n = nodes.find((x) => x.id === nodeId);
    return n ? BLOCK_LABELS[n.data.blockType] ?? nodeId : nodeId;
  };

  if (!loaded) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-[13px] text-ink-faint">Loading…</p>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col">
      <header className="flex items-center justify-between border-b border-line px-5 py-2.5">
        <div className="flex items-center gap-3">
          <Link href="/ai-studio" className="text-ink-faint hover:text-ink">
            <ChevronLeft size={18} />
          </Link>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-64 rounded-s border border-transparent bg-transparent px-1.5 py-1 text-[14px] font-semibold outline-none hover:border-line focus:border-diamond-deep"
          />
        </div>
        <div className="flex items-center gap-2.5">
          {savedAt && Date.now() - savedAt < 3000 && <span className="text-[12px] text-teal-deep">Saved</span>}
          {edges.length > 0 && (
            <button
              onClick={() => {
                if (confirm("Remove all connections? Blocks will stay on the canvas.")) setEdges([]);
              }}
              className="flex items-center gap-1.5 rounded-m border border-line-strong px-3.5 py-2 text-[13px] font-medium text-ink-soft hover:border-flag hover:text-flag"
            >
              <Eraser size={13} />
              Clear connections
            </button>
          )}
          <button
            onClick={handleSave}
            disabled={saving}
            className="rounded-m border border-line-strong px-3.5 py-2 text-[13px] font-medium text-ink-soft hover:bg-paper-sunken disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save"}
          </button>
          <button
            onClick={() => setRunPanelOpen(true)}
            className="flex items-center gap-1.5 rounded-m bg-ink px-4 py-2 text-[13px] font-semibold text-paper"
          >
            <Play size={13} />
            Run
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Palette */}
        <aside className="w-56 shrink-0 overflow-y-auto border-r border-line bg-paper-sunken p-3">
          <p className="mb-2 px-1 text-[11px] font-medium uppercase tracking-wide text-ink-faint">Blocks</p>
          <div className="flex flex-col gap-1.5">
            {blocks.map((b) => {
              const Icon = iconFor(b.icon);
              return (
                <div
                  key={b.type}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData("application/x-block-type", b.type)}
                  title={b.description}
                  className="flex cursor-grab items-center gap-2 rounded-s border border-line bg-paper px-2.5 py-2 text-[12.5px] font-medium text-ink-soft hover:border-diamond-deep active:cursor-grabbing"
                >
                  <Icon size={14} className="shrink-0 text-diamond-deep" />
                  {b.label}
                </div>
              );
            })}
          </div>
          <p className="mt-3 px-1 text-[11px] leading-relaxed text-ink-faint">
            Drag a block onto the canvas, then connect it. Every workflow needs one Start block. To remove a
            connection, click the × that appears on it, or select it and press Delete.
          </p>
        </aside>

        {/* Canvas */}
        <div className="relative flex-1" ref={reactFlowWrapper} onDrop={onDrop} onDragOver={onDragOver}>
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            deleteKeyCode={["Backspace", "Delete"]}
            onNodeClick={(_, n) => setSelectedId(n.id)}
            onPaneClick={() => setSelectedId(null)}
            fitView
          >
            <Background gap={16} />
            <Controls />
            <MiniMap pannable zoomable className="!bg-paper" />
          </ReactFlow>
        </div>

        {/* Inspector */}
        {selectedNode && selectedBlock && (
          <aside className="w-72 shrink-0 overflow-y-auto border-l border-line bg-paper p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[13.5px] font-semibold">{selectedBlock.label}</h3>
              <button onClick={deleteSelected} className="text-ink-faint hover:text-flag" aria-label="Delete block">
                <Trash2 size={14} />
              </button>
            </div>
            <p className="mb-4 text-[12px] text-ink-faint">{selectedBlock.description}</p>
            {selectedBlock.config_fields.length === 0 ? (
              <p className="text-[12px] text-ink-faint">This block has no settings.</p>
            ) : (
              <div className="flex flex-col gap-3.5">
                {selectedBlock.config_fields.map((f) => (
                  <div key={f.key}>
                    <label className="mb-1 block text-[12px] font-medium text-ink-soft">{f.label}</label>
                    {f.type === "textarea" ? (
                      <textarea
                        rows={4}
                        value={selectedNode.data.config[f.key] ?? ""}
                        onChange={(e) => updateSelectedConfig(f.key, e.target.value)}
                        className="w-full rounded-m border border-line-strong px-2.5 py-2 text-[12.5px] outline-none focus:border-diamond-deep"
                      />
                    ) : f.type === "select" ? (
                      <select
                        value={selectedNode.data.config[f.key] ?? ""}
                        onChange={(e) => updateSelectedConfig(f.key, e.target.value)}
                        className="w-full rounded-m border border-line-strong bg-paper px-2.5 py-2 text-[12.5px] outline-none focus:border-diamond-deep"
                      >
                        <option value="">—</option>
                        {(f.options ?? []).map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        value={selectedNode.data.config[f.key] ?? ""}
                        onChange={(e) => updateSelectedConfig(f.key, e.target.value)}
                        className="w-full rounded-m border border-line-strong px-2.5 py-2 text-[12.5px] outline-none focus:border-diamond-deep"
                      />
                    )}
                  </div>
                ))}
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Run panel */}
      {runPanelOpen && (
        <div className="fixed inset-0 z-20 flex justify-end bg-ink/20" onClick={() => setRunPanelOpen(false)}>
          <div
            className="flex h-full w-[420px] flex-col overflow-y-auto border-l border-line bg-paper p-5 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-[15px] font-semibold">Run workflow</h3>
              <button onClick={() => setRunPanelOpen(false)} aria-label="Close">
                <X size={16} />
              </button>
            </div>

            {!activeRun && (
              <>
                <label className="mb-1 block text-[12.5px] font-medium text-ink-soft">Initial text</label>
                <textarea
                  rows={5}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Text or brief to feed into the Start block…"
                  className="w-full rounded-m border border-line-strong px-2.5 py-2 text-[13px] outline-none focus:border-diamond-deep"
                />

                <div className="mt-2 flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.doc,.docx,.txt,.md"
                    className="hidden"
                    onChange={handleFileUpload}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={extracting}
                    className="flex items-center gap-1.5 rounded-m border border-line-strong px-3 py-1.5 text-[12px] font-medium text-ink-soft hover:bg-paper-sunken disabled:opacity-50"
                  >
                    {extracting ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
                    {extracting ? "Extracting…" : "Upload file"}
                  </button>
                  {uploadedFileName && (
                    <span className="flex items-center gap-1 truncate text-[12px] text-ink-faint">
                      <FileText size={12} className="shrink-0" />
                      {uploadedFileName}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-[11px] text-ink-faint">PDF, Word, or plain text — extracted and added to the text above.</p>
                {uploadError && <p className="mt-1 text-[12px] text-flag">{uploadError}</p>}

                <p className="mt-2.5 text-[11.5px] text-ink-faint">
                  Ignored if the Start block itself has its own "Initial text" set.
                </p>
                {runError && <p className="mt-2 text-[12.5px] text-flag">{runError}</p>}
                <button
                  onClick={handleRun}
                  disabled={running}
                  className="mt-4 flex items-center justify-center gap-1.5 rounded-m bg-ink px-4 py-2.5 text-sm font-semibold text-paper disabled:opacity-50"
                >
                  {running ? <Loader2 size={14} className="animate-spin" /> : <Play size={13} />}
                  {running ? "Starting…" : "Run"}
                </button>
              </>
            )}

            {activeRun && (
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-2">
                  {(activeRun.status === "queued" || activeRun.status === "running") && (
                    <Loader2 size={15} className="animate-spin text-diamond-deep" />
                  )}
                  {activeRun.status === "completed" && <Check size={15} className="text-diamond-deep" />}
                  {activeRun.status === "failed" && <X size={15} className="text-flag" />}
                  <span className="text-[13px] font-medium capitalize">{activeRun.status}</span>
                </div>

                {activeRun.error && (
                  <div className="rounded-m border border-flag/30 bg-flag-tint px-3 py-2 text-[12.5px] text-flag">
                    {activeRun.error}
                  </div>
                )}

                {Object.keys(activeRun.node_outputs).length > 0 && (
                  <div className="flex flex-col gap-2">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-ink-faint">Steps</p>
                    {Object.entries(activeRun.node_outputs).map(([nodeId, output]) => (
                      <div key={nodeId} className="rounded-m border border-line bg-paper-sunken px-3 py-2">
                        <p className="text-[11.5px] font-semibold text-ink-soft">{nodeLabel(nodeId)}</p>
                        <p className="mt-0.5 whitespace-pre-wrap text-[12px] text-ink-faint">{output}</p>
                      </div>
                    ))}
                  </div>
                )}

                {activeRun.final_output && (
                  <div>
                    <div className="relative mb-1 flex items-center justify-between">
                      <p className="text-[11px] font-medium uppercase tracking-wide text-ink-faint">
                        Final output
                      </p>
                      <button
                        onClick={() => setDownloadMenuOpen((v) => !v)}
                        className="flex items-center gap-1 text-[11.5px] font-medium text-diamond-deep hover:underline"
                      >
                        <Download size={12} />
                        Download
                      </button>
                      {downloadMenuOpen && (
                        <div className="absolute right-0 top-6 z-10 w-36 overflow-hidden rounded-m border border-line bg-paper shadow-lg">
                          {(
                            [
                              { format: "pdf", label: "PDF" },
                              { format: "markdown", label: "Markdown (.md)" },
                              { format: "plain_text", label: "Plain text (.txt)" },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={opt.format}
                              onClick={() => {
                                downloadFinalOutput(activeRun.final_output!, opt.format);
                                setDownloadMenuOpen(false);
                              }}
                              className="block w-full px-3 py-2 text-left text-[12.5px] text-ink-soft hover:bg-paper-sunken"
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="whitespace-pre-wrap rounded-m border border-line bg-paper px-3 py-2.5 text-[13px]">
                      {activeRun.final_output}
                    </div>
                  </div>
                )}

                {activeRun.status !== "queued" && activeRun.status !== "running" && (
                  <button
                    onClick={() => {
                      setActiveRun(null);
                      setInputText("");
                      setUploadedFileName(null);
                      setUploadError(null);
                    }}
                    className="mt-1 rounded-m border border-line-strong px-4 py-2.5 text-[13px] font-medium text-ink-soft hover:bg-paper-sunken"
                  >
                    Run again
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function WorkflowBuilderPage() {
  return (
    <ReactFlowProvider>
      <BuilderInner />
    </ReactFlowProvider>
  );
}
