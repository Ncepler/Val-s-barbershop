"use client";

// "No preference" bookings: a pop-up for whoever takes them, which tucks into
// the bell in the corner when tapped away.

import * as React from "react";
import { BARBER_NAMES, formatDate, formatTime, type Booking } from "@/lib/booking/schedule";

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Moves `card` from where it sits into the middle of `bell`, as keyframes. */
function intoBell(card: HTMLElement, bell: HTMLElement): Keyframe[] {
  if (calm()) return [{ opacity: 1 }, { opacity: 0 }];
  const c = card.getBoundingClientRect();
  const b = bell.getBoundingClientRect();
  const x = b.left + b.width / 2 - (c.left + c.width / 2);
  const y = b.top + b.height / 2 - (c.top + c.height / 2);
  return [
    { transform: "none", opacity: 1 },
    { opacity: 1, offset: 0.7 },
    { transform: `translate(${x}px, ${y}px) scale(0.06)`, opacity: 0 },
  ];
}

export function Bell({ count, ref, onOpen }: { count: number; ref: React.Ref<HTMLButtonElement>; onOpen: () => void }) {
  return (
    <button ref={ref} type="button" className="ad-bell" onClick={onOpen} aria-label={`Notifications, ${count} waiting`}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2.5a1.5 1.5 0 0 0-1.5 1.5v.7C7.9 5.4 6 7.8 6 10.7V15l-2 2.5V19h16v-1.5L18 15v-4.3c0-2.9-1.9-5.3-4.5-6V4A1.5 1.5 0 0 0 12 2.5ZM9.5 20.5a2.5 2.5 0 0 0 5 0Z" />
      </svg>
      {count > 0 && <span className="ad-badge">{count}</span>}
    </button>
  );
}

export function WaitingPopup({
  waiting,
  today,
  taken,
  bell,
  assign,
  details,
  close,
}: {
  waiting: Booking[];
  today: string;
  taken: (b: Booking, barber: string) => boolean;
  bell: React.RefObject<HTMLButtonElement | null>;
  assign: (id: string, barber: string) => Promise<string>;
  details: (b: Booking) => void;
  close: () => void;
}) {
  const dialog = React.useRef<HTMLDialogElement>(null);
  const shownAt = React.useRef(0);
  const leaving = React.useRef(false);
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    const d = dialog.current;
    if (!d || d.open) return;
    shownAt.current = performance.now();
    d.showModal();
    if (bell.current) {
      d.animate(intoBell(d, bell.current).reverse().map(({ offset, ...k }) => ({ ...k, offset: offset && 1 - offset })), {
        duration: 320,
        easing: "cubic-bezier(0.23, 1, 0.32, 1)",
      });
    }
  }, [bell]);

  async function tuckAway() {
    const d = dialog.current;
    const b = bell.current;
    if (leaving.current) return;
    leaving.current = true;
    if (d && b) {
      d.classList.add("is-leaving");
      await d.animate(intoBell(d, b), { duration: 480, easing: "cubic-bezier(0.77, 0, 0.175, 1)", fill: "forwards" }).finished;
      if (!calm()) {
        b.animate(
          [{ transform: "none" }, { transform: "scale(1.3) rotate(-14deg)" }, { transform: "rotate(10deg)" }, { transform: "none" }],
          { duration: 420, easing: "ease-out" },
        );
      }
    }
    close();
  }

  return (
    <dialog
      ref={dialog}
      className="ad-sheet ad-waiting"
      aria-label="No preference"
      onClose={close}
      onCancel={(e) => {
        e.preventDefault();
        tuckAway();
      }}
      // It appears by itself, so a tap already on its way must not pick a barber.
      onClickCapture={(e) => {
        if (performance.now() - shownAt.current < 500) e.stopPropagation();
      }}
      onClick={(e) => {
        // Only a tap on the dimmed screen around the card, not on its padding.
        if (e.target !== e.currentTarget || !e.detail) return;
        const r = e.currentTarget.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) tuckAway();
      }}
    >
      <h2 className="display">{waiting.length ? "Who's taking them?" : "Nothing waiting"}</h2>
      {waiting.length > 0 && <p>No preference. Tap your name.</p>}
      {error && <p className="ad-warn" role="alert">{error}</p>}
      <ul>
        {waiting.map((b) => (
          <li key={b.id}>
            <button type="button" className="ad-any-who" onClick={() => details(b)}>
              <strong>
                {b.date === today ? "Today" : formatDate(b.date, "short")}, {formatTime(b.time)}
              </strong>{" "}
              {b.name}
            </button>
            <div className="ad-pick">
              {BARBER_NAMES.map((barber) => (
                <button
                  key={barber}
                  type="button"
                  className="ad-btn"
                  disabled={taken(b, barber)}
                  onClick={async () => setError(await assign(b.id, barber))}
                >
                  {barber}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>
      <button type="button" className="ad-btn ad-btn-quiet" onClick={tuckAway}>Later</button>
    </dialog>
  );
}
