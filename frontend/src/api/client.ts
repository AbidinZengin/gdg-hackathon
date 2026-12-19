import {
  ApiError,
  type AnnotationDto,
  type CheatSheetItemDto,
  type CreateFolderRequest,
  type CreateNotebookRequest,
  type CreatePageRequest,
  type DemoLoginResponse,
  type DocumentDto,
  type FolderDto,
  type GlyphDto,
  type LibraryDto,
  type MistakeDto,
  type NotebookDto,
  type PageDto,
  type PageSummaryDto,
  type RunRequest,
  type RunResponse,
  type SaveGlyphsRequest,
  type TraceDto,
  type UpdateFolderRequest,
  type UpdateNotebookRequest,
  type UpdatePreferencesRequest,
  type UserDto,
} from './types';

export interface NotaApi {
  demoLogin(): Promise<DemoLoginResponse>;
  getUser(userId: number): Promise<UserDto>;
  updatePreferences(userId: number, body: UpdatePreferencesRequest): Promise<UserDto>;

  getLibrary(userId: number): Promise<LibraryDto>;
  createFolder(body: CreateFolderRequest): Promise<FolderDto>;
  updateFolder(id: number, body: UpdateFolderRequest): Promise<FolderDto>;
  deleteFolder(id: number): Promise<void>;

  createNotebook(body: CreateNotebookRequest): Promise<NotebookDto>;
  updateNotebook(id: number, body: UpdateNotebookRequest): Promise<NotebookDto>;
  deleteNotebook(id: number): Promise<void>;

  getPages(notebookId: number): Promise<PageSummaryDto[]>;
  createPage(notebookId: number, body?: CreatePageRequest): Promise<PageSummaryDto>;
  deletePage(pageId: number): Promise<void>;
  getPage(pageId: number): Promise<PageDto>;
  getPageBackgroundUrl(pageId: number): string;

  runAgent(body: RunRequest): Promise<RunResponse>;
  getRunTrace(runId: string): Promise<TraceDto[]>;
  dismissAnnotation(annotationId: number): Promise<AnnotationDto>;
  acceptAnnotation(annotationId: number): Promise<AnnotationDto>;

  getCheatSheet(notebookId: number): Promise<CheatSheetItemDto[]>;
  getMistakes(userId: number): Promise<MistakeDto[]>;
  getReviewsToday(userId: number): Promise<MistakeDto[]>;
  answerReview(mistakeId: number, correct: boolean): Promise<MistakeDto>;

  uploadDocument(notebookId: number, userId: number, file: File): Promise<DocumentDto>;
  getDocuments(notebookId: number): Promise<DocumentDto[]>;
  deleteDocument(documentId: number): Promise<void>;

  getGlyphs(userId: number): Promise<GlyphDto[]>;
  saveGlyphs(userId: number, body: SaveGlyphsRequest): Promise<GlyphDto[]>;
}

const API_BASE = '/api';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const isFormData = init?.body instanceof FormData;
  const headers: HeadersInit = isFormData
    ? { ...(init?.headers ?? {}) }
    : { 'Content-Type': 'application/json', ...(init?.headers ?? {}) };

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    let errorPath = path;
    try {
      const json = (await res.json()) as { error?: string; message?: string; path?: string };
      message = json.error || json.message || message;
      errorPath = json.path || errorPath;
    } catch {
      // gövde JSON olmayabilir
    }
    throw new ApiError(res.status, message, errorPath);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  if (!text) {
    return undefined as T;
  }
  return JSON.parse(text) as T;
}

export const httpClient: NotaApi = {
  demoLogin: () => request<DemoLoginResponse>('/auth/demo', { method: 'POST' }),

  getUser: (userId) => request<UserDto>(`/users/${userId}`),

  updatePreferences: (userId, body) =>
    request<UserDto>(`/users/${userId}/preferences`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  getLibrary: (userId) => request<LibraryDto>(`/users/${userId}/library`),

  createFolder: (body) =>
    request<FolderDto>('/folders', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateFolder: (id, body) =>
    request<FolderDto>(`/folders/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  deleteFolder: (id) =>
    request<void>(`/folders/${id}`, {
      method: 'DELETE',
    }),

  createNotebook: (body) =>
    request<NotebookDto>('/notebooks', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateNotebook: (id, body) =>
    request<NotebookDto>(`/notebooks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  deleteNotebook: (id) =>
    request<void>(`/notebooks/${id}`, {
      method: 'DELETE',
    }),

  getPages: (notebookId) => request<PageSummaryDto[]>(`/notebooks/${notebookId}/pages`),

  createPage: (notebookId, body) =>
    request<PageSummaryDto>(`/notebooks/${notebookId}/pages`, {
      method: 'POST',
      body: JSON.stringify(body ?? {}),
    }),

  deletePage: (pageId) =>
    request<void>(`/pages/${pageId}`, {
      method: 'DELETE',
    }),

  getPage: (pageId) => request<PageDto>(`/pages/${pageId}`),

  getPageBackgroundUrl: (pageId) => `${API_BASE}/pages/${pageId}/background`,

  runAgent: (body) =>
    request<RunResponse>('/agent/run', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  getRunTrace: (runId) => request<TraceDto[]>(`/agent/runs/${encodeURIComponent(runId)}/trace`),

  dismissAnnotation: (annotationId) =>
    request<AnnotationDto>(`/annotations/${annotationId}/dismiss`, {
      method: 'POST',
    }),

  acceptAnnotation: (annotationId) =>
    request<AnnotationDto>(`/annotations/${annotationId}/accept`, {
      method: 'POST',
    }),

  getCheatSheet: (notebookId) => request<CheatSheetItemDto[]>(`/notebooks/${notebookId}/cheatsheet`),

  getMistakes: (userId) => request<MistakeDto[]>(`/users/${userId}/mistakes`),

  getReviewsToday: (userId) => request<MistakeDto[]>(`/users/${userId}/reviews/today`),

  answerReview: (mistakeId, correct) =>
    request<MistakeDto>(`/mistakes/${mistakeId}/review`, {
      method: 'POST',
      body: JSON.stringify({ correct }),
    }),

  uploadDocument: (notebookId, userId, file) => {
    const form = new FormData();
    form.append('file', file);
    return request<DocumentDto>(`/notebooks/${notebookId}/documents?userId=${userId}`, {
      method: 'POST',
      body: form,
    });
  },

  getDocuments: (notebookId) => request<DocumentDto[]>(`/notebooks/${notebookId}/documents`),

  deleteDocument: (documentId) =>
    request<void>(`/documents/${documentId}`, {
      method: 'DELETE',
    }),

  getGlyphs: (userId) => request<GlyphDto[]>(`/users/${userId}/glyphs`),

  saveGlyphs: (userId, body) =>
    request<GlyphDto[]>(`/users/${userId}/glyphs`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
};
