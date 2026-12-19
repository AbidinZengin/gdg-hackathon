import { useEffect, useReducer, useRef, useState } from "react";
import { api } from "./api";
import { applyDrawing, DEVICE_ID, mergeSnapshot, newId, unsettled } from "./drawings";
import { useTopic } from "./live";

const HISTORY_LIMIT = 100;
const ECHO_TIMEOUT_MS = 8000;
const RESYNC_MS = 1200;
const SETTLE_MS = 2000;

// Açık sayfanın çizimleri ve agent notları. Her değişiklik önce ekranda uygulanır, sonra
// sunucuya gider; sunucudan geri yankılanana dek `pending` listesinde bekler. Bağlantı
// koparsa bekleyenler, yeniden bağlanınca güncel sayfanın üstüne tekrar gönderilir.
export function usePage(pageId, live, session) {
  const store = useRef(new Map()).current; // sayfa -> { page, items, notes }
  const pending = useRef(new Map()).current; // sayfa -> [{ msg, session, at }]
  const histories = useRef(new Map()).current; // sayfa -> { undo, redo }, yalnızca bu cihazın işlemleri
  const loads = useRef(new Map()).current; // sayfa -> sürmekte olan yüklemede gelen mesajlar
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const pageRef = useRef(pageId);
  pageRef.current = pageId;
  const [, render] = useReducer((n) => n + 1, 0);
  const [failed, setFailed] = useState(null); // yüklenemeyen sayfanın kimliği

  const waiting = (id) => pending.get(id) || [];

  const load = async (id) => {
    const queue = [];
    loads.set(id, queue);
    let page;
    try {
      page = await api.getPage(id);
    } catch (err) {
      if (loads.get(id) === queue) loads.delete(id);
      throw err;
    }
    if (loads.get(id) !== queue) return; // daha yeni bir yükleme başladı
    loads.delete(id);
    let items = mergeSnapshot(page.drawings || [], store.get(id)?.items || []);
    for (const msg of queue) items = applyDrawing(items, msg);
    const left = unsettled(waiting(id), items);
    pending.set(id, left);
    for (const { msg } of left) items = applyDrawing(items, msg);
    store.set(id, { page, items, notes: page.annotations || [] });
    render();
  };

  const send = (id, entry) => {
    entry.session = sessionRef.current;
    entry.at = Date.now();
    if (entry.session) live.publish(`/app/page/${id}/drawing`, entry.msg);
  };

  // Güncel sayfayı al, eski bağlantıda kalmış işlemleri yeniden gönder
  const sync = async (id) => {
    await load(id);
    if (!sessionRef.current) return;
    for (const entry of waiting(id)) if (entry.session !== sessionRef.current) send(id, entry);
    if (id !== pageRef.current) pending.delete(id); // abone olunmayan sayfadan yankı gelmez
  };

  const syncCurrent = () => {
    const id = pageId;
    setFailed((f) => (f === id ? null : f));
    return sync(id).catch(() => {
      if (!store.has(id)) setFailed(id);
    });
  };

  useTopic(live, pageId && `/topic/page/${pageId}/drawings`, (msg) => {
    const list = waiting(pageId);
    const echo = list.findIndex(
      (p) => p.msg.op === msg.op && p.msg.id === msg.id && (!msg.deviceId || msg.deviceId === DEVICE_ID)
    );
    if (echo >= 0) list.splice(echo, 1);
    loads.get(pageId)?.push(msg);
    // Bu öğe için bekleyen işlemimiz varsa sunucuya sonra ulaşacak ve o geçerli olacak
    if (list.some((p) => p.msg.id === msg.id)) return;
    const entry = store.get(pageId);
    if (!entry) return;
    if (msg.op === "RESTORE" && !entry.items.some((d) => d.id === msg.id)) {
      load(pageId).catch(() => {}); // silindiği sırada bu cihaz sayfada değildi
      return;
    }
    const items = applyDrawing(entry.items, msg);
    if (items === entry.items) return;
    store.set(pageId, { ...entry, items });
    render();
  });

  useEffect(() => {
    if (!pageId) return;
    syncCurrent();
    if (!session) return;
    for (const [id, list] of pending) if (id !== pageId && list.length) sync(id).catch(() => {});
    // Abonelik sunucuda yerleşirken araya giren çizim kaçmış olabilir
    const again = setTimeout(() => load(pageId).catch(() => {}), RESYNC_MS);
    // Yankısı hiç gelmeyen (sunucunun yok saydığı) işlem: sunucudaki sayfa geçerlidir
    const watch = setInterval(() => {
      const fresh = waiting(pageId).filter((p) => p.session !== session || Date.now() - p.at < ECHO_TIMEOUT_MS);
      if (fresh.length === waiting(pageId).length) return;
      pending.set(pageId, fresh);
      load(pageId).catch(() => {});
    }, 3000);
    return () => {
      clearTimeout(again);
      clearInterval(watch);
    };
  }, [pageId, session]);

  const commit = (id, msgs) => {
    const entry = store.get(id);
    if (!entry || !msgs.length) return;
    let { items } = entry;
    const list = waiting(id);
    for (const body of msgs) {
      const msg = { ...body, deviceId: DEVICE_ID };
      items = applyDrawing(items, msg);
      const item = { msg };
      list.push(item);
      send(id, item);
    }
    pending.set(id, list);
    store.set(id, { ...entry, items });
    render();
  };

  const historyOf = (id) => histories.get(id) || { undo: [], redo: [] };

  // added: [{ type, data }], removed: [kimlik]. Tek geri alma adımı olur.
  const change = (added, removed = []) => {
    const adds = added.map((d) => ({ op: "ADD", id: d.id || newId(), type: d.type, data: d.data }));
    if (!adds.length && !removed.length) return;
    const step = { added: adds.map((m) => m.id), removed };
    histories.set(pageId, { undo: [...historyOf(pageId).undo, step].slice(-HISTORY_LIMIT), redo: [] });
    commit(pageId, [...removed.map((id) => ({ op: "DELETE", id })), ...adds]);
  };

  const travel = (direction) => {
    const undo = direction === "undo";
    const { undo: past, redo: future } = historyOf(pageId);
    const source = [...(undo ? past : future)];
    const items = store.get(pageId)?.items || [];
    const is = (id, deleted) => items.some((d) => d.id === id && Boolean(d.deleted) === deleted);
    let msgs = [];
    let step;
    // Başka cihazda zaten değişmiş adımlar atlanır
    while (!msgs.length && source.length) {
      step = source.pop();
      const drop = (undo ? step.added : step.removed).filter((id) => is(id, false));
      const back = (undo ? step.removed : step.added).filter((id) => is(id, true));
      msgs = [...drop.map((id) => ({ op: "DELETE", id })), ...back.map((id) => ({ op: "RESTORE", id }))];
    }
    const other = undo ? future : past;
    const target = msgs.length ? [...other, step] : other;
    histories.set(pageId, undo ? { undo: source, redo: target } : { undo: target, redo: source });
    if (msgs.length) commit(pageId, msgs);
    else render();
  };

  // Metin kutusu: ilk yazışta eklenir, sonra güncellenir, boş bırakılırsa silinir
  const writeText = (id, data) => {
    const item = store.get(pageId)?.items.find((d) => d.id === id);
    if (!item) {
      if (data.text.trim()) change([{ id, type: "TEXT", data }]);
    } else if (item.deleted) {
      return; // yazarken başka cihazda silindi
    } else if (!data.text.trim()) {
      change([], [id]);
    } else if (data.text !== item.data.text) {
      commit(pageId, [{ op: "UPDATE", id, data }]);
    }
  };

  // Çizimler WebSocket'ten, agent isteği REST'ten gider: agent son yazılanı görsün diye
  // bekleyen işlemlerin sunucudan yankılanması beklenir
  const settle = async (id) => {
    for (const end = Date.now() + SETTLE_MS; waiting(id).length && Date.now() < end; ) {
      await new Promise((resolve) => setTimeout(resolve, 30));
    }
  };

  const setNotes = (id, fn) => {
    const entry = store.get(id);
    if (!entry) return;
    store.set(id, { ...entry, notes: fn(entry.notes) });
    render();
  };

  const current = store.get(pageId);
  const history = historyOf(pageId);
  return {
    page: current?.page,
    items: current?.items,
    notes: current?.notes,
    failed: Boolean(pageId) && failed === pageId && !current,
    retry: syncCurrent,
    change,
    writeText,
    setNotes,
    settle,
    undo: () => travel("undo"),
    redo: () => travel("redo"),
    canUndo: history.undo.length > 0,
    canRedo: history.redo.length > 0,
  };
}
