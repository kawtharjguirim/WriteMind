const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}, token?: string | null): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_URL}${path}`, { ...options, headers });

  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail ?? detail;
    } catch {
      // ignore body parse errors
    }
    throw new ApiError(detail, res.status);
  }

  // 204 No Content (ex: DELETE) n'a pas de corps a parser.
  if (res.status === 204) {
    return undefined as T;
  }

  return res.json() as Promise<T>;
}

async function uploadFile<T>(path: string, formData: FormData, token: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` }, // pas de Content-Type: le navigateur ajoute le boundary multipart
    body: formData,
  });

  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail ?? detail;
    } catch {
      // ignore
    }
    throw new ApiError(detail, res.status);
  }

  return res.json() as Promise<T>;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
}

export interface UserOut {
  id: number;
  email: string;
  full_name: string;
  plan: string;
  avatar_url?: string | null;
  oauth_provider?: string | null;
  default_translate_language: string;
}

export interface DocumentListItem {
  id: number;
  title: string;
  status: string;
  word_count: number;
  human_score: number;
  updated_at: string;
}

export interface DocumentDetail extends DocumentListItem {
  content: string;
  created_at: string;
  share_token: string | null;
}

export interface CommentOut {
  id: number;
  content: string;
  author_name: string;
  created_at: string;
}

export interface TemplateOut {
  id: string;
  title: string;
  category: string;
  description: string;
}

export interface UserTemplateOut {
  id: number;
  title: string;
  category: string;
  description: string;
  created_at: string;
}

export interface TeamMemberOut {
  user_id: number;
  full_name: string;
  email: string;
  role: "owner" | "editor" | "viewer";
  document_count: number;
  joined_at: string;
  last_seen_at: string | null;
}

export interface PendingInvitationOut {
  id: number;
  email: string;
  role: string;
  created_at: string;
}

export interface TeamOut {
  id: number;
  name: string;
  owner_id: number;
  created_at: string;
  members: TeamMemberOut[];
  pending_invitations: PendingInvitationOut[];
}

export interface InviteSentOut {
  email: string;
  role: string;
  team_name: string;
}

export interface InvitationPreviewOut {
  team_name: string;
  inviter_name: string;
  role: string;
  email: string;
  already_accepted: boolean;
}

export interface ActivityOut {
  actor_name: string;
  action: string;
  created_at: string;
}

export interface DashboardSummary {
  stats: {
    documents_created: number;
    words_this_month: number;
    time_saved_hours: number;
    avg_writing_score: number;
  };
  recent_documents: DocumentListItem[];
  recent_activity: ActivityOut[];
}

export interface TextMetrics {
  burstiness: number;
  vocabulary_richness: number;
  repetition_score: number;
  avg_sentence_length: number;
}

export interface ReadabilityOut {
  flesch_reading_ease: number;
  grade_level: number;
}

export interface HumanizeResponse {
  original_text: string;
  humanized_text: string;
  score_before: number;
  score_after: number;
  metrics_before: TextMetrics;
  metrics_after: TextMetrics;
  readability_before: ReadabilityOut;
  readability_after: ReadabilityOut;
  powered_by: "groq" | "heuristic";
}

export interface HumanizeHistoryOut {
  id: number;
  original_text: string;
  humanized_text: string;
  score_before: number;
  score_after: number;
  intensity: string;
  tone: string | null;
  metrics_before: TextMetrics;
  metrics_after: TextMetrics;
  readability_before: ReadabilityOut;
  readability_after: ReadabilityOut;
  created_at: string;
}

export interface DetectFlag {
  text: string;
  severity: "high" | "medium";
}

export interface DetectResponse {
  human_score: number;
  ai_probability: number;
  flags: DetectFlag[];
  metrics: TextMetrics;
  powered_by: "groq" | "heuristic";
}

export interface DetectHistoryOut {
  id: number;
  text: string;
  human_score: number;
  ai_probability: number;
  flags: DetectFlag[];
  metrics: TextMetrics;
  created_at: string;
}

export interface KnowledgeSource {
  id: number;
  filename: string;
  file_type: string;
  size_bytes: number;
  status: "indexed" | "unsupported" | "empty" | "failed";
  chunk_count: number;
  pinned: boolean;
  created_at: string;
}

export interface Citation {
  source_id: number;
  filename: string;
  snippet: string;
}

export interface AskResponse {
  answer: string;
  citations: Citation[];
}

export interface AnalyticsSummary {
  documents: {
    total: number;
    draft: number;
    published: number;
    total_words: number;
    avg_human_score: number;
  };
  knowledge_base: {
    total_sources: number;
    pinned_sources: number;
    total_chunks: number;
    indexed_sources: number;
    unsupported_or_failed_sources: number;
  };
}

