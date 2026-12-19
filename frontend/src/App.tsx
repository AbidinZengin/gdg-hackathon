import { uuid } from './utils/uuid';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { bootstrapSession, getApi, setConnectionMode } from './api/service';
import type {
  AgentMode,
  AnnotationDto,
  AppView,
  CheatSheetItemDto,
  ConnectionMode,
  DocumentDto,
  DrawingMessage,
  FolderDto,
  GlyphDto,
  LibraryDto,
  MistakeDto,
  NotebookDto,
  PageBackground,
  PageDto,
  PageSummaryDto,
  PaperDisplaySettings,
  ToolSettings,
  TraceDto,
  UpdatePreferencesRequest,
  UserDto,
} from './api/types';
import { realtime, type WsStatus } from './api/ws';
import { ConfirmDialog } from './components/ConfirmDialog.tsx';
import { HomeView } from './components/HomeView';
import { InspectorDrawer } from './components/InspectorDrawer';
import { LoginView } from './components/LoginView';
import { ModalInputDialog } from './components/ModalInputDialog';
import { usedGlyphs, suggestionPosition } from './components/PersonalText';
import { NotebookWorkspace } from './components/NotebookWorkspace';
import { ReviewsMistakesView } from './components/ReviewsMistakesView';
import { SettingsModal } from './components/SettingsModal';
import { Sidebar } from './components/Sidebar';
import { TopNavbar } from './components/TopNavbar';
import { yToLine } from './config/brand';
import { computeLastLineBox, renderPageToBase64 } from './utils/canvasExport';
import {
  clearSessionUser,
  getOrCreateDeviceId,
  loadPaperSettings,
  loadSessionUser,
  loadToolSettings,
  savePaperSettings,
  saveSessionUser,
  saveToolSettings,
  type StoredSessionUser,
} from './utils/device';

interface UndoEntry {
  kind: 'ADD' | 'DELETE';
  id: string;
}

type ConfirmState = {
  title: string;
  description: string;
  confirmLabel?: string;
  action: () => Promise<void>;
} | null;

type InputModalState = {
  title: string;
  label: string;
  placeholder: string;
  initialValue?: string;
  confirmLabel: string;
  onSubmit: (val: string) => Promise<void>;
} | null;

interface ToastItem {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'error';
}

