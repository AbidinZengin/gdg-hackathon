import React, { useRef } from "react";

const STEP = 16;

// Yan panelin deftere bakan kenarındaki tutamaç. edge: panelin hangi kenarı. onDrag sürüklerken genişliği, bırakınca null alır.
export default function SidebarHandle({ label, edge = "right", width, min, max, onDrag, onDrop, onStep, onReset }) {
  const side = edge === "right" ? 1 : -1; // sola çekince sağdaki panel genişler
  const dragRef = useRef(null); // { x, width, next, frame, moved }

  const move = (e) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) < 3) return; // tıklama panelin boyunu değiştirmesin
    drag.moved = true;
    drag.next = drag.width + dx * side;
    // Kare başına en fazla bir güncelleme
    if (!drag.frame)
      drag.frame = requestAnimationFrame(() => {
        drag.frame = 0;
        onDrag(drag.next, drag.width);
      });
  };

  const end = () => {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    cancelAnimationFrame(drag.frame);
    if (drag.moved) onDrop(drag.next, drag.width);
  };

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={Math.round(width)}
      aria-valuemin={min}
      aria-valuemax={max}
      title="Drag to resize. Double-click to reset"
      onPointerDown={(e) => {
        if (e.button > 0 || !e.isPrimary) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        dragRef.current = { x: e.clientX, width, next: width, frame: 0, moved: false };
      }}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
      onDoubleClick={onReset}
      onKeyDown={(e) => {
        const direction = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
        if (!direction) return;
        e.preventDefault(); // ok tuşları sayfa da değiştiriyor
        onStep(direction * side * STEP);
      }}
      className="group absolute inset-y-0 z-30 w-6 -ml-3 flex items-center justify-center cursor-col-resize select-none touch-none rounded-full"
      style={{ left: edge === "right" ? width : 0 }}
    >
      <span className="h-14 w-1.5 rounded-full bg-accent opacity-80 transition group-hover:opacity-100 group-active:opacity-100 group-focus-visible:opacity-100" />
    </div>
  );
}
