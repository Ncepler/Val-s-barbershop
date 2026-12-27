"use client";

// The walk through the shop. The server (and phones, reduced motion, no
// JavaScript) get still pictures of the 3D model. On a larger screen the model
// itself is pinned full screen and scrolling moves the camera from the front
// door to each barber's chair, then pulls back to the whole floor.

import Image from "next/image";
import * as React from "react";

import { Section } from "../ui/Section";
import { PHOTOS } from "@/lib/photos";
import { ADDRESS, BARBERS, MAPS_URL, PHONE, TEL } from "@/lib/shop";
import type { View } from "./scene";
import stills from "./stills.json";
import "./walk.css";

const PINNABLE = "(min-width: 768px) and (min-height: 500px) and (prefers-reduced-motion: no-preference)";

type Barber = (typeof BARBERS)[number];
const photoOf = (b: Barber) => PHOTOS[b.name.toLowerCase() as "val" | "vlad" | "rafael"];

const DESCRIPTION =
  "3D model of the shop seen from above. Barber chairs run front to back along the mirrors on the left wall: " +
  "Val's is the first inside the door, then an open chair, then Vlad's, and Rafael's is at the back. " +
  "The waiting area and a long mirror are on the right, and the register is just inside the door.";

const PLACES = [
  { key: "door", text: "Front door" },
  { key: "register", text: "Register" },
  { key: "waiting", text: "Waiting area" },
];
const TAGS = [...PLACES, ...BARBERS.map((b) => ({ key: b.name, text: b.name }))];
const isName = (key: string) => BARBERS.some((b) => b.name === key);
const STOP_COUNT = BARBERS.length + 3; // door, register, each barber, whole shop

function Photo({ barber }: { barber: Barber }) {
  const src = photoOf(barber);
  if (!src) return null;
  return (
    <div className="walk-photo">
      <Image src={src} alt={`${barber.name} at the shop`} fill sizes="(min-width: 768px) 24vw, 100vw" />
    </div>
  );
}

function BarberText({ barber }: { barber: Barber }) {
  return (
    <>
      <Photo barber={barber} />
      <h3 className="display walk-name">{barber.name}</h3>
      <p className="t-lead walk-line">{barber.note}</p>
    </>
  );
}

function EndText() {
  return (
    <>
      <h3 className="display walk-name">Walk in</h3>
      <p className="t-big display walk-address">
        <a href={MAPS_URL}>{ADDRESS}</a>
      </p>
      <p className="t-lead walk-line">
        Or call <a href={TEL}>{PHONE}</a>.
      </p>
    </>
  );
}

// ── Still steps ────────────────────────────────────────────────────────────
function Picture({ name, alt }: { name: string; alt: string }) {
  return (
    <Image
      src={`/walk/${name}.webp`}
      alt={alt}
      width={1600}
      height={1200}
      sizes="(min-width: 768px) 55vw, 100vw"
      quality={90}
    />
  );
}

function Still() {
  return (
    <div className="walk-still">
      {BARBERS.map((b) => (
        <div key={b.name} className="walk-step">
          <div className="walk-shot">
            <Picture name={b.name.toLowerCase()} alt={`${b.name}'s chair and mirror, 3D model of the shop`} />
          </div>
          <div>
            <BarberText barber={b} />
          </div>
        </div>
      ))}
      <div className="walk-step walk-step-shop">
        <div className="walk-shot">
          <Picture name="shop" alt={DESCRIPTION} />
          {TAGS.map((t) => {
            const at = stills[t.key as keyof typeof stills];
            return (
              <span
                key={t.key}
                aria-hidden="true"
                className={`walk-tag walk-tag-${isName(t.key) ? "name" : "place"}`}
                style={{ left: `${at.x}%`, top: `${at.y}%` }}
              >
                {t.text}
              </span>
            );
          })}
        </div>
        <div>
          <EndText />
        </div>
      </div>
    </div>
  );
}

// ── Pinned walk ────────────────────────────────────────────────────────────
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ease = (t: number) => t * t * (3 - 2 * t);