export type Granularity = "day" | "month" | "year";

export interface TimeseriesPoint {
  period: string;
  documents_created: number;
  words_written: number;
  avg_human_score: number | null;
}

export interface TimeseriesResponse {
  granularity: Granularity;
  points: TimeseriesPoint[];
}

export type AssistAction =
  | "continue"
  | "improve"
  | "simplify"
  | "shorten"
  | "expand"
  | "summarize"
  | "fix_grammar"
  | "professional_tone"
  | "casual_tone"
  | "academic_tone"
  | "translate";

export interface PlanOut {
  id: "free" | "pro" | "business" | "enterprise";
  name: string;
  tagline: string;
  monthly_price_display: string;
  yearly_price_display: string;
  features: string[];
  token_limit: number | null;
  is_contact_sales: boolean;
  highlighted: boolean;
}

export interface SubscriptionOut {
  plan: PlanOut["id"];
  billing_interval: "month" | "year" | null;
  status: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  stripe_enabled: boolean;
}

export interface UsageOut {
  plan: PlanOut["id"];
  tokens_used: number;
  token_limit: number | null;
  resets_at: string | null;
}

export interface InvoiceOut {
  id: string;
  number: string | null;
  status: string;
  amount_due: number;
  currency: string;
  created: string;
  hosted_invoice_url: string | null;
  invoice_pdf: string | null;
}

export interface FeatureMatrixRow {
  feature: string;
  free: string | boolean;
  pro: string | boolean;
  business: string | boolean;
  enterprise: string | boolean;
}

export type BlockType =
  | "start"
  | "writer"
  | "knowledge_base"
  | "web_search"
  | "summarizer"
  | "rewriter"
  | "humanizer"
  | "translator"
  | "style_adapter"
  | "reviewer"
  | "citation_generator";

export interface BlockConfigField {
  key: string;
  label: string;
  type: "text" | "textarea" | "select";
  options?: string[];
}

export interface BlockDescriptor {
  type: BlockType;
  label: string;
  description: string;
  icon: string;
  config_fields: BlockConfigField[];
}

export interface WorkflowNode {
  id: string;
  type?: string | null;
  position?: { x: number; y: number } | null;
  data: { blockType: BlockType; config: Record<string, string>; label?: string };
}

export interface WorkflowEdge {
  id: string;
  source: string;
  target: string;
}

export interface WorkflowOut {
  id: number;
  name: string;
  description: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  created_at: string;
  updated_at: string;
}

export interface WorkflowListItem {
  id: number;
  name: string;
  description: string;
  node_count: number;
  updated_at: string;
}

export type RunStatus = "queued" | "running" | "completed" | "failed";

export interface WorkflowRunOut {
  id: number;
  workflow_id: number;
  status: RunStatus;
  node_outputs: Record<string, string>;
  final_output: string | null;
  error: string | null;
  created_at: string;
  completed_at: string | null;
}

