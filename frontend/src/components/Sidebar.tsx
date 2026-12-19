import { useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  Folder,
  FolderInput,
  FolderOpen,
  FolderPlus,
  Home,
  LogOut,
  MoreVertical,
  Pencil,
  Plus,
  Search,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { BRAND } from '../config/brand';
import type {
  AppView,
  ConnectionMode,
  FolderDto,
  LibraryDto,
  NotebookDto,
  UserDto,
} from '../api/types';
import type { WsStatus } from '../api/ws';
import { BrandMark } from './BrandMark';

interface SidebarProps {
  open: boolean;
  onCloseMobile: () => void;
  library: LibraryDto;
  user: UserDto | null;
  displayName: string;
  connectionMode: ConnectionMode;
  wsStatus: WsStatus;
  view: AppView;
  activeNotebookId: number | null;
  onNavigate: (view: AppView) => void;
  onSelectNotebook: (id: number) => void;
  onCreateFolder: (parentId: number | null) => void;
  onCreateNotebook: (folderId: number | null) => void;
  onRenameFolder: (folder: FolderDto) => void;
  onMoveFolder: (folder: FolderDto, targetParentId: number | null) => void;
  onDeleteFolder: (folder: FolderDto) => void;
  onRenameNotebook: (nb: NotebookDto) => void;
  onMoveNotebook: (nb: NotebookDto, targetFolderId: number | null) => void;
  onDeleteNotebook: (nb: NotebookDto) => void;
  onOpenSettings: () => void;
  onLogout: () => void;
}

type OpenMenuState =
  | { kind: 'folder'; id: number }
  | { kind: 'notebook'; id: number }
  | null;

export function Sidebar({
  open,
  onCloseMobile,
  library,
  user,
  displayName,
  connectionMode,
  wsStatus,
  view,
  activeNotebookId,
  onNavigate,
  onSelectNotebook,
  onCreateFolder,
  onCreateNotebook,
  onRenameFolder,
  onMoveFolder,
  onDeleteFolder,
  onRenameNotebook,
  onMoveNotebook,
  onDeleteNotebook,
  onOpenSettings,
  onLogout,
}: SidebarProps) {
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState<Set<number>>(() => new Set([1, 2, 3]));
  const [menu, setMenu] = useState<OpenMenuState>(null);
  const [moveTarget, setMoveTarget] = useState<OpenMenuState>(null);

  const effectiveName = displayName || user?.name || 'Guest';

  const toggleFolder = (id: number) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const query = search.trim().toLowerCase();

  const { foldersByParent, notebooksByFolder } = useMemo(() => {
    const fMap = new Map<number | null, FolderDto[]>();
    const nMap = new Map<number | null, NotebookDto[]>();

    for (const f of library.folders) {
      const key = f.parentId ?? null;
      if (!fMap.has(key)) fMap.set(key, []);
      fMap.get(key)!.push(f);
    }
    for (const n of library.notebooks) {
      const key = n.folderId ?? null;
      if (!nMap.has(key)) nMap.set(key, []);
      nMap.get(key)!.push(n);
    }
    return { foldersByParent: fMap, notebooksByFolder: nMap };
  }, [library]);

  const filteredNotebooks = useMemo(() => {
    if (!query) return null;
    return library.notebooks.filter((n) => n.title.toLowerCase().includes(query));
  }, [library.notebooks, query]);

  const isDescendant = (candidateId: number, ancestorId: number): boolean => {
    let curr = library.folders.find((f) => f.id === candidateId);
    while (curr && curr.parentId !== null) {
      if (curr.parentId === ancestorId) return true;
      curr = library.folders.find((f) => f.id === curr?.parentId);
    }
    return false;
  };

  const renderMoveList = (itemKind: 'folder' | 'notebook', itemId: number) => {
    const candidates = library.folders.filter((f) => {
      if (itemKind === 'folder') {
        if (f.id === itemId) return false;
        if (isDescendant(f.id, itemId)) return false;
      }
      return true;
    });

    return (
      <div className="mt-1 border-t border-black/[0.06] pt-1">
        <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
          Move to
        </div>
        <button
          onClick={() => {
            if (itemKind === 'folder') {
              const f = library.folders.find((x) => x.id === itemId);
              if (f) onMoveFolder(f, null);
            } else {
              const n = library.notebooks.find((x) => x.id === itemId);
              if (n) onMoveNotebook(n, null);
            }
            setMenu(null);
            setMoveTarget(null);
          }}
          className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs text-zinc-700 transition hover:bg-zinc-100"
        >
          <Home className="h-3.5 w-3.5 text-zinc-400" strokeWidth={1.6} />
          Root Directory
        </button>
        {candidates.map((target) => (
          <button
            key={target.id}
            onClick={() => {
              if (itemKind === 'folder') {
                const f = library.folders.find((x) => x.id === itemId);
                if (f) onMoveFolder(f, target.id);
              } else {
                const n = library.notebooks.find((x) => x.id === itemId);
                if (n) onMoveNotebook(n, target.id);
              }
              setMenu(null);
              setMoveTarget(null);
            }}
            className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs text-zinc-700 transition hover:bg-zinc-100"
          >
            <Folder className="h-3.5 w-3.5 text-zinc-400" strokeWidth={1.6} />
            <span className="truncate">{target.name}</span>
          </button>
        ))}
      </div>
    );
  };

  const renderNotebookItem = (nb: NotebookDto, depth: number) => {
    const isActive = view === 'NOTEBOOK' && activeNotebookId === nb.id;
    const isMenuOpen = menu?.kind === 'notebook' && menu.id === nb.id;

    return (
      <div key={`nb-${nb.id}`} className="relative">
        <div
          className={`group flex items-center gap-2.5 rounded-2xl pr-1.5 transition ${
            isActive
              ? 'bg-[#111111] text-white shadow-xs'
              : 'text-[#111111] hover:bg-[#F7F5FF]'
          }`}
          style={{ paddingLeft: `${8 + depth * 12}px` }}
        >
          <button
            onClick={() => {
              onSelectNotebook(nb.id);
              onCloseMobile();
            }}
            className="flex min-w-0 flex-1 items-center gap-3 py-2 text-left"
          >
            <div
              className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition ${
                isActive
                  ? 'border-[#A78BFA]/40 bg-[#7C5CFF]/25 text-[#DDD6FE]'
                  : 'border-black/[0.06] bg-[#F5F3FF] text-[#7C3AED] group-hover:border-[#A78BFA]/40'
              }`}
            >
              <BookOpen className="h-4 w-4" strokeWidth={1.7} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13.5px] font-medium leading-tight">
                {nb.title}
              </div>
              <div
                className={`mt-0.5 truncate text-[11px] ${
                  isActive ? 'text-white/65' : 'text-zinc-400'
                }`}
              >
                Notebook
              </div>
            </div>
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              setMoveTarget(null);
              setMenu(isMenuOpen ? null : { kind: 'notebook', id: nb.id });
            }}
            className={`rounded-xl p-1.5 transition ${
              isActive
                ? 'text-white/70 hover:bg-white/15 hover:text-white'
                : 'text-zinc-400 hover:bg-black/5 hover:text-[#111111]'
            }`}
            title="Notebook actions"
          >
            <MoreVertical className="h-4 w-4" strokeWidth={1.8} />
          </button>
        </div>

        {isMenuOpen && (
          <div className="absolute right-2 top-full z-40 mt-1 w-48 rounded-2xl border border-black/[0.08] bg-white p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.12)]">
            <button
              onClick={() => {
                onRenameNotebook(nb);
                setMenu(null);
              }}
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100"
            >
              <Pencil className="h-3.5 w-3.5 text-zinc-500" strokeWidth={1.6} />
              Rename
            </button>
            <button
              onClick={() =>
                setMoveTarget(
                  moveTarget?.kind === 'notebook' && moveTarget.id === nb.id
                    ? null
                    : { kind: 'notebook', id: nb.id }
                )
              }
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100"
            >
              <FolderInput className="h-3.5 w-3.5 text-zinc-500" strokeWidth={1.6} />
              Move to folder
            </button>
            {moveTarget?.kind === 'notebook' &&
              moveTarget.id === nb.id &&
              renderMoveList('notebook', nb.id)}
            <div className="my-1 border-t border-black/[0.06]" />
            <button
              onClick={() => {
                onDeleteNotebook(nb);
                setMenu(null);
              }}
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-red-600 hover:bg-red-50"
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.6} />
              Delete
            </button>
          </div>
        )}
      </div>
    );
  };

  const renderFolderBranch = (folder: FolderDto, depth: number) => {
    const isExpanded = expanded.has(folder.id);
    const childFolders = foldersByParent.get(folder.id) ?? [];
    const childNotebooks = notebooksByFolder.get(folder.id) ?? [];
    const isMenuOpen = menu?.kind === 'folder' && menu.id === folder.id;
    const itemCount = childNotebooks.length + childFolders.length;

    return (
      <div key={`folder-${folder.id}`} className="relative">
        <div
          className="group flex items-center gap-1.5 rounded-2xl pr-1.5 text-[#111111] transition hover:bg-[#F7F5FF]"
          style={{ paddingLeft: `${8 + depth * 12}px` }}
        >
          <button
            onClick={() => toggleFolder(folder.id)}
            className="flex min-w-0 flex-1 items-center gap-2.5 py-2 text-left"
          >
            <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-black/[0.06] bg-[#F5F6F8] text-[#111111]">
              {isExpanded ? (
                <FolderOpen className="h-4 w-4" strokeWidth={1.7} />
              ) : (
                <Folder className="h-4 w-4" strokeWidth={1.7} />
              )}
              <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-md bg-[#7C5CFF] text-white shadow-xs">
                {isExpanded ? (
                  <ChevronDown className="h-2.5 w-2.5" strokeWidth={2.5} />
                ) : (
                  <ChevronRight className="h-2.5 w-2.5" strokeWidth={2.5} />
                )}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13.5px] font-medium leading-tight">
                {folder.name}
              </div>
              <div className="mt-0.5 text-[11px] text-zinc-400">
                {itemCount} {itemCount === 1 ? 'item' : 'items'}
              </div>
            </div>
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              setMoveTarget(null);
              setMenu(isMenuOpen ? null : { kind: 'folder', id: folder.id });
            }}
            className="rounded-xl p-1.5 text-zinc-400 transition hover:bg-black/5 hover:text-[#111111]"
            title="Folder actions"
          >
            <MoreVertical className="h-4 w-4" strokeWidth={1.8} />
          </button>
        </div>

        {isMenuOpen && (
          <div className="absolute right-2 top-full z-40 mt-1 w-52 rounded-2xl border border-black/[0.08] bg-white p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.12)]">
            <button
              onClick={() => {
                setExpanded((prev) => new Set(prev).add(folder.id));
                onCreateNotebook(folder.id);
                setMenu(null);
              }}
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100"
            >
              <Plus className="h-3.5 w-3.5 text-zinc-500" strokeWidth={1.6} />
              New notebook
            </button>
            <button
              onClick={() => {
                setExpanded((prev) => new Set(prev).add(folder.id));
                onCreateFolder(folder.id);
                setMenu(null);
              }}
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100"
            >
              <FolderPlus className="h-3.5 w-3.5 text-zinc-500" strokeWidth={1.6} />
              New subfolder
            </button>
            <button
              onClick={() => {
                onRenameFolder(folder);
                setMenu(null);
              }}
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100"
            >
              <Pencil className="h-3.5 w-3.5 text-zinc-500" strokeWidth={1.6} />
              Rename
            </button>
            <button
              onClick={() =>
                setMoveTarget(
                  moveTarget?.kind === 'folder' && moveTarget.id === folder.id
                    ? null
                    : { kind: 'folder', id: folder.id }
                )
              }
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100"
            >
              <FolderInput className="h-3.5 w-3.5 text-zinc-500" strokeWidth={1.6} />
              Move
            </button>
            {moveTarget?.kind === 'folder' &&
              moveTarget.id === folder.id &&
              renderMoveList('folder', folder.id)}
            <div className="my-1 border-t border-black/[0.06]" />
            <button
              onClick={() => {
                onDeleteFolder(folder);
                setMenu(null);
              }}
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-red-600 hover:bg-red-50"
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.6} />
              Delete
            </button>
          </div>
        )}

        {isExpanded && (
          <div className="mt-1 space-y-1">
            {childFolders.map((cf) => renderFolderBranch(cf, depth + 1))}
            {childNotebooks.map((nb) => renderNotebookItem(nb, depth + 1))}
            {childFolders.length === 0 && childNotebooks.length === 0 && (
              <div
                className="py-1.5 text-[11px] text-zinc-400"
                style={{ paddingLeft: `${28 + depth * 12}px` }}
              >
                Empty folder
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const rootFolders = foldersByParent.get(null) ?? [];
  const rootNotebooks = notebooksByFolder.get(null) ?? [];

  const statusLabel =
    connectionMode === 'live'
      ? wsStatus === 'connected'
        ? 'Live'
        : 'Connecting'
      : 'Demo';

  const statusDotClass =
    connectionMode === 'live' && wsStatus === 'connected'
      ? 'bg-emerald-500'
      : connectionMode === 'live'
        ? 'bg-amber-500'
        : 'bg-[#8B5CF6]';

  const content = (
    <aside
      className="flex h-full w-[288px] shrink-0 flex-col bg-[#ECEEF0] p-4 pr-2"
      onClick={() => {
        if (menu) setMenu(null);
      }}
    >
      {/* Top-Left Brand Header */}
      <div className="flex items-center justify-between px-2 pb-4 pt-1">
        <button
          onClick={() => {
            onNavigate('HOME');
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-left transition hover:opacity-80"
        >
          <BrandMark size={32} />
          <div className="flex items-center gap-2">
            <span className="text-[22px] font-bold tracking-[-0.03em] text-[#111111]">
              {BRAND.name}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#A78BFA]/30 bg-white px-2 py-0.5 text-[10px] font-medium text-zinc-600 shadow-2xs">
              <span className={`h-1.5 w-1.5 rounded-full ${statusDotClass}`} />
              {statusLabel}
            </span>
          </div>
        </button>

        <button
          onClick={onCloseMobile}
          className="rounded-full p-1.5 text-zinc-500 hover:bg-black/5 hover:text-[#111111] lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Floating White Rounded Sidebar Card */}
      <div className="flex min-h-0 flex-1 flex-col rounded-[26px] border border-black/[0.04] bg-white p-4 shadow-[0_4px_24px_rgba(0,0,0,0.04)]">
        {/* Card Section Title */}
        <div className="flex items-center justify-between px-1">
          <h2 className="text-[16px] font-semibold tracking-[-0.02em] text-[#111111]">
            Notebooks
          </h2>
          <span className="rounded-full bg-[#F5F3FF] px-2 py-0.5 font-mono text-[11px] font-medium text-[#7C3AED] tabular-nums">
            {library.notebooks.length}
          </span>
        </div>

        {/* Apple-style Black & White Rounded Action Buttons */}
        <div className="mt-3.5 space-y-2">
          <button
            onClick={() => onCreateFolder(null)}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-black/10 bg-white px-4 py-2.5 text-[13.5px] font-medium text-[#111111] shadow-[0_1px_3px_rgba(0,0,0,0.04)] transition hover:border-[#A78BFA]/50 hover:bg-[#FAF8FF] active:scale-[0.99]"
          >
            <FolderPlus className="h-4 w-4" strokeWidth={1.7} />
            Add Folder
          </button>

          <button
            onClick={() => onCreateNotebook(null)}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#111111] px-4 py-2.5 text-[13.5px] font-medium text-white shadow-xs transition hover:bg-zinc-800 active:scale-[0.99]"
          >
            <Plus className="h-4 w-4" strokeWidth={2} />
            New Notebook
          </button>
        </div>

        {/* Search */}
        <div className="mt-3.5">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400"
              strokeWidth={1.8}
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notebooks..."
              className="w-full rounded-xl border border-black/[0.06] bg-[#F5F6F8] py-2 pl-8.5 pr-3 text-xs text-[#111111] placeholder:text-zinc-400 transition focus:border-[#8B5CF6] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* Folder & Notebook List */}
        <div className="mt-3 min-h-0 flex-1 space-y-1 overflow-y-auto pr-0.5">
          {filteredNotebooks ? (
            filteredNotebooks.length > 0 ? (
              filteredNotebooks.map((nb) => renderNotebookItem(nb, 0))
            ) : (
              <p className="px-3 py-6 text-center text-xs text-zinc-400">
                No results found.
              </p>
            )
          ) : (
            <>
              {rootFolders.map((folder) => renderFolderBranch(folder, 0))}
              {rootNotebooks.map((nb) => renderNotebookItem(nb, 0))}
              {rootFolders.length === 0 && rootNotebooks.length === 0 && (
                <div className="mt-2 rounded-2xl border border-dashed border-black/10 bg-[#FAFAFB] p-4 text-center">
                  <p className="text-xs text-zinc-500">No folders or notebooks yet.</p>
                  <button
                    onClick={() => onCreateNotebook(null)}
                    className="mt-2.5 rounded-xl bg-[#111111] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-zinc-800"
                  >
                    Create first notebook
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Bottom User Profile & Sign Out Bar */}
        <div className="mt-3 border-t border-black/[0.06] pt-3">
          <div className="flex items-center gap-2">
            <button
              onClick={onOpenSettings}
              className="flex min-w-0 flex-1 items-center gap-2.5 rounded-2xl border border-black/[0.06] bg-[#F7F8FA] px-2.5 py-2 text-left transition hover:border-[#A78BFA]/50 hover:bg-[#FAF8FF]"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#111111] text-xs font-semibold text-white">
                {effectiveName.slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-semibold text-[#111111]">
                  {effectiveName}
                </div>
                <div className="truncate text-[10px] text-zinc-500">
                  {user?.calibratedAt ? 'Handwriting calibrated' : 'Settings'}
                </div>
              </div>
              <Settings className="h-3.5 w-3.5 shrink-0 text-zinc-400" strokeWidth={1.7} />
            </button>

            <button
              onClick={onLogout}
              className="flex h-[48px] w-[42px] shrink-0 items-center justify-center rounded-2xl border border-black/[0.08] bg-white text-[#111111] transition hover:bg-[#111111] hover:text-white"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" strokeWidth={1.8} />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden h-full lg:block">{content}</div>
      {open && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="absolute inset-0 bg-black/35 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative h-full">{content}</div>
        </div>
      )}
    </>
  );
}