function Pinned({ onFail }: { onFail: () => void }) {
  const root = React.useRef<HTMLDivElement>(null);
  const stage = React.useRef<HTMLDivElement>(null);
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const bar = React.useRef<HTMLDivElement>(null);
  const tags = React.useRef<(HTMLSpanElement | null)[]>([]);
  const [stop, setStop] = React.useState(0);
  const [ready, setReady] = React.useState(false);

  React.useEffect(() => {
    const el = root.current!;
    const box = stage.current!;
    let dead = false;
    let raf = 0;
    let shown = -1; // smoothed progress; -1 until the first frame
    let last = 0;
    let drawn = "";
    let cleanup = () => {};

    const start = async () => {
      const { createShop, VIEWS, SPOTS } = await import("./scene");
      if (dead) return;
      const shop = createShop(canvas.current!);
      const stops: View[] = [VIEWS.door, VIEWS.register, ...BARBERS.map((b) => VIEWS.chair(b.chair)), VIEWS.shop];
      const spots = [SPOTS.door, SPOTS.register, SPOTS.waiting, ...BARBERS.map((b) => SPOTS.chair(b.chair))];
      let wide = true;

      const frame = (now: number) => {
        raf = 0;
        const r = el.getBoundingClientRect();
        const p = clamp(-r.top / Math.max(1, r.height - innerHeight));
        const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
        last = now;
        shown = shown < 0 ? p : shown + (p - shown) * (1 - Math.exp(-dt * 8));
        if (Math.abs(p - shown) < 0.0004) shown = p;

        // Each stop holds still for a while, then the camera walks to the next.
        const steps = stops.length - 1;
        const t = Math.min(steps, shown * (steps + 0.3));
        const i = Math.min(steps - 1, Math.floor(t));
        const f = ease(clamp((t - i - 0.22) / 0.56));
        const key = `${i}:${f.toFixed(4)}`;
        if (key !== drawn) {
          drawn = key;
          shop.render(stops[i], stops[i + 1], f);
          const overview = i === steps - 1 ? f : 0;
          TAGS.forEach((_, n) => {
            const node = tags.current[n];
            if (!node) return;
            const at = shop.project(spots[n]);
            node.style.transform = `translate3d(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
            node.style.opacity = String(clamp((overview - 0.85) / 0.15));
          });
        }
        bar.current!.style.transform = `scaleX(${shown.toFixed(4)})`;
        setStop(f < 0.5 ? i : i + 1);

        if (shown !== p) raf = requestAnimationFrame(frame);
        else last = 0;
      };
      const queue = () => {
        raf ||= requestAnimationFrame(frame);
      };

      const size = new ResizeObserver(() => {
        const w = box.clientWidth;
        const h = box.clientHeight;
        wide = w > h;
        // Keep the subject clear of the words: right of them, or above them.
        shop.resize(w, h, Math.min(devicePixelRatio, 1.75), wide ? [0.15, 0] : [0, 0.16]);
        drawn = "";
        queue();
      });
      size.observe(box);
      addEventListener("scroll", queue, { passive: true });
      cleanup = () => {
        size.disconnect();
        removeEventListener("scroll", queue);
        cancelAnimationFrame(raf);
        shop.dispose();
      };
      setReady(true);
    };

    // Load the model only as the visitor gets close to it.
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        near.disconnect();
        start().catch((error) => {
          console.warn("3D view unavailable", error);
          if (!dead) onFail();
        });
      },
      { rootMargin: "150% 0px" },
    );
    near.observe(el);
    return () => {
      dead = true;
      near.disconnect();
      cleanup();
    };
  }, [onFail]);

  const panel = (n: number) => ({ className: "walk-stop", "data-on": n === stop || undefined });

  return (
    <div ref={root} className="walk-pin" style={{ height: `${100 + (STOP_COUNT - 1) * 80}svh` }}>
      <div className="walk-sticky">
        <div ref={stage} className="walk-stage">
          {/* a still of the front door until the model is ready */}
          <Image src="/walk/door.webp" alt="" fill sizes="100vw" quality={90} style={{ objectFit: "cover" }} />
          <canvas ref={canvas} role="img" aria-label={DESCRIPTION} data-ready={ready || undefined} />
          {TAGS.map((t, n) => (
            <span
              key={t.key}
              ref={(node) => {
                tags.current[n] = node;
              }}
              aria-hidden="true"
              className={`walk-tag walk-tag-${isName(t.key) ? "name" : "place"}`}
              style={{ left: 0, top: 0, opacity: 0 }}
            >
              {t.text}
            </span>
          ))}
        </div>

        <div className="walk-panel">
          <div className="walk-stops">
            <div {...panel(0)}>
              <p className="display walk-name walk-name-place">Come on in</p>
              <p className="t-lead walk-line">Start at the front door. Scroll to walk to the chairs.</p>
            </div>
            <div {...panel(1)}>
              <p className="display walk-name walk-name-place">The register</p>
              <p className="t-lead walk-line">Just inside the door. Cash only.</p>
            </div>
            {BARBERS.map((b, n) => (
              <div key={b.name} {...panel(n + 2)}>
                <BarberText barber={b} />
              </div>
            ))}
            <div {...panel(STOP_COUNT - 1)}>
              <EndText />
            </div>
          </div>
          <div className="walk-progress" aria-hidden="true">
            <div ref={bar} />
          </div>
        </div>
      </div>
    </div>
  );
}

const subscribe = (change: () => void) => {
  const mq = matchMedia(PINNABLE);
  mq.addEventListener("change", change);
  return () => mq.removeEventListener("change", change);
};

export function WalkIn() {
  const pinned = React.useSyncExternalStore(
    subscribe,
    () => matchMedia(PINNABLE).matches,
    () => false,
  );
  const [failed, setFailed] = React.useState(false);
  const onFail = React.useCallback(() => setFailed(true), []);
  return (
    <Section tone="dark" id="walk-in" className="walk" aria-labelledby="walk-in-title">
      <h2 id="walk-in-title" className="walk-sr">
        Walk through the shop
      </h2>
      {pinned && !failed ? <Pinned onFail={onFail} /> : <Still />}
    </Section>
  );
}
