import React, { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Ellipsis,
  Folder,
  FolderOpen,
  Library,
  NotebookPen,
  Plus,
  Repeat,
  Trash2,
} from "lucide-react";
import { childrenOf, countNotebooks, foldersOutside, pathOf } from "../library";
import Formula from "./Formula";

const TAGS = [
  { type: "FORMULA", label: "formula", color: "bg-tag-formula text-tag-formula-ink" },
  { type: "CONCEPT", label: "concept", color: "bg-tag-concept text-tag-concept-ink" },
  { type: "MISTAKE", label: "mistake", color: "bg-tag-mistake text-tag-mistake-ink" },
  { type: "HIGHLIGHT", label: "important", color: "bg-tag-highlight text-tag-highlight-ink" },
];
const field = "w-full px-1 py-2 text-sm bg-transparent border-b border-ink-soft placeholder:text-ink-soft";

function Row({ icon: Icon, name, title, count, depth = 0, open, current, onClick, onEdit }) {
  return (
    <div
      className={`group relative flex items-center rounded-lg transition ${current ? "bg-accent/25 ring-1 ring-inset ring-accent/40" : "hover:bg-hover"}`}
    >
      <button
        onClick={onClick}
        aria-expanded={open}
        aria-current={current ? "true" : undefined}
        title={title || name}
        className={`flex-1 min-w-0 min-h-10 pr-1 flex items-center gap-2.5 text-left text-sm ${
          open || current ? "font-semibold" : ""
        }`}
        style={{ paddingLeft: 12 + Math.min(depth, 4) * 14 }}
      >
        <Icon className={`w-4 h-4 shrink-0 ${current ? "text-accent" : "text-ink-soft"}`} strokeWidth={1.6} />
        <span className="flex-1 min-w-0 truncate">{name}</span>
        {count !== undefined && <span className="pr-2 text-[13px] tabular-nums text-ink-soft">{count}</span>}
      </button>
      {!onEdit && <span className="w-8 shrink-0" />}
      {onEdit && (
        <button
          onClick={onEdit}
          aria-label={`${name}: rename, move or delete`}
          title="Rename or move"
          className="w-8 h-10 shrink-0 flex items-center justify-center rounded-lg text-ink-soft hover:text-ink transition [@media(hover:hover)]:opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
        >
          <Ellipsis className="w-4 h-4" strokeWidth={1.6} />
        </button>
      )}
    </div>
  );
}

