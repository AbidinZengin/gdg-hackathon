import { uuid } from '../utils/uuid';
import { yToLine } from '../config/brand';
import type { NotaApi } from './client';
import {
  ApiError,
  isTextData,
  type AgentResultEvent,
  type AnnotationDto,
  type CheatSheetItemDto,
  type DocumentDto,
  type DrawingDto,
  type DrawingMessage,
  type FolderDto,
  type GlyphDto,
  type MemoryChangedEvent,
  type MistakeDto,
  type NotebookDto,
  type PageBackground,
  type PageDto,
  type PageKind,
  type PageSummaryDto,
  type TraceDto,
  type UserDto,
} from './types';

interface MockPageRecord {
  id: number;
  notebookId: number;
  pageNo: number;
  kind: PageKind;
  background: PageBackground;
  pdfPageNo: number | null;
  documentId: number | null;
  backgroundDataUrl: string | null;
  drawings: DrawingDto[];
  deletedDrawingIds: Set<string>;
  annotations: AnnotationDto[];
}

export interface MockEventHandlers {
  onDrawing: (pageId: number, msg: DrawingMessage) => void;
  onTrace: (pageId: number, trace: TraceDto) => void;
  onResult: (pageId: number, result: AgentResultEvent) => void;
  onMemory: (userId: number, event: MemoryChangedEvent) => void;
  onReview: (userId: number, mistake: MistakeDto) => void;
}

const nowIso = () => new Date().toISOString();

