import { useEffect, useRef, useState } from "react";
import { api } from "./api";
import { useTopic } from "./live";

const TIMEOUT_MS = 120000;
const FAILED = { error: true };

// Agent çalıştırır; sonuç WebSocket'ten gelir ve istek cevabından önce de ulaşabilir.
// onResult her sonuçta çağrılır, aynı sonuç için birden çok kez de çağrılabilir.
export function useAgent(pageId, live, session, onResult) {
  const recoverRef = useRef(null);
  const [busy, setBusy] = useState(null); // çalışan { mode, pageId }

  // Açık sayfada başka cihazın çalıştırdığı kontrolün sonucu
  useTopic(live, pageId && `/topic/page/${pageId}/result`, (result) => {
    if (!result.error) onResult(pageId, result);
  });

  // Bağlantı koptuysa sonuç mesajı kaçmış olabilir
  useEffect(() => {
    if (session) recoverRef.current?.().catch(() => {});
  }, [session]);

  const run = async (body) => {
    if (busy) throw new Error("The agent is already running.");
    setBusy({ mode: body.mode, pageId: body.pageId });
    const results = new Map();
    let runId = null;
    let finish = () => {};
    // Kullanıcı sonucu beklerken başka sayfaya geçebilir; bu abonelik ona bağlı değil
    const unsubscribe = live.subscribe(`/topic/page/${body.pageId}/result`, (result) => {
      results.set(result.runId, result);
      if (result.runId === runId) finish(result);
    });
    let timer;
    try {
      ({ runId } = await api.runAgent(body));
      const result = await new Promise((resolve) => {
        finish = resolve;
        if (results.has(runId)) resolve(results.get(runId));
        // Çalışmanın bitip bitmediği adım listesinden anlaşılır, notlar sayfadan okunur
        const recover = async () => {
          const steps = await api.getTrace(runId);
          const last = steps[steps.length - 1]?.tool;
          if (last === "error") resolve(FAILED);
          if (last !== "done") return false;
          const page = await api.getPage(body.pageId);
          resolve({ runId, mode: body.mode, annotations: page.annotations.filter((n) => n.runId === runId) });
          return true;
        };
        recoverRef.current = recover;
        timer = setTimeout(
          () => recover().then((done) => done || resolve(FAILED), () => resolve(FAILED)),
          TIMEOUT_MS
        );
      });
      if (result.error) throw new Error("The agent could not run, try again.");
      onResult(body.pageId, result);
      return result;
    } finally {
      clearTimeout(timer);
      recoverRef.current = null;
      unsubscribe();
      setBusy(null);
    }
  };

  return { busy, run };
}
