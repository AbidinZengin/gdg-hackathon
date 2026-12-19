import { useEffect, useMemo, useRef, useState } from "react";
import { Client } from "@stomp/stompjs";

// STOMP bağlantısı. Abonelikler kayıtta tutulur ve her yeniden bağlanmada tazelenir.
function createLive(onSession) {
  const subs = new Set();
  let count = 0;
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  const client = new Client({
    brokerURL: `${proto}//${window.location.host}/ws`,
    reconnectDelay: 1500,
  });
  const attach = (sub) => {
    sub.handle = client.subscribe(sub.destination, (frame) => {
      let body;
      try {
        body = JSON.parse(frame.body);
      } catch {
        return; // bozuk mesaj
      }
      sub.fn(body);
    });
  };
  client.onConnect = () => {
    subs.forEach(attach);
    onSession(++count);
  };
  client.onWebSocketClose = () => onSession(0);

  return {
    start: () => client.activate(),
    stop: () => client.deactivate(),
    publish: (destination, body) => client.publish({ destination, body: JSON.stringify(body) }),
    subscribe: (destination, fn) => {
      const sub = { destination, fn };
      subs.add(sub);
      if (client.connected) attach(sub);
      return () => {
        subs.delete(sub);
        if (client.connected) sub.handle?.unsubscribe();
      };
    },
  };
}

// session: 0 bağlantı yok; her bağlanışta büyüyen sayı. Değişince veriler tazelenir.
export function useLive(enabled) {
  const [session, setSession] = useState(0);
  const live = useMemo(() => createLive(setSession), []);
  useEffect(() => {
    if (!enabled) return;
    live.start();
    return () => {
      live.stop();
    };
  }, [enabled, live]);
  return { live, session };
}

// destination boşsa abone olmaz; fn her çizimde yenilense de abonelik kopmaz
export function useTopic(live, destination, fn) {
  const fnRef = useRef(fn);
  fnRef.current = fn;
  useEffect(() => {
    if (!destination) return;
    return live.subscribe(destination, (body) => fnRef.current(body));
  }, [live, destination]);
}