// Yeni kayıt ve düzenleme aynı alanları kullanır: ad ve yer
function EntryForm({ initial, places, withKind, submitLabel, onSubmit, onCancel, onDelete }) {
  const [kind, setKind] = useState("notebook");
  const [name, setName] = useState(initial.name);
  const [parentId, setParentId] = useState(initial.parentId ?? "");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    const done = await onSubmit({ kind, name: name.trim(), parentId: parentId === "" ? null : Number(parentId) });
    if (!done) setBusy(false);
  };

  return (
    <form onSubmit={submit} className="pop-in float-card rounded-2xl px-3 pt-3 pb-3 space-y-2">
      {withKind && (
        <div className="flex rounded-lg bg-cloth" role="group" aria-label="What to add?">
          {[
            ["notebook", "Notebook"],
            ["folder", "Folder"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setKind(id)}
              aria-pressed={kind === id}
              className={`flex-1 h-9 rounded-lg text-[13px] transition ${
                kind === id ? "bg-selected font-semibold" : "text-ink-soft hover:text-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={withKind && kind === "folder" ? "e.g. Calculus 1" : "e.g. Derivatives practice"}
        aria-label="Name"
        className={field}
        autoFocus
      />
      <select value={parentId} onChange={(e) => setParentId(e.target.value)} aria-label="Location" className={field}>
        <option value="">Home</option>
        {places.map((f) => (
          <option key={f.id} value={f.id}>
            {f.name}
          </option>
        ))}
      </select>
      <div className="flex flex-wrap justify-end gap-1 pt-1">
        {onDelete && (
          <button
            type="button"
            onClick={onDelete}
            aria-label="Delete"
            title="Delete"
            className="w-10 h-10 mr-auto flex items-center justify-center rounded-full text-ink-soft hover:text-danger hover:bg-hover"
          >
            <Trash2 className="w-4 h-4" strokeWidth={1.6} />
          </button>
        )}
        <button
          type="button"
          onClick={onCancel}
          className="h-10 px-3 rounded-full text-[13px] text-ink-soft hover:text-ink hover:bg-hover transition"
        >
          Cancel
        </button>
        <button type="submit" disabled={busy} className="pebble h-10 px-5 text-sm font-semibold rounded-full disabled:opacity-60">
          {submitLabel}
        </button>
      </div>
    </form>
  );
}

function MemoryCard({ item }) {
  const tag = TAGS.find((t) => t.type === item.type);
  return (
    <div>
      <p className="text-[13px] font-semibold leading-snug">{item.title}</p>
      {item.latex && (
        <div className="text-sm mt-1">
          <Formula latex={item.latex} />
        </div>
      )}
      {item.content && (
        <p className="text-[13px] mt-0.5 leading-snug whitespace-pre-line break-words">{item.content}</p>
      )}
      <p className="text-xs text-ink-soft mt-1">
        <span>#{tag?.label}</span>
        {item.count > 1 && <span className="text-danger"> · repeated {item.count} times</span>}
        {item.learned && <span className="text-success"> · learned</span>}
      </p>
    </div>
  );
}

function RailButton({ label, icon: Icon, active, badge, onTip, className = "", ...props }) {
  const show = (e) => onTip({ label, el: e.currentTarget });
  const hide = () => onTip(null);
  return (
    <button
      aria-label={label}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
      className={`relative w-11 h-11 shrink-0 flex items-center justify-center rounded-xl transition ${
        active ? "bg-accent/25 text-ink ring-1 ring-inset ring-accent/40" : "text-ink-soft hover:text-ink hover:bg-hover"
      } ${className}`}
      {...props}
    >
      <Icon className="w-[18px] h-[18px]" strokeWidth={1.6} />
      {badge > 0 && (
        <span className="absolute right-0 top-0 min-w-[18px] h-[18px] px-1 rounded-full bg-ink text-button-ink tabular-nums text-[11px] leading-[18px]">
          {badge}
        </span>
      )}
    </button>
  );
}

// onToggle verilmezse (telefondaki çekmece) daraltma düğmesi gösterilmez.
export default function FolderSidebar({
  library, // { folders, notebooks }
  memory, // cheat sheet kayıtları ve hatalar: { key, type, title, content, latex, count, learned }
  notebookId,
  reviewCount,
  onOpenNotebook,
  onCreate, // sonuç: başarılıysa true
  onEdit,
  onDelete, // (kind, id, ad): onayı App sorar
  onOpenReviews,
  collapsed = false,
  width, // açık panelin genişliği; çekmecede verilmez
  onToggle,
}) {
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [openFolders, setOpenFolders] = useState(() => new Set());
  const [tag, setTag] = useState(null);
  const [adding, setAdding] = useState(null); // yeni kaydın konacağı yer { parentId }
  const [editing, setEditing] = useState(null); // "folder:3" | "notebook:1"
  const [tip, setTip] = useState(null); // şeritteki simgenin adı { label, el }
  const toggleRef = useRef(null);
  const focusToggle = useRef(false);

  const currentFolder = library.notebooks.find((n) => n.id === notebookId)?.folderId ?? null;

  // Açılan defter, kapalı klasörün içinde gizli kalmasın
  useEffect(() => {
    const path = pathOf(library, currentFolder).map((f) => f.id);
    if (path.length) setOpenFolders((open) => new Set([...open, ...path]));
  }, [notebookId, currentFolder]);

  // Basılan ok kaybolunca odak, karşı haldeki oka geçsin
  useEffect(() => {
    setTip(null);
    if (focusToggle.current) toggleRef.current?.focus({ preventScroll: true });
    focusToggle.current = false;
  }, [collapsed]);

  const handleToggle = () => {
    focusToggle.current = true;
    onToggle(!collapsed);
  };

  const toggleFolder = (id) =>
    setOpenFolders((open) => {
      const next = new Set(open);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  if (collapsed) {
    const root = childrenOf(library, null);
    const tipRect = tip?.el.getBoundingClientRect();
    return (
      <div className="panel-in flex h-full w-[72px] flex-col items-start pl-1.5 pb-4">
        <button
          ref={toggleRef}
          onClick={handleToggle}
          aria-expanded={false}
          aria-label="Expand folder panel"
          title="Expand folder panel"
          className="w-11 h-11 shrink-0 flex items-center justify-center rounded-xl text-ink-soft hover:text-ink hover:bg-hover transition"
        >
          <ChevronRight className="w-5 h-5" strokeWidth={1.6} />
        </button>
        <div
          onScroll={() => setTip((t) => t && { ...t })} // ipucu simgeyle birlikte kaysın
          className="no-scrollbar fade-bottom flex-1 min-h-0 overflow-y-auto flex flex-col gap-1 pt-1 pb-12"
        >
          <RailButton
            label={`All Notes, ${memory.length} ${memory.length === 1 ? "entry" : "entries"}`}
            icon={Library}
            onTip={setTip}
            onClick={() => {
              setTag(null);
              setMemoryOpen(true);
              onToggle(false);
            }}
          />
          {root.folders.map((f) => (
            <RailButton
              key={f.id}
              label={`${f.name}, ${countNotebooks(library, f.id)} ${countNotebooks(library, f.id) === 1 ? "notebook" : "notebooks"}`}
              icon={Folder}
              active={pathOf(library, currentFolder).some((p) => p.id === f.id)}
              onTip={setTip}
              onClick={() => {
                setOpenFolders((open) => new Set([...open, f.id]));
                onToggle(false);
              }}
            />
          ))}
          {root.notebooks.map((n) => (
            <RailButton
              key={`n${n.id}`}
              label={n.title}
              icon={NotebookPen}
              active={n.id === notebookId}
              onTip={setTip}
              onClick={() => onOpenNotebook(n.id)}
            />
          ))}
        </div>
        <RailButton
          label="New notebook or folder"
          icon={Plus}
          onTip={setTip}
          onClick={() => {
            setAdding({ parentId: currentFolder });
            onToggle(false);
          }}
          className="pebble pebble-shape !text-button-ink mb-2"
        />
        <RailButton
          label={`Review today, ${reviewCount} ${reviewCount === 1 ? "topic" : "topics"}`}
          icon={Repeat}
          badge={reviewCount}
          onTip={setTip}
          onClick={onOpenReviews}
        />
        {tip && (
          <span
            role="tooltip"
            className="float-card pointer-events-none fixed z-50 -translate-y-1/2 rounded-lg px-3 py-1.5 text-[13px] whitespace-nowrap"
            style={{ left: tipRect.right + 10, top: tipRect.top + tipRect.height / 2 }}
          >
            {tip.label}
          </span>
        )}
      </div>
    );
  }

  const shown = tag ? memory.filter((m) => m.type === tag) : memory;

  const edit = (kind, entry, name, parentId) => {
    const key = `${kind}:${entry.id}`;
    if (editing !== key) return null;
    return (
      <div className="py-2">
        <EntryForm
          initial={{ name, parentId }}
          places={foldersOutside(library, kind === "folder" ? entry.id : null)}
          submitLabel="Save"
          onCancel={() => setEditing(null)}
          onDelete={() => onDelete(kind, entry.id, name)}
          onSubmit={async (next) => {
            const done = await onEdit(kind, entry.id, { name, parentId }, next);
            if (done) setEditing(null);
            return done;
          }}
        />
      </div>
    );
  };

  const toggleEdit = (key) => setEditing((e) => (e === key ? null : key));

  const branch = (parentId, depth) => {
    const { folders, notebooks } = childrenOf(library, parentId);
    return (
      <>
        {folders.map((f) => {
          const open = openFolders.has(f.id);
          const isEmpty = open && !Object.values(childrenOf(library, f.id)).some((list) => list.length);
          return (
            <React.Fragment key={`f${f.id}`}>
              <Row
                icon={open ? FolderOpen : Folder}
                name={f.name}
                count={countNotebooks(library, f.id)}
                depth={depth}
                open={open}
                onClick={() => toggleFolder(f.id)}
                onEdit={() => toggleEdit(`folder:${f.id}`)}
              />
              {edit("folder", f, f.name, f.parentId)}
              {open && branch(f.id, depth + 1)}
              {isEmpty && (
                <button
                  onClick={() => setAdding({ parentId: f.id })}
                  className="w-full min-h-10 pr-2 flex items-center gap-2 rounded-lg text-left text-[13px] text-ink-soft hover:text-ink hover:bg-hover"
                  style={{ paddingLeft: 12 + Math.min(depth + 1, 4) * 14 }}
                >
                  <Plus className="w-4 h-4 shrink-0" strokeWidth={1.6} />
                  Add notebook
                </button>
              )}
            </React.Fragment>
          );
        })}
        {notebooks.map((n) => (
          <React.Fragment key={`n${n.id}`}>
            <Row
              icon={NotebookPen}
              name={n.title}
              title={n.description ? `${n.title}: ${n.description}` : n.title}
              depth={depth}
              current={n.id === notebookId}
              onClick={() => onOpenNotebook(n.id)}
              onEdit={() => toggleEdit(`notebook:${n.id}`)}
            />
            {edit("notebook", n, n.title, n.folderId)}
          </React.Fragment>
        ))}
      </>
    );
  };

  return (
    <div className={`flex h-full flex-col ${onToggle ? "panel-in" : ""}`} style={{ width }}>
      <div className="relative px-6 pt-1 pb-3">
        <h2 className="font-medium text-2xl leading-tight">Folders</h2>
        <p className="text-[13px] text-ink-soft">the agent's live memory</p>
        {onToggle && (
          <button
            ref={toggleRef}
            onClick={handleToggle}
            aria-expanded
            aria-label="Collapse folder panel"
            title="Collapse folder panel"
            className="absolute right-8 top-0 w-10 h-10 flex items-center justify-center rounded-xl text-ink-soft hover:text-ink hover:bg-hover transition"
          >
            <ChevronLeft className="w-5 h-5" strokeWidth={1.6} />
          </button>
        )}
      </div>

      <div className="fade-bottom flex-1 min-h-0 overflow-y-auto pl-4 pr-2 mr-6 pb-12">
        <Row
          icon={Library}
          name="All Notes"
          count={shown.length}
          open={memoryOpen}
          onClick={() => setMemoryOpen((v) => !v)}
        />
        {memoryOpen && (
          <div className="px-3 py-3 space-y-3">
            {shown.length === 0 && (
              <p className="text-[13px] text-ink-soft">
                {tag ? "No entries with this tag." : "No entries yet. The agent adds them here after a Check."}
              </p>
            )}
            {shown.map((item) => (
              <MemoryCard key={item.key} item={item} />
            ))}
          </div>
        )}

        {branch(null, 0)}
        {!library.folders.length && !library.notebooks.length && (
          <p className="px-3 py-2 text-[13px] text-ink-soft">No notebooks yet. Add your first one with +.</p>
        )}

        <h3 className="px-2 mt-5 mb-2 text-sm font-semibold">Tags</h3>
        <div className="px-1 flex flex-wrap gap-2">
          {TAGS.map((t) => (
            <button
              key={t.type}
              onClick={() => {
                const next = tag === t.type ? null : t.type;
                setTag(next);
                if (next) setMemoryOpen(true); // filtre sonucu hemen görünsün
              }}
              aria-pressed={tag === t.type}
              className={`h-8 px-2.5 rounded-full text-[13px] tabular-nums transition hover:brightness-125 ${t.color} ${
                tag === t.type ? "ring-2 ring-ink-soft font-medium" : ""
              }`}
            >
              #{t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="relative pl-4 pr-8 pb-4">
        {adding ? (
          <EntryForm
            withKind
            key={adding.parentId ?? "ana"}
            initial={{ name: "", parentId: adding.parentId }}
            places={foldersOutside(library, null)}
            submitLabel="Add"
            onCancel={() => setAdding(null)}
            onSubmit={async (entry) => {
              const done = await onCreate(entry);
              if (done) setAdding(null);
              return done;
            }}
          />
        ) : (
          <>
            <button
              onClick={() => setAdding({ parentId: currentFolder })}
              className="pebble pebble-shape absolute right-8 -top-10 z-10 w-11 h-11 flex items-center justify-center transition"
              title="New notebook or folder"
              aria-label="New notebook or folder"
            >
              <Plus className="w-5 h-5" strokeWidth={1.6} />
            </button>
            <button
              onClick={onOpenReviews}
              className="float-card w-full rounded-2xl p-3 flex items-center gap-3 text-left hover:bg-hover transition"
            >
              <span className="w-9 h-9 shrink-0 rounded-lg bg-selected flex items-center justify-center">
                <Repeat className="w-[18px] h-[18px] text-ink-soft" strokeWidth={1.6} />
              </span>
              <span className="min-w-0">
                <span className="block text-[13px] font-semibold leading-snug">Review today</span>
                <span className="block text-xs text-ink-soft leading-snug">
                  {reviewCount ? `${reviewCount} ${reviewCount === 1 ? "topic is" : "topics are"} waiting for you` : "Nothing to review today"}
                </span>
              </span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}
