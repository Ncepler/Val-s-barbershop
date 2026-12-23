"use client";

// The walk through the shop. The server (and phones, reduced motion, no
// JavaScript) get still steps. On a larger screen the map is then pinned and
// scrolling moves the camera from the front door to each barber's chair.

import Image from "next/image";
import * as React from "react";

import { ShopDefs, ShopView, SPOTS, VIEWS, fit, viewBox, type Lit, type Point, type Rect } from "../demos/ShopMap";
import { Section } from "../ui/Section";
import { PHOTOS } from "@/lib/photos";
import { ADDRESS, BARBERS, MAPS_URL, PHONE, TEL } from "@/lib/shop";
import "./walk.css";

const PINNABLE = "(min-width: 768px) and (min-height: 500px) and (prefers-reduced-motion: no-preference)";

type Barber = (typeof BARBERS)[number];
const photoOf = (b: Barber) => PHOTOS[b.name.toLowerCase() as "al" | "vlad" | "rafael"];

type Tag = { key: string; text: string; at: Point; lit?: Lit; kind: "name" | "place" };

const NAMES: Tag[] = BARBERS.map((b) => ({ key: b.name, text: b.name, at: SPOTS.chair(b.chair), lit: b.chair, kind: "name" }));
const PLACES: Tag[] = [
  { key: "door", text: "Front door", at: SPOTS.door, lit: "door", kind: "place" },
  { key: "register", text: "Register", at: SPOTS.register, lit: "register", kind: "place" },
  { key: "waiting", text: "Waiting area", at: SPOTS.waiting, kind: "place" },
];
const TAGS = [...PLACES, ...NAMES];

// Stops of the pinned walk, in order.
const STOPS: { view: Rect; lit: Lit | null; barber?: Barber }[] = [
  { view: VIEWS.door, lit: "door" },
  { view: VIEWS.register, lit: "register" },
  ...BARBERS.map((b) => ({ view: VIEWS.chair(b.chair), lit: b.chair as Lit, barber: b })),
  { view: VIEWS.shop, lit: null },
];
const LAMPS = STOPS.flatMap((s) => (s.lit === null ? [] : [s.lit]));
const CHAIR_TAGS = BARBERS.map((b) => b.chair);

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
function StillMap({ view, lit, tags, chairs, describe }: { view: Rect; lit: Lit | null; tags: Tag[]; chairs: number[]; describe?: boolean }) {
  // The box has a fixed shape, so label positions are plain percentages.
  const box = fit(view, describe ? 0.9 : 4 / 3, describe ? 1 : 1.04);
  return (
    <div className={`walk-crop${describe ? " walk-crop-shop" : ""}`}>
      <ShopView view={box} lamps={lit === null ? [] : [lit]} on={lit} tags={chairs} describe={describe} />
      {tags.map((t) => (
        <span
          key={t.key}
          aria-hidden="true"
          className={`walk-tag walk-tag-${t.kind}`}
          data-on={(t.lit !== undefined && t.lit === lit) || undefined}
          style={{ left: `${((t.at.x - box.x) / box.w) * 100}%`, top: `${((t.at.y - box.y) / box.h) * 100}%` }}
        >
          {t.text}
        </span>
      ))}
    </div>
  );
}