export const api = {
  register: (email: string, password: string, full_name: string) =>
    request<TokenResponse>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password, full_name }),
    }),

  login: (email: string, password: string) =>
    request<TokenResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  me: (token: string) => request<UserOut>("/api/auth/me", {}, token),

  updateMe: (token: string, payload: { full_name?: string; default_translate_language?: string }) =>
    request<UserOut>("/api/auth/me", { method: "PATCH", body: JSON.stringify(payload) }, token),

  dashboardSummary: (token: string) => request<DashboardSummary>("/api/dashboard/summary", {}, token),

  listDocuments: (token: string) => request<DocumentListItem[]>("/api/documents", {}, token),

  createDocument: (token: string, title = "Untitled document") =>
    request<DocumentDetail>("/api/documents", { method: "POST", body: JSON.stringify({ title }) }, token),

  getDocument: (token: string, id: number) => request<DocumentDetail>(`/api/documents/${id}`, {}, token),

  updateDocument: (
    token: string,
    id: number,
    payload: Partial<Pick<DocumentDetail, "title" | "content" | "status">>,
  ) =>
    request<DocumentDetail>(
      `/api/documents/${id}`,
      { method: "PATCH", body: JSON.stringify(payload) },
      token,
    ),

  deleteDocument: (token: string, id: number) =>
    request<void>(`/api/documents/${id}`, { method: "DELETE" }, token),

  listComments: (token: string, documentId: number) =>
    request<CommentOut[]>(`/api/documents/${documentId}/comments`, {}, token),

  createComment: (token: string, documentId: number, content: string) =>
    request<CommentOut>(
      `/api/documents/${documentId}/comments`,
      { method: "POST", body: JSON.stringify({ content }) },
      token,
    ),

  deleteComment: (token: string, documentId: number, commentId: number) =>
    request<void>(`/api/documents/${documentId}/comments/${commentId}`, { method: "DELETE" }, token),

  listTemplates: (token: string) => request<TemplateOut[]>("/api/templates", {}, token),

  useTemplate: (token: string, templateId: string) =>
    request<DocumentDetail>(`/api/templates/${templateId}/use`, { method: "POST" }, token),

  listMyTemplates: (token: string) => request<UserTemplateOut[]>("/api/templates/my", {}, token),

  createMyTemplate: (
    token: string,
    payload: { title: string; category: string; description: string; document_id: number },
  ) =>
    request<UserTemplateOut>(
      "/api/templates/my",
      { method: "POST", body: JSON.stringify(payload) },
      token,
    ),

  deleteMyTemplate: (token: string, id: number) =>
    request<void>(`/api/templates/my/${id}`, { method: "DELETE" }, token),

  useMyTemplate: (token: string, id: number) =>
    request<DocumentDetail>(`/api/templates/my/${id}/use`, { method: "POST" }, token),

  generateFromTemplate: (token: string, templateId: string, context: string) =>
    request<DocumentDetail>(
      `/api/templates/${templateId}/generate`,
      { method: "POST", body: JSON.stringify({ context }) },
      token,
    ),

  generateFromMyTemplate: (token: string, id: number, context: string) =>
    request<DocumentDetail>(
      `/api/templates/my/${id}/generate`,
      { method: "POST", body: JSON.stringify({ context }) },
      token,
    ),

  getMyTeam: (token: string) => request<TeamOut | null>("/api/team", {}, token),

  createTeam: (token: string, name: string) =>
    request<TeamOut>("/api/team", { method: "POST", body: JSON.stringify({ name }) }, token),

  inviteTeamMember: (token: string, email: string, role: "editor" | "viewer") =>
    request<InviteSentOut>("/api/team/invite", { method: "POST", body: JSON.stringify({ email, role }) }, token),

  cancelInvitation: (token: string, invitationId: number) =>
    request<TeamOut>(`/api/team/invitations/${invitationId}`, { method: "DELETE" }, token),

  previewInvitation: (invitationToken: string) =>
    request<InvitationPreviewOut>(`/api/team/invitations/${invitationToken}`),

  acceptInvitation: (token: string, invitationToken: string) =>
    request<TeamOut>(`/api/team/invitations/${invitationToken}/accept`, { method: "POST" }, token),

  updateTeamMemberRole: (token: string, userId: number, role: "editor" | "viewer") =>
    request<TeamOut>(
      `/api/team/members/${userId}`,
      { method: "PATCH", body: JSON.stringify({ role }) },
      token,
    ),

  removeTeamMember: (token: string, userId: number) =>
    request<TeamOut>(`/api/team/members/${userId}`, { method: "DELETE" }, token),

  deleteTeam: (token: string) => request<void>("/api/team", { method: "DELETE" }, token),

  leaveTeam: (token: string) => request<void>("/api/team/leave", { method: "POST" }, token),

  shareDocument: (token: string, documentId: number) =>
    request<{ share_token: string }>(`/api/documents/${documentId}/share`, { method: "POST" }, token),

  unshareDocument: (token: string, documentId: number) =>
    request<void>(`/api/documents/${documentId}/share`, { method: "DELETE" }, token),

  getPublicDocument: (shareToken: string) =>
    request<{ title: string; content: string; updated_at: string }>(
      `/api/public/documents/${shareToken}`,
    ),

  humanize: (
    token: string,
    text: string,
    options?: { intensity?: "light" | "moderate" | "deep"; tone?: "professional" | "casual" | "academic" | null },
  ) =>
    request<HumanizeResponse>(
      "/api/humanize",
      { method: "POST", body: JSON.stringify({ text, intensity: options?.intensity, tone: options?.tone }) },
      token,
    ),

  listHumanizeHistory: (token: string) =>
    request<HumanizeHistoryOut[]>("/api/humanize/history", {}, token),

  deleteHumanizeHistory: (token: string, id: number) =>
    request<void>(`/api/humanize/history/${id}`, { method: "DELETE" }, token),

  detect: (token: string, text: string) =>
    request<DetectResponse>("/api/detect", { method: "POST", body: JSON.stringify({ text }) }, token),

  listDetectHistory: (token: string) => request<DetectHistoryOut[]>("/api/detect/history", {}, token),

  deleteDetectHistory: (token: string, id: number) =>
    request<void>(`/api/detect/history/${id}`, { method: "DELETE" }, token),

  oauthProviders: () => request<{ google: boolean; github: boolean }>("/api/auth/oauth/providers"),

  oauthLoginUrl: (provider: "google" | "github") => `${API_URL}/api/auth/oauth/${provider}/login`,

  analyticsSummary: (token: string) => request<AnalyticsSummary>("/api/analytics/summary", {}, token),

  analyticsTimeseries: (token: string, granularity: Granularity) =>
    request<TimeseriesResponse>(`/api/analytics/timeseries?granularity=${granularity}`, {}, token),

  listKnowledgeSources: (token: string) => request<KnowledgeSource[]>("/api/knowledge/sources", {}, token),

  uploadKnowledgeSource: (token: string, file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return uploadFile<KnowledgeSource>("/api/knowledge/sources", formData, token);
  },

  extractTextFromFile: (token: string, file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return uploadFile<{ text: string; status: string }>("/api/utils/extract-text", formData, token);
  },

  updateKnowledgeSource: (
    token: string,
    id: number,
    payload: Partial<Pick<KnowledgeSource, "filename" | "pinned">>,
  ) =>
    request<KnowledgeSource>(
      `/api/knowledge/sources/${id}`,
      { method: "PATCH", body: JSON.stringify(payload) },
      token,
    ),

  deleteKnowledgeSource: (token: string, id: number) =>
    request<void>(`/api/knowledge/sources/${id}`, { method: "DELETE" }, token),

  askKnowledgeBase: (token: string, question: string) =>
    request<AskResponse>("/api/knowledge/ask", { method: "POST", body: JSON.stringify({ question }) }, token),

  assist: (token: string, action: AssistAction, text: string, targetLanguage?: string) =>
    request<{ result: string }>(
      "/api/assist",
      { method: "POST", body: JSON.stringify({ action, text, target_language: targetLanguage }) },
      token,
    ),

  billingPlans: () => request<PlanOut[]>("/api/billing/plans"),

  billingFeatureMatrix: () => request<FeatureMatrixRow[]>("/api/billing/feature-matrix"),

  billingSubscription: (token: string) => request<SubscriptionOut>("/api/billing/subscription", {}, token),

  billingUsage: (token: string) => request<UsageOut>("/api/billing/usage", {}, token),

  billingInvoices: (token: string) => request<InvoiceOut[]>("/api/billing/invoices", {}, token),

  createCheckoutSession: (token: string, plan: "pro" | "business" | "enterprise", interval: "month" | "year") =>
    request<{ url: string }>(
      "/api/billing/checkout-session",
      { method: "POST", body: JSON.stringify({ plan, interval }) },
      token,
    ),

  createPortalSession: (token: string) =>
    request<{ url: string }>("/api/billing/portal-session", { method: "POST" }, token),

  workflowsEnabled: () => request<{ enabled: boolean; web_search_enabled: boolean }>("/api/workflows/enabled"),

  listWorkflowBlocks: () => request<BlockDescriptor[]>("/api/workflows/blocks"),

  listWorkflows: (token: string) => request<WorkflowListItem[]>("/api/workflows", {}, token),

  createWorkflow: (
    token: string,
    payload: { name: string; description?: string; nodes: WorkflowNode[]; edges: WorkflowEdge[] },
  ) => request<WorkflowOut>("/api/workflows", { method: "POST", body: JSON.stringify(payload) }, token),

  getWorkflow: (token: string, id: number) => request<WorkflowOut>(`/api/workflows/${id}`, {}, token),

  updateWorkflow: (
    token: string,
    id: number,
    payload: Partial<{ name: string; description: string; nodes: WorkflowNode[]; edges: WorkflowEdge[] }>,
  ) =>
    request<WorkflowOut>(`/api/workflows/${id}`, { method: "PATCH", body: JSON.stringify(payload) }, token),

  deleteWorkflow: (token: string, id: number) =>
    request<void>(`/api/workflows/${id}`, { method: "DELETE" }, token),

  runWorkflow: (token: string, id: number, inputText: string) =>
    request<WorkflowRunOut>(
      `/api/workflows/${id}/run`,
      { method: "POST", body: JSON.stringify({ input_text: inputText }) },
      token,
    ),

  getWorkflowRun: (token: string, runId: number) =>
    request<WorkflowRunOut>(`/api/workflows/runs/${runId}`, {}, token),

  listWorkflowRuns: (token: string, workflowId: number) =>
    request<WorkflowRunOut[]>(`/api/workflows/${workflowId}/runs`, {}, token),
};
