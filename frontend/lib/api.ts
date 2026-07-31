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

export interface HumanizeResponse {
  original_text: string;
  humanized_text: string;
  score_before: number;
  score_after: number;
  metrics_before: TextMetrics;
  metrics_after: TextMetrics;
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

  updateMe: (token: string, fullName: string) =>
    request<UserOut>("/api/auth/me", { method: "PATCH", body: JSON.stringify({ full_name: fullName }) }, token),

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

  shareDocument: (token: string, documentId: number) =>
    request<{ share_token: string }>(`/api/documents/${documentId}/share`, { method: "POST" }, token),

  unshareDocument: (token: string, documentId: number) =>
    request<void>(`/api/documents/${documentId}/share`, { method: "DELETE" }, token),

  getPublicDocument: (shareToken: string) =>
    request<{ title: string; content: string; updated_at: string }>(
      `/api/public/documents/${shareToken}`,
    ),

  humanize: (token: string, text: string) =>
    request<HumanizeResponse>("/api/humanize", { method: "POST", body: JSON.stringify({ text }) }, token),

  detect: (token: string, text: string) =>
    request<DetectResponse>("/api/detect", { method: "POST", body: JSON.stringify({ text }) }, token),

  oauthProviders: () => request<{ google: boolean; github: boolean }>("/api/auth/oauth/providers"),

  oauthLoginUrl: (provider: "google" | "github") => `${API_URL}/api/auth/oauth/${provider}/login`,

  analyticsSummary: (token: string) => request<AnalyticsSummary>("/api/analytics/summary", {}, token),

  listKnowledgeSources: (token: string) => request<KnowledgeSource[]>("/api/knowledge/sources", {}, token),

  uploadKnowledgeSource: (token: string, file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return uploadFile<KnowledgeSource>("/api/knowledge/sources", formData, token);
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
};