function Still() {
  return (
    <div className="walk-still">
      {BARBERS.map((b) => (
        <div key={b.name} className="walk-step">
          <StillMap view={VIEWS.chair(b.chair)} lit={b.chair} tags={[]} chairs={[]} />
          <div>
            <BarberText barber={b} />
          </div>
        </div>
      ))}
      <div className="walk-step walk-step-shop">
        <StillMap view={VIEWS.shop} lit={null} tags={TAGS} chairs={CHAIR_TAGS} describe />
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

/** Camera between two stops: glide the center, zoom at an even rate. */
function between(a: Rect, b: Rect, t: number): Rect {
  const w = a.w * Math.pow(b.w / a.w, t);
  const h = a.h * Math.pow(b.h / a.h, t);
  const x = a.x + a.w / 2 + (b.x + b.w / 2 - a.x - a.w / 2) * t;
  const y = a.y + a.h / 2 + (b.y + b.h / 2 - a.y - a.h / 2) * t;
  return { x: x - w / 2, y: y - h / 2, w, h };
}

function Pinned() {
  const root = React.useRef<HTMLDivElement>(null);
  const stage = React.useRef<HTMLDivElement>(null);
  const svg = React.useRef<SVGSVGElement>(null);
  const bar = React.useRef<HTMLDivElement>(null);
  const tags = React.useRef<(HTMLSpanElement | null)[]>([]);
  const [stop, setStop] = React.useState(0);

  React.useEffect(() => {
    const el = root.current!;
    const box = stage.current!;
    let raf = 0;
    let shown = -1; // smoothed progress; -1 until the first frame
    let last = 0;
    let width = box.clientWidth;
    let height = box.clientHeight;

    const frame = (now: number) => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const p = clamp(-r.top / Math.max(1, r.height - innerHeight));
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;
      shown = shown < 0 ? p : shown + (p - shown) * (1 - Math.exp(-dt * 9));
      if (Math.abs(p - shown) < 0.0004) shown = p;

      // Each stop holds still for a while, then the camera walks to the next.
      const steps = STOPS.length - 1;
      const t = Math.min(steps, shown * (steps + 0.3));
      const i = Math.min(steps - 1, Math.floor(t));
      const f = ease(clamp((t - i - 0.22) / 0.56));
      const aspect = width / height;
      const view = between(fit(STOPS[i].view, aspect), fit(STOPS[i + 1].view, aspect), f);

      // A new viewBox each frame keeps the drawing sharp at any zoom.
      svg.current!.setAttribute("viewBox", viewBox(view));
      const k = width / view.w;
      TAGS.forEach((tag, n) => {
        const node = tags.current[n];
        if (!node) return;
        const x = (tag.at.x - view.x) * k;
        const y = (tag.at.y - view.y) * k;
        node.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
        // Never show half a label at the edge of the frame.
        const hw = node.offsetWidth / 2;
        node.style.visibility = x - hw < 4 || x + hw > width - 4 || y < 20 || y > height - 20 ? "hidden" : "visible";
      });
      bar.current!.style.transform = `scaleX(${shown.toFixed(4)})`;
      setStop(f < 0.5 ? i : i + 1);

      if (shown !== p) raf = requestAnimationFrame(frame);
      else last = 0;
    };
    const queue = () => {
      raf ||= requestAnimationFrame(frame);
    };

    const size = new ResizeObserver(() => {
      width = box.clientWidth;
      height = box.clientHeight;
      queue();
    });
    size.observe(box);
    addEventListener("scroll", queue, { passive: true });
    addEventListener("resize", queue);
    queue();
    return () => {
      size.disconnect();
      removeEventListener("scroll", queue);
      removeEventListener("resize", queue);
      cancelAnimationFrame(raf);
    };
  }, []);

  const lit = STOPS[stop].lit;
  const panel = (n: number) => ({ className: "walk-stop", "data-on": n === stop || undefined });

  return (
    <div ref={root} className="walk-pin" style={{ height: `${100 + (STOPS.length - 1) * 80}svh` }}>
      <div className="walk-sticky">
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
            {STOPS.map((s, n) =>
              s.barber ? (
                <div key={s.barber.name} {...panel(n)}>
                  <BarberText barber={s.barber} />
                </div>
              ) : null,
            )}
            <div {...panel(STOPS.length - 1)}>
              <EndText />
            </div>
          </div>
          <div className="walk-progress" aria-hidden="true">
            <div ref={bar} />
          </div>
        </div>

        <div ref={stage} className="walk-stage">
          <ShopView svgRef={svg} view={STOPS[0].view} lamps={LAMPS} on={lit} tags={CHAIR_TAGS} describe />
          {TAGS.map((t, n) => (
            <span
              key={t.key}
              ref={(node) => {
                tags.current[n] = node;
              }}
              aria-hidden="true"
              className={`walk-tag walk-tag-${t.kind}`}
              data-on={(t.lit !== undefined && t.lit === lit) || undefined}
              style={{ left: 0, top: 0, visibility: "hidden" }}
            >
              {t.text}
            </span>
          ))}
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
  return (
    <Section tone="dark" id="walk-in" className="walk" aria-labelledby="walk-in-title">
      <ShopDefs />
      <h2 id="walk-in-title" className="walk-sr">
        Walk through the shop
      </h2>
      {pinned ? <Pinned /> : <Still />}
    </Section>
  );
}
