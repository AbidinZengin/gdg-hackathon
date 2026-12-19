import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { LINE_H } from "../drawings";

export const TEXT_SIZE = 24;
const WRITE_DELAY_MS = 400;

// Sayfadaki tek metin kutusu. Yazılanlar kısa aralıklarla gönderilir; kullanıcı yazarken
// başka cihazdan gelen metin imleci bozmaz.
export default function TextBox({ data, color, editable, autoFocus, onWrite, onLeave }) {
  const ref = useRef(null);
  const [value, setValue] = useState(data.text);
  const latest = useRef({});
  latest.current = { value, onWrite };
  const dirtyRef = useRef(false);
  const timerRef = useRef(null);

  useEffect(() => {
    if (!dirtyRef.current) setValue(data.text);
  }, [data.text]);

  useEffect(() => {
    if (autoFocus) ref.current.focus({ preventScroll: true });
  }, []);

  useLayoutEffect(() => {
    ref.current.style.height = "0px";
    ref.current.style.height = `${Math.max(LINE_H, ref.current.scrollHeight)}px`;
  }, [value, data.width, data.fontSize]);

  const flush = () => {
    clearTimeout(timerRef.current);
    if (!dirtyRef.current) return;
    dirtyRef.current = false;
    latest.current.onWrite(latest.current.value);
  };
  useEffect(() => {
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush(); // sayfa değişirken son yazılan kaybolmasın
    };
  }, []);

  const size = data.fontSize || TEXT_SIZE;
  return (
    <textarea
      ref={ref}
      value={value}
      onChange={(e) => {
        latest.current.value = e.target.value;
        setValue(e.target.value);
        dirtyRef.current = true;
        clearTimeout(timerRef.current);
        // Tamamen silinen kutu, odak çıkınca kaldırılır
        if (e.target.value.trim()) timerRef.current = setTimeout(flush, WRITE_DELAY_MS);
      }}
      onBlur={() => {
        flush();
        onLeave();
      }}
      readOnly={!editable}
      tabIndex={editable ? 0 : -1}
      aria-label="Text box"
      spellCheck={false}
      className={`absolute block bg-transparent resize-none overflow-hidden rounded !outline-none ${
        editable ? "ring-1 ring-inset ring-line focus:ring-ink-soft" : "pointer-events-none"
      }`}
      style={{
        left: data.x,
        top: data.y,
        width: data.width,
        color,
        fontSize: size,
        lineHeight: `${Math.max(LINE_H, size * 1.3)}px`,
        padding: "0 8px",
        textRendering: "geometricPrecision",
      }}
    />
  );
}