export default function App() {
  const deviceId = useMemo(() => getOrCreateDeviceId(), []);
  const [sessionUser, setSessionUser] = useState<StoredSessionUser | null>(() => loadSessionUser());
  const [booting, setBooting] = useState(() => loadSessionUser() !== null);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [connectionMode, setModeState] = useState<ConnectionMode>('mock');
  const [wsStatus, setWsStatus] = useState<WsStatus>('disconnected');
  const [userId, setUserId] = useState<number | null>(null);
  const [user, setUser] = useState<UserDto | null>(null);

  const [library, setLibrary] = useState<LibraryDto>({ folders: [], notebooks: [] });
  const [reviewsToday, setReviewsToday] = useState<MistakeDto[]>([]);
  const [mistakes, setMistakes] = useState<MistakeDto[]>([]);
  const [glyphs, setGlyphs] = useState<GlyphDto[]>([]);

  const [view, setView] = useState<AppView>('HOME');
  const [activeNotebookId, setActiveNotebookId] = useState<number | null>(null);
  const [pages, setPages] = useState<PageSummaryDto[]>([]);
  const [activePage, setActivePage] = useState<PageDto | null>(null);
  const [documents, setDocuments] = useState<DocumentDto[]>([]);
  const [recentDocuments, setRecentDocuments] = useState<DocumentDto[]>([]);
  const [cheatSheet, setCheatSheet] = useState<CheatSheetItemDto[]>([]);
  const [traceRows, setTraceRows] = useState<TraceDto[]>([]);
  const [agentRunning, setAgentRunning] = useState<AgentMode | null>(null);

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'preferences' | 'calibration' | 'studio'>(
    'preferences'
  );

  const [toolSettings, setToolSettings] = useState<ToolSettings>(() => loadToolSettings());
  const [paperSettings, setPaperSettings] = useState<PaperDisplaySettings>(() => loadPaperSettings());

  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);
  const [redoStack, setRedoStack] = useState<UndoEntry[]>([]);

  const [confirmState, setConfirmState] = useState<ConfirmState>(null);
  const [inputModal, setInputModal] = useState<InputModalState>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const activeNotebookIdRef = useRef<number | null>(null);
  activeNotebookIdRef.current = activeNotebookId;

  const pushToast = useCallback((message: string, tone: ToastItem['tone'] = 'info') => {
    const id = uuid();
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const updateToolSettings = useCallback((next: ToolSettings) => {
    setToolSettings(next);
    saveToolSettings(next);
  }, []);

  const updatePaperSettings = useCallback((next: PaperDisplaySettings) => {
    setPaperSettings(next);
    savePaperSettings(next);
  }, []);

  const loadUserAndLibrary = useCallback(async (uid: number) => {
    const api = getApi();
    const [u, lib, rev, mst, gl] = await Promise.all([
      api.getUser(uid),
      api.getLibrary(uid),
      api.getReviewsToday(uid),
      api.getMistakes(uid),
      api.getGlyphs(uid),
    ]);
    setUser(u);
    setLibrary(lib);
    setReviewsToday(rev);
    setMistakes(mst);
    setGlyphs(gl);

    // İlk defterin son PDF belgelerini ana sayfa için çek
    if (lib.notebooks.length > 0) {
      try {
        const docs = await api.getDocuments(lib.notebooks[0].id);
        setRecentDocuments(docs);
      } catch {
        setRecentDocuments([]);
      }
    } else {
      setRecentDocuments([]);
    }
  }, []);

  const loadNotebookMeta = useCallback(async (notebookId: number, keepPageId?: number | null) => {
    const api = getApi();
    const [pageList, docs, sheet] = await Promise.all([
      api.getPages(notebookId),
      api.getDocuments(notebookId),
      api.getCheatSheet(notebookId),
    ]);
    setPages(pageList);
    setDocuments(docs);
    setCheatSheet(sheet);

    const chosen =
      pageList.find((p) => p.id === keepPageId) ?? pageList[0] ?? null;

    if (chosen) {
      const detail = await api.getPage(chosen.id);
      setActivePage({
        ...detail,
        backgroundUrl:
          detail.kind === 'PDF'
            ? detail.backgroundUrl || api.getPageBackgroundUrl(detail.id)
            : null,
      });
    } else {
      setActivePage(null);
    }
  }, []);

  // Boot session if already logged in & WS status listener
  useEffect(() => {
    const unsubWs = realtime.onStatusChange(setWsStatus);
    const stored = loadSessionUser();
    if (!stored) {
      setBooting(false);
      return () => {
        unsubWs();
        realtime.disconnect();
      };
    }

    void (async () => {
      try {
        const session = await bootstrapSession();
        setModeState(session.mode);
        setUserId(session.userId);
        realtime.configure(session.mode);
        await loadUserAndLibrary(session.userId);
      } finally {
        setBooting(false);
      }
    })();

    return () => {
      unsubWs();
      realtime.disconnect();
    };
  }, [loadUserAndLibrary]);

  const handleLogin = useCallback(
    async (displayName: string) => {
      setLoginLoading(true);
      setLoginError(null);
      try {
        const session = await bootstrapSession();
        const saved = saveSessionUser(displayName || session.name);
        setSessionUser(saved);
        setModeState(session.mode);
        setUserId(session.userId);
        realtime.configure(session.mode);
        await loadUserAndLibrary(session.userId);
        setView('HOME');
        pushToast(`Welcome, ${saved.displayName}`, 'success');
      } catch (err) {
        setLoginError(err instanceof Error ? err.message : 'Could not sign in.');
      } finally {
        setLoginLoading(false);
      }
    },
    [loadUserAndLibrary, pushToast]
  );

  const handleLogout = useCallback(() => {
    clearSessionUser();
    realtime.disconnect();
    setSessionUser(null);
    setUserId(null);
    setUser(null);
    setActiveNotebookId(null);
    setActivePage(null);
    setPages([]);
    setDocuments([]);
    setCheatSheet([]);
    setTraceRows([]);
    setInspectorOpen(false);
    setSettingsOpen(false);
    setMobileSidebarOpen(false);
    setView('HOME');
  }, []);

  // Subscribe to user-level STOMP topics
  useEffect(() => {
    if (userId === null) return;
    realtime.subscribeUser(userId, {
      onMemory: (ev) => {
        void loadUserAndLibrary(userId);
        if (activeNotebookIdRef.current === ev.notebookId) {
          void loadNotebookMeta(ev.notebookId, activePage?.id ?? null);
        }
      },
      onReview: (mistake) => {
        setReviewsToday((prev) =>
          prev.some((m) => m.id === mistake.id)
            ? prev.map((m) => (m.id === mistake.id ? mistake : m))
            : [mistake, ...prev]
        );
        pushToast(`Review due: ${mistake.concept}`, 'info');
      },
    });
    return () => realtime.subscribeUser(null, null);
  }, [userId, loadUserAndLibrary, loadNotebookMeta, activePage?.id, pushToast]);

  // Apply incoming DrawingMessage onto activePage
  const applyDrawingToState = useCallback((msg: DrawingMessage) => {
    setActivePage((prev) => {
      if (!prev) return prev;
      if (msg.op === 'ADD' && msg.type && msg.data) {
        if (prev.drawings.some((d) => d.id === msg.id)) return prev;
        let lineFrom = 1;
        let lineTo = 1;
        if ('y' in msg.data && typeof msg.data.y === 'number') {
          lineFrom = yToLine(msg.data.y);
          lineTo = lineFrom;
        } else if ('points' in msg.data && msg.data.points.length > 0) {
          const ys = msg.data.points.map((pt) => pt[1]);
          lineFrom = yToLine(Math.min(...ys));
          lineTo = yToLine(Math.max(...ys));
        }
        return {
          ...prev,
          drawings: [
            ...prev.drawings,
            {
              id: msg.id,
              seq: prev.drawings.length + 1,
              type: msg.type,
              lineFrom,
              lineTo,
              deviceId: msg.deviceId ?? deviceId,
              data: msg.data,
            },
          ],
        };
      }
      if (msg.op === 'UPDATE' && msg.data) {
        return {
          ...prev,
          drawings: prev.drawings.map((d) => (d.id === msg.id ? { ...d, data: msg.data! } : d)),
        };
      }
      if (msg.op === 'DELETE') {
        return {
          ...prev,
          drawings: prev.drawings.filter((d) => d.id !== msg.id),
        };
      }
      if (msg.op === 'RESTORE') {
        // Reload page cleanly to restore server-side drawing payload
        void getApi()
          .getPage(prev.id)
          .then((fresh) => {
            setActivePage({
              ...fresh,
              backgroundUrl:
                fresh.kind === 'PDF'
                  ? fresh.backgroundUrl || getApi().getPageBackgroundUrl(fresh.id)
                  : null,
            });
          });
      }
      return prev;
    });
  }, [deviceId]);

  // Subscribe to page-level STOMP topics
  useEffect(() => {
    const pid = activePage?.id ?? null;
    if (pid === null) {
      realtime.subscribePage(null, null);
      return;
    }

    realtime.subscribePage(pid, {
      onDrawing: (msg) => {
        applyDrawingToState(msg);
      },
      onTrace: (row) => {
        setTraceRows((prev) => [...prev, row]);
        if (row.tool === 'done' || row.tool === 'error') {
          setAgentRunning(null);
        }
      },
      onResult: (res) => {
        setAgentRunning(null);
        if (res.error) {
          pushToast(res.error, 'error');
          return;
        }
        if (res.annotations && res.annotations.length > 0) {
          setActivePage((prev) => {
            if (!prev) return prev;
            const existingIds = new Set(prev.annotations.map((a) => a.id));
            const fresh = res.annotations!.filter((a) => !existingIds.has(a.id));
            return { ...prev, annotations: [...prev.annotations, ...fresh] };
          });
          pushToast(`${res.annotations.length} new agent note(s) added.`, 'success');
        }
      },
    });

    return () => realtime.subscribePage(null, null);
  }, [activePage?.id, applyDrawingToState, pushToast]);

  const handleSelectNotebook = useCallback(
    async (id: number) => {
      setActiveNotebookId(id);
      setView('NOTEBOOK');
      setUndoStack([]);
      setRedoStack([]);
      setTraceRows([]);
      await loadNotebookMeta(id);
    },
    [loadNotebookMeta]
  );

  const handleSelectPage = useCallback(async (pageId: number) => {
    const api = getApi();
    setUndoStack([]);
    setRedoStack([]);
    const detail = await api.getPage(pageId);
    setActivePage({
      ...detail,
      backgroundUrl:
        detail.kind === 'PDF'
          ? detail.backgroundUrl || api.getPageBackgroundUrl(detail.id)
          : null,
    });
  }, []);

  const handleEmitDrawing = useCallback(
    (msg: DrawingMessage, recordUndo: boolean) => {
      if (!activePage) return;
      applyDrawingToState(msg);
      realtime.publishDrawing(activePage.id, msg);
      if (recordUndo && (msg.op === 'ADD' || msg.op === 'DELETE')) {
        setUndoStack((prev) => [...prev, { kind: msg.op as 'ADD' | 'DELETE', id: msg.id }]);
        setRedoStack([]);
      }
    },
    [activePage, applyDrawingToState]
  );

  const handleUndo = useCallback(() => {
    if (!activePage || undoStack.length === 0) return;
    const last = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev, last]);
    const reverseOp = last.kind === 'ADD' ? 'DELETE' : 'RESTORE';
    applyDrawingToState({ op: reverseOp, id: last.id });
    realtime.publishDrawing(activePage.id, { op: reverseOp, id: last.id });
  }, [activePage, undoStack, applyDrawingToState]);

  const handleRedo = useCallback(() => {
    if (!activePage || redoStack.length === 0) return;
    const entry = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev, entry]);
    const op = entry.kind === 'ADD' ? 'RESTORE' : 'DELETE';
    applyDrawingToState({ op, id: entry.id });
    realtime.publishDrawing(activePage.id, { op, id: entry.id });
  }, [activePage, redoStack, applyDrawingToState]);

  // Folder & Notebook CRUD
  const openCreateFolder = (parentId: number | null) => {
    if (userId === null) return;
    setInputModal({
      title: parentId ? 'Create Subfolder' : 'Create New Folder',
      label: 'Folder name',
      placeholder: 'e.g. Calculus 1',
      confirmLabel: 'Create',
      onSubmit: async (name) => {
        await getApi().createFolder({ userId, parentId, name });
        await loadUserAndLibrary(userId);
        pushToast(`Folder "${name}" created.`, 'success');
      },
    });
  };

  const openCreateNotebook = (folderId: number | null) => {
    if (userId === null) return;
    setInputModal({
      title: 'Create New Notebook',
      label: 'Notebook title',
      placeholder: 'e.g. Derivatives Practice',
      confirmLabel: 'Create',
      onSubmit: async (title) => {
        const nb = await getApi().createNotebook({ userId, folderId, title });
        await loadUserAndLibrary(userId);
        await handleSelectNotebook(nb.id);
        pushToast(`Notebook "${title}" created.`, 'success');
      },
    });
  };

  const openRenameFolder = (folder: FolderDto) => {
    if (userId === null) return;
    setInputModal({
      title: 'Rename Folder',
      label: 'New name',
      placeholder: folder.name,
      initialValue: folder.name,
      confirmLabel: 'Update',
      onSubmit: async (name) => {
        await getApi().updateFolder(folder.id, { name });
        await loadUserAndLibrary(userId);
      },
    });
  };

  const handleMoveFolder = async (folder: FolderDto, targetParentId: number | null) => {
    if (userId === null) return;
    try {
      await getApi().updateFolder(
        folder.id,
        targetParentId === null ? { moveToRoot: true } : { parentId: targetParentId }
      );
      await loadUserAndLibrary(userId);
      pushToast(`Moved "${folder.name}".`, 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not move folder.', 'error');
    }
  };

  const confirmDeleteFolder = (folder: FolderDto) => {
    if (userId === null) return;
    setConfirmState({
      title: `Delete folder "${folder.name}"?`,
      description:
        'This action is permanent. All subfolders, notebooks, pages, drawings, agent notes, and PDFs inside will be removed. Your mistake log is preserved.',
      action: async () => {
        await getApi().deleteFolder(folder.id);
        await loadUserAndLibrary(userId);
        if (activeNotebookId && !library.notebooks.some((n) => n.id === activeNotebookId)) {
          setView('HOME');
          setActiveNotebookId(null);
          setActivePage(null);
        }
        pushToast('Folder deleted permanently.', 'info');
      },
    });
  };

  const openRenameNotebook = (nb: NotebookDto) => {
    if (userId === null) return;
    setInputModal({
      title: 'Rename Notebook',
      label: 'New title',
      placeholder: nb.title,
      initialValue: nb.title,
      confirmLabel: 'Update',
      onSubmit: async (title) => {
        await getApi().updateNotebook(nb.id, { title });
        await loadUserAndLibrary(userId);
      },
    });
  };

  const handleMoveNotebook = async (nb: NotebookDto, targetFolderId: number | null) => {
    if (userId === null) return;
    try {
      await getApi().updateNotebook(
        nb.id,
        targetFolderId === null ? { moveToRoot: true } : { folderId: targetFolderId }
      );
      await loadUserAndLibrary(userId);
      pushToast(`Moved "${nb.title}".`, 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not move notebook.', 'error');
    }
  };

  const confirmDeleteNotebook = (nb: NotebookDto) => {
    if (userId === null) return;
    setConfirmState({
      title: `Delete notebook "${nb.title}"?`,
      description:
        'This action is permanent. All pages, drawings, PDF documents, and cheat sheet items in this notebook will be removed. Your mistake log is preserved.',
      action: async () => {
        await getApi().deleteNotebook(nb.id);
        await loadUserAndLibrary(userId);
        if (activeNotebookId === nb.id) {
          setView('HOME');
          setActiveNotebookId(null);
          setActivePage(null);
        }
        pushToast('Notebook deleted.', 'info');
      },
    });
  };

  // Page & PDF handlers
  const handleCreatePage = async (bg: PageBackground) => {
    if (!activeNotebookId) return;
    const created = await getApi().createPage(activeNotebookId, { background: bg });
    await loadNotebookMeta(activeNotebookId, created.id);
    pushToast(`Page ${created.pageNo} added.`, 'success');
  };

  const confirmDeletePage = (page: PageSummaryDto) => {
    if (!activeNotebookId) return;
    setConfirmState({
      title: `Delete Page ${page.pageNo}?`,
      description:
        'This page, its drawings, and agent annotations will be permanently deleted. Remaining pages will be renumbered 1..N.',
      action: async () => {
        await getApi().deletePage(page.id);
        await loadNotebookMeta(activeNotebookId, null);
        pushToast('Page deleted and numbers updated.', 'info');
      },
    });
  };

  const handleUploadPdf = async (notebookId: number, file: File) => {
    if (userId === null) return;
    const doc = await getApi().uploadDocument(notebookId, userId, file);
    setDocuments((prev) => [doc, ...prev]);
    setRecentDocuments((prev) => [doc, ...prev]);
    pushToast(`"${file.name}" uploaded, extracting pages.`, 'success');
  };

  const confirmDeleteDocument = (doc: DocumentDto) => {
    if (!activeNotebookId) return;
    setConfirmState({
      title: `Delete "${doc.filename}"?`,
      description:
        'The PDF file will be permanently deleted and all pages generated from it (including drawings and annotations) will be removed.',
      action: async () => {
        await getApi().deleteDocument(doc.id);
        await loadNotebookMeta(activeNotebookId, null);
        pushToast('PDF and linked pages deleted.', 'info');
      },
    });
  };

  const handleRunAgent = async (mode: AgentMode) => {
    if (!activePage || userId === null) return;
    setAgentRunning(mode);
    setInspectorOpen(true);
    setTraceRows([]);
    try {
      const imageBase64 = await renderPageToBase64({
        background: activePage.background,
        backgroundUrl: activePage.backgroundUrl,
        drawings: activePage.drawings,
        includeLineNumbers: true,
        includeText: true,
      });
      const lastLineBox = mode === 'CONTINUE' ? computeLastLineBox(activePage.drawings) : null;
      await getApi().runAgent({
        userId,
        pageId: activePage.id,
        mode,
        imageBase64,
        lastLineBox,
      });
    } catch (err) {
      setAgentRunning(null);
      pushToast(err instanceof Error ? err.message : 'Failed to run agent.', 'error');
    }
  };

  const handleAcceptAnnotation = async (ann: AnnotationDto) => {
    try {
      const updated = await getApi().acceptAnnotation(ann.id);
      setActivePage((prev) =>
        prev
          ? {
              ...prev,
              annotations: prev.annotations.map((a) => (a.id === updated.id ? updated : a)),
            }
          : prev
      );
      if (activePage && ann.type === 'SUGGESTION' && ann.status === 'VISIBLE') {
        const pos = suggestionPosition(activePage, ann);
        handleEmitDrawing({ op:'ADD', id:uuid(), type:'TEXT', deviceId,
          data:{...pos,text:ann.text,fontSize:24,color:'#111111',handwriting:usedGlyphs(ann.text,glyphs)} },true);
      }
      pushToast('Suggestion accepted.', 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Action failed.', 'error');
    }
  };

  const handleDismissAnnotation = async (ann: AnnotationDto) => {
    try {
      await getApi().dismissAnnotation(ann.id);
      setActivePage((prev) =>
        prev
          ? {
              ...prev,
              annotations: prev.annotations.filter((a) => a.id !== ann.id),
            }
          : prev
      );
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not dismiss note.', 'error');
    }
  };

  const handleAnswerReview = async (mistakeId: number, correct: boolean) => {
    if (userId === null) return;
    try {
      await getApi().answerReview(mistakeId, correct);
      await loadUserAndLibrary(userId);
      pushToast(
        correct ? 'Great! Moved to the next review interval.' : 'Review interval reset to 1 day.',
        correct ? 'success' : 'info'
      );
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not update.', 'error');
    }
  };

  const handleExportPng = async () => {
    if (!activePage) return;
    const dataUrl = await renderPageToBase64({
      background: activePage.background,
      backgroundUrl: activePage.backgroundUrl,
      drawings: activePage.drawings,
      includeLineNumbers: paperSettings.showLineNumbers,
      includeText: true,
    });
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `nota-sayfa-${activePage.pageNo}.png`;
    a.click();
  };

  const handleSavePreferences = async (body: UpdatePreferencesRequest) => {
    if (userId === null) return;
    const updated = await getApi().updatePreferences(userId, body);
    setUser(updated);
  };

  const handleSaveGlyphs = async (newGlyphs: GlyphDto[], complete: boolean) => {
    if (userId === null) return;
    const updated = await getApi().saveGlyphs(userId, { glyphs: newGlyphs, complete });
    setGlyphs(updated);
    if (complete) {
      const u = await getApi().getUser(userId);
      setUser(u);
    }
  };

  const handleSwitchMode = async (mode: ConnectionMode) => {
    setConnectionMode(mode);
    setModeState(mode);
    realtime.configure(mode);
    try {
      const login = await getApi().demoLogin();
      setUserId(login.userId);
      await loadUserAndLibrary(login.userId);
      setView('HOME');
      setActiveNotebookId(null);
      setActivePage(null);
      pushToast(mode === 'live' ? 'Switched to Live API.' : 'Switched to Demo Mock mode.', 'info');
    } catch {
      pushToast('Live API is unreachable. Reverted to Demo Mock mode.', 'error');
      setConnectionMode('mock');
      setModeState('mock');
      realtime.configure('mock');
    }
  };

  const activeNotebook = useMemo(
    () => library.notebooks.find((n) => n.id === activeNotebookId) ?? null,
    [library.notebooks, activeNotebookId]
  );

  const activeFolderName = useMemo(() => {
    if (!activeNotebook || activeNotebook.folderId === null) return 'Root';
    return library.folders.find((f) => f.id === activeNotebook.folderId)?.name ?? 'Root';
  }, [activeNotebook, library.folders]);

  const handleOpenLatestNotebook = useCallback(() => {
    if (activeNotebookId && library.notebooks.some((n) => n.id === activeNotebookId)) {
      setView('NOTEBOOK');
      return;
    }
    const latest = [...library.notebooks].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    )[0];
    if (latest) {
      void handleSelectNotebook(latest.id);
    } else {
      pushToast('Create a notebook first.', 'info');
    }
  }, [activeNotebookId, library.notebooks, handleSelectNotebook, pushToast]);

  const handleCheckApp = useCallback(async () => {
    const targetNb =
      (activeNotebookId ? library.notebooks.find((n) => n.id === activeNotebookId) : null) ??
      [...library.notebooks].sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      )[0];

    if (!targetNb) {
      pushToast('Create a notebook first to run Check App.', 'info');
      openCreateNotebook(null);
      return;
    }

    setActiveNotebookId(targetNb.id);
    setView('NOTEBOOK');
    setUndoStack([]);
    setRedoStack([]);
    setTraceRows([]);
    setInspectorOpen(true);

    const api = getApi();
    const [pageList, docs, sheet] = await Promise.all([
      api.getPages(targetNb.id),
      api.getDocuments(targetNb.id),
      api.getCheatSheet(targetNb.id),
    ]);
    setPages(pageList);
    setDocuments(docs);
    setCheatSheet(sheet);

    const chosen = pageList[0] ?? null;
    if (!chosen || userId === null) {
      setActivePage(null);
      pushToast('No page found to check in this notebook.', 'info');
      return;
    }

    const detail = await api.getPage(chosen.id);
    const hydrated: PageDto = {
      ...detail,
      backgroundUrl:
        detail.kind === 'PDF'
          ? detail.backgroundUrl || api.getPageBackgroundUrl(detail.id)
          : null,
    };
    setActivePage(hydrated);

    setAgentRunning('CHECK');
    try {
      const imageBase64 = await renderPageToBase64({
        background: hydrated.background,
        backgroundUrl: hydrated.backgroundUrl,
        drawings: hydrated.drawings,
        includeLineNumbers: true,
        includeText: true,
      });
      await api.runAgent({
        userId,
        pageId: hydrated.id,
        mode: 'CHECK',
        imageBase64,
        lastLineBox: null,
      });
    } catch (err) {
      setAgentRunning(null);
      pushToast(err instanceof Error ? err.message : 'Failed to run Check App.', 'error');
    }
  }, [activeNotebookId, library.notebooks, userId, pushToast]);

  if (booting) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#ECEEF0] text-sm font-medium text-zinc-500">
        Preparing Jelly Studio...
      </div>
    );
  }

  if (!sessionUser) {
    return (
      <LoginView
        loading={loginLoading}
        error={loginError}
        onLogin={handleLogin}
      />
    );
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#ECEEF0] text-[#111111]">
      <Sidebar
        open={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        library={library}
        user={user}
        displayName={sessionUser.displayName}
        connectionMode={connectionMode}
        wsStatus={wsStatus}
        view={view}
        activeNotebookId={activeNotebookId}
        onNavigate={setView}
        onSelectNotebook={(id) => void handleSelectNotebook(id)}
        onCreateFolder={openCreateFolder}
        onCreateNotebook={openCreateNotebook}
        onRenameFolder={openRenameFolder}
        onMoveFolder={(f, parentId) => void handleMoveFolder(f, parentId)}
        onDeleteFolder={confirmDeleteFolder}
        onRenameNotebook={openRenameNotebook}
        onMoveNotebook={(nb, folderId) => void handleMoveNotebook(nb, folderId)}
        onDeleteNotebook={confirmDeleteNotebook}
        onOpenSettings={() => {
          setSettingsTab('preferences');
          setSettingsOpen(true);
        }}
        onLogout={handleLogout}
      />

      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopNavbar
          view={view}
          user={user}
          displayName={sessionUser.displayName}
          dueReviewCount={reviewsToday.length}
          mistakeCount={mistakes.length}
          hasNotebook={library.notebooks.length > 0}
          onNavigate={setView}
          onOpenLatestNotebook={handleOpenLatestNotebook}
          onOpenSettings={() => {
            setSettingsTab('preferences');
            setSettingsOpen(true);
          }}
          onLogout={handleLogout}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
        />

        {view === 'HOME' && (
          <div className="flex-1 overflow-y-auto">
            <HomeView
              library={library}
              user={user}
              deviceId={deviceId}
              reviewsToday={reviewsToday}
              mistakes={mistakes}
              recentDocuments={recentDocuments}
              onSelectNotebook={(id) => void handleSelectNotebook(id)}
              onCreateNotebook={openCreateNotebook}
              onUploadPdfToNotebook={handleUploadPdf}
              onCheckApp={() => void handleCheckApp()}
              onOpenReviews={() => setView('REVIEWS')}
              onOpenSettings={(tab = 'preferences') => {
                setSettingsTab(tab);
                setSettingsOpen(true);
              }}
            />
          </div>
        )}

        {(view === 'REVIEWS' || view === 'MISTAKES') && (
          <div className="flex-1 overflow-y-auto">
            <ReviewsMistakesView
              mode={view}
              reviewsToday={reviewsToday}
              mistakes={mistakes}
              onAnswerReview={handleAnswerReview}
              onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
            />
          </div>
        )}

        {view === 'NOTEBOOK' && activeNotebook && (
          <div className="flex min-h-0 flex-1 overflow-hidden">
            <NotebookWorkspace
              notebook={activeNotebook}
              folderName={activeFolderName}
              pages={pages}
              activePage={activePage}
              documents={documents}
              deviceId={deviceId}
              toolSettings={toolSettings}
              paperSettings={paperSettings}
              glyphs={glyphs}
              useCaveatFont={!user?.calibratedAt}
              canUndo={undoStack.length > 0}
              canRedo={redoStack.length > 0}
              agentRunning={agentRunning}
              inspectorOpen={inspectorOpen}
              onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
              onSelectPage={(pid) => void handleSelectPage(pid)}
              onCreatePage={handleCreatePage}
              onDeletePage={confirmDeletePage}
              onRenameNotebook={async (title) => {
                if (!userId) return;
                await getApi().updateNotebook(activeNotebook.id, { title });
                await loadUserAndLibrary(userId);
              }}
              onUpdateToolSettings={updateToolSettings}
              onUpdatePaperSettings={updatePaperSettings}
              onEmitDrawing={handleEmitDrawing}
              onUndo={handleUndo}
              onRedo={handleRedo}
              onRunAgent={handleRunAgent}
              onAcceptAnnotation={(ann) => void handleAcceptAnnotation(ann)}
              onDismissAnnotation={(ann) => void handleDismissAnnotation(ann)}
              onUploadPdf={(file) => handleUploadPdf(activeNotebook.id, file)}
              onDeleteDocument={confirmDeleteDocument}
              onExportPng={() => void handleExportPng()}
              onToggleInspector={() => setInspectorOpen((v) => !v)}
            />
            <InspectorDrawer
              open={inspectorOpen}
              traceRows={traceRows}
              cheatSheet={cheatSheet}
              documents={documents}
              mistakes={mistakes}
              onClose={() => setInspectorOpen(false)}
              onUploadPdf={(file) => handleUploadPdf(activeNotebook.id, file)}
              onDeleteDocument={confirmDeleteDocument}
              onAnswerReview={handleAnswerReview}
            />
          </div>
        )}
      </main>

      <SettingsModal
        open={settingsOpen}
        initialTab={settingsTab}
        user={user}
        glyphs={glyphs}
        connectionMode={connectionMode}
        wsStatus={wsStatus}
        paperSettings={paperSettings}
        onClose={() => setSettingsOpen(false)}
        onSavePreferences={handleSavePreferences}
        onSaveGlyphs={handleSaveGlyphs}
        onSwitchMode={handleSwitchMode}
        onUpdatePaperSettings={updatePaperSettings}
      />

      <ConfirmDialog
        open={confirmState !== null}
        title={confirmState?.title ?? ''}
        description={confirmState?.description ?? ''}
        confirmLabel={confirmState?.confirmLabel}
        onCancel={() => setConfirmState(null)}
        onConfirm={() => {
          const action = confirmState?.action;
          setConfirmState(null);
          if (action) void action();
        }}
      />

      <ModalInputDialog
        open={inputModal !== null}
        title={inputModal?.title ?? ''}
        label={inputModal?.label ?? ''}
        placeholder={inputModal?.placeholder}
        initialValue={inputModal?.initialValue}
        confirmLabel={inputModal?.confirmLabel}
        onCancel={() => setInputModal(null)}
        onSubmit={(val) => {
          const submit = inputModal?.onSubmit;
          setInputModal(null);
          if (submit) void submit(val);
        }}
      />

      {/* Toasts */}
      {toasts.length > 0 && (
        <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`flex items-center gap-3 rounded-full border px-4 py-2.5 text-xs font-medium shadow-[0_8px_28px_rgba(0,0,0,0.12)] backdrop-blur-md ${
                t.tone === 'error'
                  ? 'border-red-200 bg-white text-red-700'
                  : t.tone === 'success'
                    ? 'border-black/10 bg-[#111111] text-white'
                    : 'border-black/10 bg-white text-[#111111]'
              }`}
            >
              <span>{t.message}</span>
              <button
                onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
                className="opacity-60 transition hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
