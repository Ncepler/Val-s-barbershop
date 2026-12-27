"use client";

// A button that only acts after being held down, for things that can't be undone.

import * as React from "react";

const HOLD_MS = 3000;

export function HoldButton({ label, disabled, onHeld }: { label: string; disabled?: boolean; onHeld: () => void }) {
  const [holding, setHolding] = React.useState(false);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setHolding(false);
  };
  const start = () => {
    if (timer.current || disabled) return;
    setHolding(true);
    timer.current = setTimeout(() => {
      stop();
      onHeld();
    }, HOLD_MS);
  };
  React.useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  return (
    <button
      type="button"
      className="ad-btn ad-hold"
      style={{ "--hold": `${HOLD_MS}ms` } as React.CSSProperties}
      data-holding={holding || undefined}
      disabled={disabled}
      onPointerDown={(e) => e.button === 0 && start()}
      // The pop-up closes while the finger is still down, and lifting it would
      // tap whatever is underneath. Listening on the button itself still works
      // once it's gone from the page.
      onTouchStart={(e) => e.currentTarget.addEventListener("touchend", (end) => end.preventDefault(), { once: true, passive: false })}
      onPointerUp={stop}
      onPointerCancel={stop}
      onPointerLeave={stop}
      // A finger sliding off doesn't count as leaving, so check where it is.
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) stop();
      }}
      onKeyDown={(e) => {
        if (e.key !== " " && e.key !== "Enter") return;
        e.preventDefault();
        if (!e.repeat) start();
      }}
      onKeyUp={stop}
      onBlur={stop}
      onContextMenu={(e) => e.preventDefault()}
    >
      {label}
      <span className="ad-hold-fill" aria-hidden="true">
        {label}
      </span>
    </button>
  );
}