function createMockPdfPreviewUrl(filename: string, pageNum: number, total: number): string {
  const safeName = filename.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1414" viewBox="0 0 1000 1414">
      <rect width="1000" height="1414" fill="#ffffff"/>
      <rect x="72" y="64" width="856" height="58" rx="12" fill="#f4f4f5"/>
      <text x="96" y="101" font-family="sans-serif" font-size="22" font-weight="600" fill="#18181b">${safeName}</text>
      <text x="898" y="100" text-anchor="end" font-family="monospace" font-size="18" fill="#71717a">PDF ${pageNum}/${total}</text>
      <line x1="72" y1="152" x2="928" y2="152" stroke="#e4e4e7" stroke-width="2"/>
      <text x="72" y="218" font-family="sans-serif" font-size="30" font-weight="700" fill="#09090b">Section ${pageNum}: Derivative Rules &amp; Applications</text>
      <text x="72" y="274" font-family="sans-serif" font-size="22" fill="#3f3f46">1. Apply the chain rule when differentiating composite functions:</text>
      <rect x="72" y="308" width="856" height="86" rx="14" fill="#fafafa" stroke="#e4e4e7" stroke-width="1.5"/>
      <text x="500" y="360" text-anchor="middle" font-family="monospace" font-size="28" fill="#18181b">(f ∘ g)'(x) = f'(g(x)) · g'(x)</text>
      <text x="72" y="458" font-family="sans-serif" font-size="22" fill="#3f3f46">2. Example ${pageNum}: Compute the derivative of the function below.</text>
      <text x="104" y="514" font-family="monospace" font-size="24" fill="#09090b">h(x) = sin(3x² + 1)  ⇒  h'(x) = ?</text>
      <rect x="72" y="560" width="856" height="240" rx="16" fill="#fcfcfd" stroke="#d4d4d8" stroke-dasharray="6 6" stroke-width="1.5"/>
      <text x="96" y="602" font-family="sans-serif" font-size="16" fill="#a1a1aa">Workspace — Write or sketch your solution directly over this layer.</text>
      <text x="72" y="886" font-family="sans-serif" font-size="20" font-weight="600" fill="#18181b">Reminder</text>
      <line x1="72" y1="908" x2="928" y2="908" stroke="#f4f4f5" stroke-width="2"/>
      <text x="72" y="950" font-family="sans-serif" font-size="19" fill="#52525b">• Remember to multiply by the inner derivative g'(x).</text>
      <text x="72" y="990" font-family="sans-serif" font-size="19" fill="#52525b">• Angles in trigonometric expressions are in radians.</text>
      <text x="500" y="1364" text-anchor="middle" font-family="monospace" font-size="16" fill="#a1a1aa">— ${pageNum} —</text>
    </svg>
  `.trim();
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

class MockNotebookStore implements NotaApi {
  private user: UserDto = {
    id: 1,
    name: 'Guest',
    language: 'en',
    level: 'orta',
    feedbackStyle: 'puf_nokta',
    calibratedAt: null,
  };

  private nextFolderId = 4;
  private nextNotebookId = 4;
  private nextPageId = 4;
  private nextDocId = 2;
  private nextAnnotationId = 10;
  private nextSeq = 10;

  private folders: FolderDto[] = [
    { id: 1, parentId: null, name: 'School' },
    { id: 2, parentId: 1, name: 'Calculus I' },
    { id: 3, parentId: 1, name: 'Fizik' },
  ];

  private notebooks: NotebookDto[] = [
    {
      id: 1,
      folderId: 2,
      title: 'Derivatives Practice',
      description: 'Chain rule and trigonometric derivative exercises',
      updatedAt: nowIso(),
    },
    {
      id: 2,
      folderId: null,
      title: 'Quick Notes',
      description: 'Daily scratchpad & quick thoughts',
      updatedAt: new Date(Date.now() - 3600_000 * 5).toISOString(),
    },
    {
      id: 3,
      folderId: 3,
      title: 'Kinematics Summary',
      description: 'Constant acceleration motion formulas',
      updatedAt: new Date(Date.now() - 3600_000 * 24).toISOString(),
    },
  ];

  private documents: DocumentDto[] = [
    {
      id: 1,
      notebookId: 1,
      filename: 'calculus_derivatives_week3.pdf',
      pageCount: 1,
      sizeBytes: 1_248_640,
      status: 'READY',
    },
  ];

  private pages: MockPageRecord[] = [
    {
      id: 1,
      notebookId: 1,
      pageNo: 1,
      kind: 'BLANK',
      background: 'LINED',
      pdfPageNo: null,
      documentId: null,
      backgroundDataUrl: null,
      deletedDrawingIds: new Set(),
      drawings: [
        {
          id: 'seed-t1',
          seq: 1,
          type: 'TEXT',
          lineFrom: 2,
          lineTo: 2,
          deviceId: 'demo-seed',
          data: {
            x: 88,
            y: 44,
            width: 680,
            text: 'Composite Function Derivative — Example 1',
            fontSize: 24,
            color: '#18181b',
          },
        },
        {
          id: 'seed-t2',
          seq: 2,
          type: 'TEXT',
          lineFrom: 4,
          lineTo: 4,
          deviceId: 'demo-seed',
          data: {
            x: 88,
            y: 124,
            width: 560,
            text: 'f(x) = sin(x²)',
            fontSize: 26,
            color: '#09090b',
          },
        },
        {
          id: 'seed-t3',
          seq: 3,
          type: 'TEXT',
          lineFrom: 6,
          lineTo: 6,
          deviceId: 'demo-seed',
          data: {
            x: 88,
            y: 204,
            width: 560,
            text: "f'(x) = cos(x²)",
            fontSize: 26,
            color: '#09090b',
          },
        },
      ],
      annotations: [
        {
          id: 1,
          runId: 'seed-run-1',
          line: 6,
          type: 'MISSING',
          text: 'Missing inner derivative (2x). This is the 2nd time you missed this step.',
          latex: "f'(x)=\\cos(x^2)\\cdot 2x",
          status: 'VISIBLE',
          mistakeId: 1,
        },
      ],
    },
    {
      id: 2,
      notebookId: 1,
      pageNo: 2,
      kind: 'PDF',
      background: 'PLAIN',
      pdfPageNo: 1,
      documentId: 1,
      backgroundDataUrl: createMockPdfPreviewUrl('calculus_derivatives_week3.pdf', 1, 1),
      deletedDrawingIds: new Set(),
      drawings: [],
      annotations: [],
    },
    {
      id: 3,
      notebookId: 2,
      pageNo: 1,
      kind: 'BLANK',
      background: 'GRID',
      pdfPageNo: null,
      documentId: null,
      backgroundDataUrl: null,
      deletedDrawingIds: new Set(),
      drawings: [
        {
          id: 'seed-t4',
          seq: 4,
          type: 'TEXT',
          lineFrom: 3,
          lineTo: 3,
          deviceId: 'demo-seed',
          data: {
            x: 88,
            y: 86,
            width: 680,
            text: 'Weekly Study Plan',
            fontSize: 24,
            color: '#18181b',
          },
        },
      ],
      annotations: [],
    },
  ];

  private cheatSheet: Record<number, CheatSheetItemDto[]> = {
    1: [
      {
        id: 1,
        kind: 'FORMULA',
        title: 'Power rule',
        content: 'Bring the exponent down and reduce it by one.',
        latex: '\\frac{d}{dx}x^n = n x^{n-1}',
        sourcePageId: 1,
        updatedAt: nowIso(),
      },
      {
        id: 2,
        kind: 'FORMULA',
        title: 'Derivative of sine',
        content: 'The derivative of sin(x) is cos(x).',
        latex: '\\frac{d}{dx}\\sin x = \\cos x',
        sourcePageId: 1,
        updatedAt: nowIso(),
      },
      {
        id: 3,
        kind: 'CONCEPT',
        title: 'Chain rule',
        content: 'Multiply the derivative of the outer function by the inner derivative.',
        latex: "(f(g(x)))' = f'(g(x)) \\cdot g'(x)",
        sourcePageId: 2,
        updatedAt: nowIso(),
      },
    ],
  };

  private mistakes: MistakeDto[] = [
    {
      id: 1,
      kind: 'MISSING',
      concept: 'Chain rule — inner derivative',
      rootCause: 'Forgot to multiply by the inner function derivative.',
      count: 2,
      weight: 2,
      severity: 4,
      lastSeen: new Date(Date.now() - 3600_000 * 12).toISOString(),
      reviewStep: 0,
      nextReviewAt: new Date(Date.now() - 60_000).toISOString(),
      reviewQuestion: 'Find the derivative of h(x) = sin(3x² + 1) with respect to x step by step.',
      learnedAt: null,
    },
    {
      id: 2,
      kind: 'ERROR',
      concept: 'Quotient rule sign error',
      rootCause: "Reversed the sign of the f(x)·g'(x) term in the numerator.",
      count: 1,
      weight: 1,
      severity: 2,
      lastSeen: new Date(Date.now() - 3600_000 * 48).toISOString(),
      reviewStep: 1,
      nextReviewAt: new Date(Date.now() + 3600_000 * 36).toISOString(),
      reviewQuestion: 'Differentiate f(x) = x / (x + 1) using the quotient rule.',
      learnedAt: null,
    },
  ];

  private glyphs: GlyphDto[] = [];
  private traces: Record<string, TraceDto[]> = {
    'seed-run-1': [
      { seq: 1, tool: 'read_handwriting', durationMs: 610, summary: 'Read 3 text lines', status: 'OK', createdAt: nowIso() },
      { seq: 2, tool: 'verify_math', durationMs: 240, summary: "f'(x)=cos(x²) is not equivalent to expected result", status: 'OK', createdAt: nowIso() },
      { seq: 3, tool: 'search_memory', durationMs: 95, summary: 'Found similar past mistake: Chain rule', status: 'OK', createdAt: nowIso() },
      { seq: 4, tool: 'done', durationMs: 980, summary: 'Completed (1 note added)', status: 'OK', createdAt: nowIso() },
    ],
  };

  private eventHandlers: MockEventHandlers | null = null;

  setEventHandlers(handlers: MockEventHandlers | null) {
    this.eventHandlers = handlers;
  }

  private wait(ms = 90): Promise<void> {
    return new Promise((r) => setTimeout(r, ms));
  }

  private renumberNotebookPages(notebookId: number) {
    const list = this.pages
      .filter((p) => p.notebookId === notebookId)
      .sort((a, b) => a.pageNo - b.pageNo);
    list.forEach((p, idx) => {
      p.pageNo = idx + 1;
    });
  }

  private isDescendant(candidateId: number, ancestorId: number): boolean {
    let curr = this.folders.find((f) => f.id === candidateId);
    while (curr && curr.parentId !== null) {
      if (curr.parentId === ancestorId) return true;
      curr = this.folders.find((f) => f.id === curr?.parentId);
    }
    return false;
  }

  async demoLogin() {
    await this.wait(60);
    return { userId: this.user.id, name: this.user.name };
  }

  async getUser(userId: number) {
    await this.wait(40);
    if (userId !== this.user.id) throw new ApiError(404, 'Kullanıcı bulunamadı');
    return { ...this.user };
  }

  async updatePreferences(userId: number, body: { language?: string; level?: string; feedbackStyle?: string }) {
    await this.wait(60);
    if (userId !== this.user.id) throw new ApiError(404, 'Kullanıcı bulunamadı');
    this.user = {
      ...this.user,
      language: body.language ?? this.user.language,
      level: body.level ?? this.user.level,
      feedbackStyle: body.feedbackStyle ?? this.user.feedbackStyle,
    };
    return { ...this.user };
  }

  async getLibrary() {
    await this.wait(60);
    return {
      folders: this.folders.map((f) => ({ ...f })),
      notebooks: this.notebooks.map((n) => ({ ...n })),
    };
  }

  async createFolder(body: { userId: number; parentId: number | null; name: string }) {
    await this.wait(70);
    const folder: FolderDto = {
      id: this.nextFolderId++,
      parentId: body.parentId ?? null,
      name: body.name.trim(),
    };
    this.folders.push(folder);
    return { ...folder };
  }

  async updateFolder(id: number, body: { name?: string; parentId?: number; moveToRoot?: boolean }) {
    await this.wait(70);
    const folder = this.folders.find((f) => f.id === id);
    if (!folder) throw new ApiError(404, 'Klasör bulunamadı');
    if (body.name !== undefined && body.name.trim()) {
      folder.name = body.name.trim();
    }
    if (body.moveToRoot) {
      folder.parentId = null;
    } else if (body.parentId !== undefined) {
      if (body.parentId === id || this.isDescendant(body.parentId, id)) {
        throw new ApiError(400, 'Klasör kendi alt klasörüne taşınamaz');
      }
      folder.parentId = body.parentId;
    }
    return { ...folder };
  }

  async deleteFolder(id: number) {
    await this.wait(80);
    const exists = this.folders.some((f) => f.id === id);
    if (!exists) throw new ApiError(404, 'Klasör bulunamadı');
    const toRemove = new Set<number>([id]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const f of this.folders) {
        if (f.parentId !== null && toRemove.has(f.parentId) && !toRemove.has(f.id)) {
          toRemove.add(f.id);
          changed = true;
        }
      }
    }
    const removedNbIds = new Set(this.notebooks.filter((n) => n.folderId !== null && toRemove.has(n.folderId)).map((n) => n.id));
    this.folders = this.folders.filter((f) => !toRemove.has(f.id));
    this.notebooks = this.notebooks.filter((n) => !removedNbIds.has(n.id));
    this.pages = this.pages.filter((p) => !removedNbIds.has(p.notebookId));
    this.documents = this.documents.filter((d) => !removedNbIds.has(d.notebookId));
  }

  async createNotebook(body: { userId: number; folderId: number | null; title: string; description?: string | null }) {
    await this.wait(70);
    const nb: NotebookDto = {
      id: this.nextNotebookId++,
      folderId: body.folderId ?? null,
      title: body.title.trim(),
      description: body.description ?? null,
      updatedAt: nowIso(),
    };
    this.notebooks.unshift(nb);
    this.pages.push({
      id: this.nextPageId++,
      notebookId: nb.id,
      pageNo: 1,
      kind: 'BLANK',
      background: 'LINED',
      pdfPageNo: null,
      documentId: null,
      backgroundDataUrl: null,
      drawings: [],
      deletedDrawingIds: new Set(),
      annotations: [],
    });
    return { ...nb };
  }

  async updateNotebook(id: number, body: { title?: string; description?: string | null; folderId?: number; moveToRoot?: boolean }) {
    await this.wait(60);
    const nb = this.notebooks.find((n) => n.id === id);
    if (!nb) throw new ApiError(404, 'Defter bulunamadı');
    if (body.title !== undefined && body.title.trim()) nb.title = body.title.trim();
    if (body.description !== undefined) nb.description = body.description;
    if (body.moveToRoot) nb.folderId = null;
    else if (body.folderId !== undefined) nb.folderId = body.folderId;
    nb.updatedAt = nowIso();
    return { ...nb };
  }

  async deleteNotebook(id: number) {
    await this.wait(70);
    const idx = this.notebooks.findIndex((n) => n.id === id);
    if (idx === -1) throw new ApiError(404, 'Defter bulunamadı');
    this.notebooks.splice(idx, 1);
    this.pages = this.pages.filter((p) => p.notebookId !== id);
    this.documents = this.documents.filter((d) => d.notebookId !== id);
    delete this.cheatSheet[id];
  }

  async getPages(notebookId: number): Promise<PageSummaryDto[]> {
    await this.wait(50);
    return this.pages
      .filter((p) => p.notebookId === notebookId)
      .sort((a, b) => a.pageNo - b.pageNo)
      .map((p) => ({
        id: p.id,
        pageNo: p.pageNo,
        kind: p.kind,
        background: p.background,
        pdfPageNo: p.pdfPageNo,
      }));
  }

  async createPage(notebookId: number, body?: { background?: PageBackground }): Promise<PageSummaryDto> {
    await this.wait(60);
    const existing = this.pages.filter((p) => p.notebookId === notebookId);
    const page: MockPageRecord = {
      id: this.nextPageId++,
      notebookId,
      pageNo: existing.length + 1,
      kind: 'BLANK',
      background: body?.background ?? 'LINED',
      pdfPageNo: null,
      documentId: null,
      backgroundDataUrl: null,
      drawings: [],
      deletedDrawingIds: new Set(),
      annotations: [],
    };
    this.pages.push(page);
    return {
      id: page.id,
      pageNo: page.pageNo,
      kind: page.kind,
      background: page.background,
      pdfPageNo: page.pdfPageNo,
    };
  }

  async deletePage(pageId: number) {
    await this.wait(60);
    const page = this.pages.find((p) => p.id === pageId);
    if (!page) throw new ApiError(404, 'Sayfa bulunamadı');
    this.pages = this.pages.filter((p) => p.id !== pageId);
    this.renumberNotebookPages(page.notebookId);
  }

  async getPage(pageId: number): Promise<PageDto> {
    await this.wait(50);
    const p = this.pages.find((x) => x.id === pageId);
    if (!p) throw new ApiError(404, 'Sayfa bulunamadı');
    return {
      id: p.id,
      notebookId: p.notebookId,
      pageNo: p.pageNo,
      kind: p.kind,
      background: p.background,
      backgroundUrl: p.kind === 'PDF' ? p.backgroundDataUrl : null,
      drawings: p.drawings.filter((d) => !p.deletedDrawingIds.has(d.id)).map((d) => ({ ...d })),
      annotations: p.annotations.filter((a) => a.status !== 'DISMISSED').map((a) => ({ ...a })),
    };
  }

  getPageBackgroundUrl(pageId: number): string {
    const p = this.pages.find((x) => x.id === pageId);
    return p?.backgroundDataUrl ?? '';
  }

  applyDrawingMessage(pageId: number, msg: DrawingMessage) {
    const p = this.pages.find((x) => x.id === pageId);
    if (!p) return;

    if (msg.op === 'ADD' && msg.type && msg.data) {
      if (p.drawings.some((d) => d.id === msg.id)) return;
      let lineFrom = 1;
      let lineTo = 1;
      if (isTextData(msg.data)) {
        lineFrom = yToLine(msg.data.y);
        lineTo = lineFrom;
      } else if (msg.data.points.length > 0) {
        const ys = msg.data.points.map((pt) => pt[1]);
        lineFrom = yToLine(Math.min(...ys));
        lineTo = yToLine(Math.max(...ys));
      }
      p.drawings.push({
        id: msg.id,
        seq: this.nextSeq++,
        type: msg.type,
        lineFrom,
        lineTo,
        deviceId: msg.deviceId ?? 'mock-device',
        data: msg.data,
      });
    } else if (msg.op === 'UPDATE' && msg.data) {
      const target = p.drawings.find((d) => d.id === msg.id);
      if (target) {
        target.data = msg.data;
        if (isTextData(msg.data)) {
          target.lineFrom = yToLine(msg.data.y);
          target.lineTo = target.lineFrom;
        }
      }
    } else if (msg.op === 'DELETE') {
      p.deletedDrawingIds.add(msg.id);
    } else if (msg.op === 'RESTORE') {
      p.deletedDrawingIds.delete(msg.id);
    }

    this.eventHandlers?.onDrawing(pageId, msg);
  }

  async runAgent(body: { userId: number; pageId: number; mode: 'CHECK' | 'CONTINUE' | 'SOLVE' }) {
    await this.wait(60);
    const runId = uuid();
    const page = this.pages.find((p) => p.id === body.pageId);
    if (!page) throw new ApiError(404, 'Sayfa bulunamadı');

    this.traces[runId] = [];
    const steps: Array<{ tool: string; ms: number; summary: string }> =
      body.mode === 'CHECK'
        ? [
            { tool: 'read_handwriting', ms: 420, summary: `Analyzed ${page.drawings.length} items` },
            { tool: 'verify_math', ms: 190, summary: 'Verified step equivalence with SymPy' },
            { tool: 'search_memory', ms: 85, summary: 'Checked past mistake history' },
          ]
        : body.mode === 'CONTINUE'
          ? [
              { tool: 'read_handwriting', ms: 340, summary: 'Read last line context' },
              { tool: 'predict_next_step', ms: 210, summary: 'Generated next mathematical step' },
            ]
          : [
              { tool: 'read_handwriting', ms: 410, summary: 'Parsed problem expression' },
              { tool: 'solve_stepwise', ms: 290, summary: 'Generated 3 step-by-step solution stages' },
            ];

    let seq = 0;
    steps.forEach((step, idx) => {
      setTimeout(() => {
        seq += 1;
        const row: TraceDto = {
          runId,
          seq,
          tool: step.tool,
          durationMs: step.ms,
          summary: step.summary,
          status: 'OK',
          createdAt: nowIso(),
        };
        this.traces[runId].push(row);
        this.eventHandlers?.onTrace(body.pageId, row);
      }, 280 * (idx + 1));
    });

    setTimeout(() => {
      const targetLine = page.drawings.length > 0 ? Math.min(30, page.drawings[page.drawings.length - 1].lineTo) : 6;
      const newAnns: AnnotationDto[] =
        body.mode === 'CHECK'
          ? [
              {
                id: this.nextAnnotationId++,
                runId,
                line: targetLine,
                type: 'ALTERNATIVE',
                text: 'You can substitute u = x² to write d(sin u)/dx = cos(u)·u′ more cleanly.',
                latex: 'u = x^2 \\Rightarrow \\frac{dy}{dx} = \\cos(u)\\cdot 2x',
                status: 'VISIBLE',
                mistakeId: 1,
              },
              {
                id: this.nextAnnotationId++,
                runId,
                line: Math.min(34, targetLine + 2),
                type: 'EXTRA',
                text: 'No extra constant factor is needed here; just multiply by the inner derivative.',
                latex: null,
                status: 'VISIBLE',
                mistakeId: null,
              },
            ]
          : body.mode === 'CONTINUE'
            ? [
                {
                  id: this.nextAnnotationId++,
                  runId,
                  line: Math.min(34, targetLine + 1),
                  type: 'SUGGESTION',
                  text: '= cos(x²) · 2x',
                  latex: '= \\cos(x^2) \\cdot 2x',
                  status: 'VISIBLE',
                  mistakeId: null,
                },
              ]
            : [
                {
                  id: this.nextAnnotationId++,
                  runId,
                  line: Math.min(30, targetLine + 1),
                  type: 'STEP',
                  text: 'Step 1: Define outer function sin(u) and inner function u = x².',
                  latex: 'u = x^2',
                  status: 'VISIBLE',
                  mistakeId: null,
                },
                {
                  id: this.nextAnnotationId++,
                  runId,
                  line: Math.min(32, targetLine + 3),
                  type: 'STEP',
                  text: 'Step 2: Differentiate both parts separately.',
                  latex: "\\frac{dy}{du} = \\cos(u), \\quad \\frac{du}{dx} = 2x",
                  status: 'VISIBLE',
                  mistakeId: null,
                },
                {
                  id: this.nextAnnotationId++,
                  runId,
                  line: Math.min(34, targetLine + 5),
                  type: 'STEP',
                  text: 'Step 3: Multiply via the chain rule and substitute u = x² back.',
                  latex: "f'(x) = 2x\\cos(x^2)",
                  status: 'VISIBLE',
                  mistakeId: null,
                },
              ];

      page.annotations.push(...newAnns);
      const doneRow: TraceDto = {
        runId,
        seq: seq + 1,
        tool: 'done',
        durationMs: steps.reduce((a, b) => a + b.ms, 0),
        summary: 'Completed (mock mode)',
        status: 'OK',
        createdAt: nowIso(),
      };
      this.traces[runId].push(doneRow);
      this.eventHandlers?.onTrace(body.pageId, doneRow);
      this.eventHandlers?.onResult(body.pageId, {
        runId,
        mode: body.mode,
        annotations: newAnns,
      });
      this.eventHandlers?.onMemory(body.userId, { notebookId: page.notebookId, changed: true });
    }, 280 * (steps.length + 1) + 120);

    return { runId };
  }

  async getRunTrace(runId: string) {
    await this.wait(40);
    return (this.traces[runId] ?? []).map((t) => ({ ...t }));
  }

  async dismissAnnotation(annotationId: number) {
    await this.wait(40);
    for (const p of this.pages) {
      const a = p.annotations.find((x) => x.id === annotationId);
      if (a) {
        a.status = 'DISMISSED';
        return { ...a };
      }
    }
    throw new ApiError(404, 'Not bulunamadı');
  }

  async acceptAnnotation(annotationId: number) {
    await this.wait(40);
    for (const p of this.pages) {
      const a = p.annotations.find((x) => x.id === annotationId);
      if (a) {
        a.status = 'ACCEPTED';
        return { ...a };
      }
    }
    throw new ApiError(404, 'Not bulunamadı');
  }

  async getCheatSheet(notebookId: number) {
    await this.wait(50);
    return (this.cheatSheet[notebookId] ?? []).map((c) => ({ ...c }));
  }

  async getMistakes() {
    await this.wait(50);
    return [...this.mistakes].sort((a, b) => b.severity - a.severity).map((m) => ({ ...m }));
  }

  async getReviewsToday() {
    await this.wait(50);
    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);
    return this.mistakes
      .filter((m) => !m.learnedAt && (!m.nextReviewAt || new Date(m.nextReviewAt).getTime() <= endOfDay.getTime()))
      .map((m) => ({ ...m }));
  }

  async answerReview(mistakeId: number, correct: boolean) {
    await this.wait(70);
    const m = this.mistakes.find((x) => x.id === mistakeId);
    if (!m) throw new ApiError(404, 'Hata kaydı bulunamadı');
    const intervals = [1, 3, 7, 14];
    if (correct) {
      if (m.reviewStep >= intervals.length - 1) {
        m.learnedAt = nowIso();
        m.nextReviewAt = null;
      } else {
        m.reviewStep += 1;
        m.nextReviewAt = new Date(Date.now() + intervals[m.reviewStep] * 86400_000).toISOString();
      }
    } else {
      m.reviewStep = 0;
      m.nextReviewAt = new Date(Date.now() + 86400_000).toISOString();
    }
    m.lastSeen = nowIso();
    return { ...m };
  }

  async uploadDocument(notebookId: number, userId: number, file: File) {
    await this.wait(100);
    if (file.size > 20 * 1024 * 1024) {
      throw new ApiError(413, 'Dosya boyutu 20 MB sınırını aşıyor');
    }
    const doc: DocumentDto = {
      id: this.nextDocId++,
      notebookId,
      filename: file.name,
      pageCount: 0,
      sizeBytes: file.size,
      status: 'UPLOADED',
    };
    this.documents.unshift(doc);

    setTimeout(() => {
      doc.status = 'EXTRACTING';
      this.eventHandlers?.onMemory(userId, { notebookId, changed: true });
    }, 350);

    setTimeout(() => {
      const generatedPages = 2;
      const existingCount = this.pages.filter((p) => p.notebookId === notebookId).length;
      for (let i = 1; i <= generatedPages; i++) {
        this.pages.push({
          id: this.nextPageId++,
          notebookId,
          pageNo: existingCount + i,
          kind: 'PDF',
          background: 'PLAIN',
          pdfPageNo: i,
          documentId: doc.id,
          backgroundDataUrl: createMockPdfPreviewUrl(file.name, i, generatedPages),
          drawings: [],
          deletedDrawingIds: new Set(),
          annotations: [],
        });
      }
      doc.pageCount = generatedPages;
      doc.status = 'READY';
      this.eventHandlers?.onMemory(userId, { notebookId, changed: true });
    }, 1150);

    return { ...doc };
  }

  async getDocuments(notebookId: number) {
    await this.wait(50);
    return this.documents.filter((d) => d.notebookId === notebookId).map((d) => ({ ...d }));
  }

  async deleteDocument(documentId: number) {
    await this.wait(80);
    const doc = this.documents.find((d) => d.id === documentId);
    if (!doc) throw new ApiError(404, 'PDF belgesi bulunamadı');
    this.documents = this.documents.filter((d) => d.id !== documentId);
    this.pages = this.pages.filter((p) => p.documentId !== documentId);
    this.renumberNotebookPages(doc.notebookId);
  }

  async getGlyphs() {
    await this.wait(40);
    return this.glyphs.map((g) => ({ ...g }));
  }

  async saveGlyphs(_userId: number, body: { complete: boolean; glyphs: GlyphDto[] }) {
    await this.wait(70);
    for (const incoming of body.glyphs) {
      const idx = this.glyphs.findIndex((g) => g.ch === incoming.ch && g.sampleNo === incoming.sampleNo);
      if (idx >= 0) this.glyphs[idx] = { ...incoming };
      else this.glyphs.push({ ...incoming });
    }
    if (body.complete) {
      this.user.calibratedAt = nowIso();
    }
    return this.glyphs.map((g) => ({ ...g }));
  }
}

export const mockStore = new MockNotebookStore();
