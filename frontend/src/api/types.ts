/**
 * Backend API Sözleşmesi ile birebir uyumlu TypeScript tipleri.
 * Kaynak: docs/API_CONTRACT.md ve backend/src/main/java/com/gdg/notebook/dto/
 */

// ── 1. Giriş ve Kullanıcı ─────────────────────────────────────

export interface DemoLoginResponse {
  userId: number;
  name: string;
}

export interface UserDto {
  id: number;
  name: string;
  language: string;
  level: string | null;
  feedbackStyle: string | null;
  calibratedAt: string | null;
}

export interface UpdatePreferencesRequest {
  language?: string;
  level?: string;
  feedbackStyle?: string;
}

// ── 2. Kütüphane (Klasör + Defter) ────────────────────────────

export interface FolderDto {
  id: number;
  parentId: number | null;
  name: string;
}

export interface NotebookDto {
  id: number;
  folderId: number | null;
  title: string;
  description: string | null;
  updatedAt: string;
}

export interface LibraryDto {
  folders: FolderDto[];
  notebooks: NotebookDto[];
}

export interface CreateFolderRequest {
  userId: number;
  parentId: number | null;
  name: string;
}

export interface UpdateFolderRequest {
  name?: string;
  parentId?: number;
  moveToRoot?: boolean;
}

export interface CreateNotebookRequest {
  userId: number;
  folderId: number | null;
  title: string;
  description?: string | null;
}

export interface UpdateNotebookRequest {
  title?: string;
  description?: string | null;
  folderId?: number;
  moveToRoot?: boolean;
}

// ── 3. Sayfalar ve Çizimler ───────────────────────────────────

export type PageKind = 'BLANK' | 'PDF';
export type PageBackground = 'LINED' | 'GRID' | 'PLAIN';

export interface PageSummaryDto {
  id: number;
  pageNo: number;
  kind: PageKind;
  background: PageBackground;
  pdfPageNo: number | null;
}

export interface CreatePageRequest {
  background?: PageBackground;
}

export type DrawingType = 'PEN' | 'HIGHLIGHTER' | 'TEXT';

/** [x, y, basınç] */
export type StrokePoint = [number, number, number];

export interface PenDrawingData {
  color: string;
  width: number;
  opacity: number;
  points: StrokePoint[];
}

export interface TextDrawingData {
  handwriting?: GlyphDto[];
  x: number;
  y: number;
  width: number;
  text: string;
  fontSize: number;
  color: string;
}

export type DrawingData = PenDrawingData | TextDrawingData;

export interface DrawingDto {
  id: string;
  seq: number;
  type: DrawingType;
  lineFrom: number;
  lineTo: number;
  deviceId: string;
  data: DrawingData;
}

export type DrawingOp = 'ADD' | 'UPDATE' | 'DELETE' | 'RESTORE';

export interface DrawingMessage {
  op: DrawingOp;
  id: string;
  type?: DrawingType;
  data?: DrawingData;
  deviceId?: string;
}

// ── 4. Agent & Notlar (Annotations) ───────────────────────────

export type AgentMode = 'CHECK' | 'CONTINUE' | 'SOLVE';

export interface LineBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RunRequest {
  userId: number;
  pageId: number;
  mode: AgentMode;
  imageBase64: string;
  lastLineBox?: LineBox | null;
}

export interface RunResponse {
  runId: string;
}

export type AnnotationType = 'ERROR' | 'MISSING' | 'EXTRA' | 'ALTERNATIVE' | 'SUGGESTION' | 'STEP';
export type AnnotationStatus = 'VISIBLE' | 'DISMISSED' | 'ACCEPTED';

export interface AnnotationDto {
  id: number;
  runId: string;
  line: number;
  type: AnnotationType;
  text: string;
  latex: string | null;
  status: AnnotationStatus;
  mistakeId: number | null;
}

export interface TraceDto {
  runId?: string;
  seq: number;
  tool: string;
  durationMs: number;
  summary: string;
  status: 'OK' | 'ERROR';
  createdAt?: string;
}

export interface AgentResultEvent {
  runId: string;
  mode?: AgentMode;
  annotations?: AnnotationDto[];
  error?: string;
}

export interface MemoryChangedEvent {
  notebookId: number;
  changed: boolean;
}

export interface PageDto {
  id: number;
  notebookId: number;
  pageNo: number;
  kind: PageKind;
  background: PageBackground;
  backgroundUrl: string | null;
  drawings: DrawingDto[];
  annotations: AnnotationDto[];
}

// ── 5. Cheat Sheet ────────────────────────────────────────────

export type CheatSheetKind = 'FORMULA' | 'HIGHLIGHT' | 'CONCEPT';

export interface CheatSheetItemDto {
  id: number;
  kind: CheatSheetKind;
  title: string;
  content: string;
  latex: string | null;
  sourcePageId: number | null;
  updatedAt: string;
}

// ── 6. Hatalar ve Aralıklı Tekrar ─────────────────────────────

export type MistakeKind = 'ERROR' | 'MISSING' | 'CONCEPT' | 'CARELESS' | 'NOTATION' | string;

export interface MistakeDto {
  id: number;
  kind: MistakeKind;
  concept: string;
  rootCause: string | null;
  count: number;
  weight: number;
  severity: number;
  lastSeen: string;
  reviewStep: number;
  nextReviewAt: string | null;
  reviewQuestion: string | null;
  learnedAt: string | null;
}

export interface ReviewAnswerRequest {
  correct: boolean;
}

// ── 7. PDF Belgeleri ──────────────────────────────────────────

export type DocumentStatus = 'UPLOADED' | 'EXTRACTING' | 'READY' | 'FAILED';

export interface DocumentDto {
  id: number;
  notebookId: number;
  filename: string;
  pageCount: number;
  sizeBytes: number;
  status: DocumentStatus;
}

// ── 8. Harf Kalibrasyonu (Glyphs) ─────────────────────────────

export interface GlyphDto {
  ch: string;
  sampleNo: 1 | 2 | number;
  data: { points?: StrokePoint[][] | [number, number][]; strokes?: [number, number][][] };
  width: number;
  height: number;
  baseline: number;
}

export interface SaveGlyphsRequest {
  complete: boolean;
  glyphs: GlyphDto[];
}

// ── Hata ve İstemci Tipleri ───────────────────────────────────

export interface ApiErrorBody {
  status: number;
  error: string;
  path?: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly path?: string;

  constructor(status: number, message: string, path?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.path = path;
  }
}

export type ConnectionMode = 'live' | 'mock';
export type ToolKind = 'SELECT' | 'PEN' | 'HIGHLIGHTER' | 'TEXT' | 'ERASER';
export type AppView = 'HOME' | 'NOTEBOOK' | 'REVIEWS' | 'MISTAKES';

export interface PaperDisplaySettings {
  defaultBackground: PageBackground;
  showLineNumbers: boolean;
  guideOpacity: number; // 0.05 - 0.5
  pdfOpacity: number; // 0.25 - 1
  pdfInvert: boolean;
}

export interface ToolSettings {
  tool: ToolKind;
  color: string;
  width: number;
  highlighterColor: string;
  highlighterWidth: number;
  fontSize: number;
}

export function isPenData(data: DrawingData): data is PenDrawingData {
  return 'points' in data && Array.isArray(data.points);
}

export function isTextData(data: DrawingData): data is TextDrawingData {
  return 'text' in data && typeof data.text === 'string';
}
