// The shop map: a cutaway of the floor drawn from just outside the front
// door, so the picture matches what you see walking in. The station wall runs
// down the left with the chairs in front of it, the long mirror and waiting
// chairs run down the right, the register sits by the door.
//
// The scene is modeled in feet and run through a simple pinhole projection.
// x = 0 is the station wall (left), x = W the mirror wall (right),
// y = 0 the storefront, y = D the back wall, z is up.
//
// The room is drawn once (<ShopDefs/>) and every view of it (<ShopView/>) is a
// viewBox onto that one drawing plus whatever is lit. Labels are HTML placed
// by the caller from the points exported here.

import * as React from "react";

// ── Room + camera ──────────────────────────────────────────────────────────
const W = 20;
const D = 40;
const H = 9;

const EYE = { x: 9, y: -30, z: 34 };
const F = 1150;
const CX = 470;
const HY = -350;

type Pt = [number, number];

function P(x: number, y: number, z: number): Pt {
  const d = y - EYE.y;
  return [CX + (F * (x - EYE.x)) / d, HY + (F * (EYE.z - z)) / d];
}

const pts = (list: Pt[]) => list.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(" ");

// ── Chairs ─────────────────────────────────────────────────────────────────
// Positions count back from the door. Chairs without a barber are drawn too.
const CHAIR_X = 4.6; // center of the chair base, feet off the station wall
const CHAIR_YS = [10, 16.5, 23, 29.5];

// ── Palette (illustration only) ────────────────────────────────────────────
const C = {
  wall: "#4b3728",
  wallBack: "#3b2b20",
  wood: "#9a5a2c",
  woodDark: "#73401d",
  woodTop: "#c08048",
  leather: "#2b2421",
  leatherHi: "#57493f",
  arm: "#1c1715",
  armHi: "#6a5b4f",
  chrome: "#d8d0c2",
  chromeDark: "#9c9284",
  mat: "#241c17",
  waiting: "#8a2a2a",
  waitingHi: "#ab3c36",
  brass: "#cfa866",
};

// The same chair, under the lamp.
const LIT: Record<string, string> = {
  [C.leather]: "#53291c",
  [C.leatherHi]: "#b9744a",
  [C.arm]: "#24120d",
  [C.armHi]: "#e8b477",
  [C.chrome]: "#fff6e4",
  [C.chromeDark]: "#d3bd96",
};

// A box face list, with only faces that point at the eye.
type Face = { d: string; fill: string; lit?: string; stroke?: string };
type Item = { key: string; depth: number; faces: Face[]; chair?: number; extra?: React.ReactNode };

function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * k));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * k));
  const b = Math.min(255, Math.round((n & 255) * k));
  return `rgb(${r},${g},${b})`;
}

// Fill for a face under the lamp, keeping the same side shading.
const lit = (color: string, k = 1) => (LIT[color] ? shade(LIT[color], k) : undefined);

function box(
  key: string,
  [x0, x1]: [number, number],
  [y0, y1]: [number, number],
  [z0, z1]: [number, number],
  color: string,
  opts: { chair?: number; top?: string; stroke?: string } = {},
): Item {
  const faces: Face[] = [];
  const stroke = opts.stroke;
  // side facing the eye in x
  if (EYE.x > x1) {
    faces.push({
      d: pts([P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)]),
      fill: shade(color, 0.62),
      lit: lit(color, 0.7),
      stroke,
    });
  } else if (EYE.x < x0) {
    faces.push({
      d: pts([P(x0, y0, z0), P(x0, y1, z0), P(x0, y1, z1), P(x0, y0, z1)]),
      fill: shade(color, 0.62),
      lit: lit(color, 0.7),
      stroke,
    });
  }
  // front (toward the door)
  faces.push({
    d: pts([P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1)]),
    fill: shade(color, 0.82),
    lit: lit(color, 0.88),
    stroke,
  });
  // top
  if (EYE.z > z1) {
    faces.push({
      d: pts([P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)]),
      fill: opts.top ?? color,
      lit: lit(opts.top ?? color),
      stroke,
    });
  }
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  // Painter's key: distance from the eye to the box's nearest point in plan.
  const nx = Math.max(x0, Math.min(EYE.x, x1));
  const ny = Math.max(y0, Math.min(EYE.y, y1));
  const depth = Math.hypot(nx - EYE.x, ny - EYE.y) * 0.5 + Math.hypot(cx - EYE.x, cy - EYE.y) * 0.5;
  return { key, depth, faces, chair: opts.chair };
}

// A flat disc / half-disc on the floor (or at height z).
function disc(cx: number, cy: number, r: number, z: number, from = 0, to = Math.PI * 2, steps = 40): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = from + ((to - from) * i) / steps;
    out.push(P(cx + Math.cos(a) * r, cy + Math.sin(a) * r, z));
  }
  return out;
}

// A cylinder seen from above: top disc + the silhouette band below it.
function cylinder(key: string, cx: number, cy: number, r: number, z0: number, z1: number, color: string, chair?: number): Item {
  const top = disc(cx, cy, r, z1);
  // the half of the band facing the door / eye
  const band = [...disc(cx, cy, r, z1, Math.PI, Math.PI * 2, 20), ...disc(cx, cy, r, z0, Math.PI, Math.PI * 2, 20).reverse()];
  return {
    key,
    depth: Math.hypot(cx - EYE.x, cy - EYE.y) - r,
    chair,
    faces: [
      { d: pts(band), fill: shade(color, 0.7), lit: lit(color, 0.75) },
      { d: pts(top), fill: color, lit: lit(color) },
    ],
  };
}

// One barber chair, facing the mirror (−x). Built from the photo of the
// shop's own chair: wide padded back with a headrest, chunky armrests,
// chrome footrest, round chrome base.
function chair(n: number, cy: number): Item[] {
  const x = CHAIR_X;
  const items: Item[] = [];
  items.push(cylinder(`c${n}-base`, x + 0.2, cy, 1.15, 0, 0.22, C.chromeDark, n));
  items.push(cylinder(`c${n}-pole`, x + 0.2, cy, 0.32, 0.22, 1.4, C.chrome, n));
  // footrest plate + arm
  items.push(box(`c${n}-foot`, [x - 1.95, x - 1.2], [cy - 0.75, cy + 0.75], [0.55, 0.72], C.chrome, { chair: n, top: C.chromeDark }));
  items.push(box(`c${n}-leg`, [x - 1.25, x - 0.75], [cy - 0.7, cy + 0.7], [0.72, 1.55], C.leather, { chair: n, top: C.leatherHi }));
  // seat
  items.push(box(`c${n}-seat`, [x - 0.8, x + 1.05], [cy - 1.0, cy + 1.0], [1.4, 2.15], C.leather, { chair: n, top: C.leatherHi }));
  // arms
  items.push(box(`c${n}-armL`, [x - 0.9, x + 1.0], [cy - 1.42, cy - 1.0], [1.5, 2.85], C.arm, { chair: n, top: C.armHi }));
  items.push(box(`c${n}-armR`, [x - 0.9, x + 1.0], [cy + 1.0, cy + 1.42], [1.5, 2.85], C.arm, { chair: n, top: C.armHi }));
  // back + headrest
  items.push(box(`c${n}-back`, [x + 1.05, x + 1.55], [cy - 1.1, cy + 1.1], [1.6, 4.4], C.leather, { chair: n, top: C.leatherHi }));
  items.push(box(`c${n}-head`, [x + 1.1, x + 1.5], [cy - 0.55, cy + 0.55], [4.4, 5.0], C.leather, { chair: n, top: C.leatherHi }));
  return items;
}

// ── Scene ──────────────────────────────────────────────────────────────────
function buildScene() {
  const items: Item[] = [];

  // Station wall run: one mirror bay per chair, shelving towers between.
  const BAY = 6.5;
  const firstBay = CHAIR_YS[0] - BAY / 2; // 8
  const towers = [firstBay, ...CHAIR_YS.map((y) => y + BAY / 2)]; // 8,15,22,29,36

  // Counter segments, one per bay, so they sort cleanly against the chairs.
  CHAIR_YS.forEach((y, i) => {
    items.push(box(`counter${i}`, [0, 1.9], [y - BAY / 2 + 0.7, y + BAY / 2 - 0.7], [0, 3], C.wood, { top: C.woodTop }));
  });
  towers.forEach((y, i) => {
    items.push(box(`tower${i}`, [0, 1.6], [y - 0.7, y + 0.7], [0, 8], C.wood, { top: C.woodDark }));
  });

  // Register counter by the door + the till on it.
  items.push(box("register", [0, 2.4], [1.2, 6.2], [0, 3.6], C.wood, { top: C.woodTop }));
  items.push(box("till", [0.6, 1.8], [3.0, 4.4], [3.6, 4.4], "#4a443c", { top: "#8a8174" }));

  // Waiting area: four chairs along the mirror wall, three under the window.
  [4.0, 6.4, 8.8, 11.2].forEach((y, i) => {
    items.push(box(`wseat${i}`, [W - 2.6, W - 0.8], [y - 0.9, y + 0.9], [1.2, 1.7], C.waiting, { top: C.waitingHi }));
    items.push(box(`wback${i}`, [W - 0.9, W - 0.5], [y - 0.9, y + 0.9], [1.2, 3.2], C.waiting, { top: C.waitingHi }));
  });
  [11.5, 13.9, 16.3].forEach((x, i) => {
    items.push(box(`fseat${i}`, [x - 0.9, x + 0.9], [0.8, 2.6], [1.2, 1.7], C.waiting, { top: C.waitingHi }));
    items.push(box(`fback${i}`, [x - 0.9, x + 0.9], [0.4, 0.8], [1.2, 3.2], C.waiting, { top: C.waitingHi }));
  });
  items.push(box("table", [12.6, 15.6], [5.6, 7.6], [1.2, 1.55], C.wood, { top: "#b57a48" }));
  items.push(box("table-base", [13.4, 14.8], [6.2, 7.0], [0, 1.2], C.woodDark));
  // Coat rack partway down the mirror wall.
  items.push(cylinder("rack-foot", W - 2.2, 17, 0.7, 0, 0.12, C.woodDark));
  items.push(box("rack-pole", [W - 2.3, W - 2.1], [16.9, 17.1], [0.12, 6.2], C.woodDark));
  items.push(cylinder("rack-top", W - 2.2, 17, 0.55, 6.0, 6.3, C.wood));

  CHAIR_YS.forEach((y, i) => items.push(...chair(i + 1, y)));

  items.sort((a, b) => b.depth - a.depth);
  return { items, towers };
}

const SCENE = buildScene();

// ── Views ──────────────────────────────────────────────────────────────────
export type Rect = { x: number; y: number; w: number; h: number };
export type Point = { x: number; y: number };

/** The smallest map rectangle around a block of the room (in feet). */
function around(xs: [number, number], ys: [number, number], zs: [number, number]): Rect {
  const all = xs.flatMap((x) => ys.flatMap((y) => zs.map((z) => P(x, y, z))));
  const u = all.map((p) => p[0]);
  const v = all.map((p) => p[1]);
  const x = Math.min(...u);
  const y = Math.min(...v);
  return { x, y, w: Math.max(...u) - x, h: Math.max(...v) - y };
}

const point = (x: number, y: number, z: number): Point => {
  const [px, py] = P(x, y, z);
  return { x: px, y: py };
};

/** Where the camera looks. `chair` is the position counting back from the door. */
export const VIEWS = {
  door: around([0.5, 10], [-2.5, 6], [0, 4.5]),
  register: around([-0.2, 4.4], [0.8, 7], [0, 5]),
  chair: (chair: number): Rect => {
    const y = CHAIR_YS[chair - 1];
    return around([0.4, 8.6], [y - 2.4, y + 2.4], [0, 5.6]);
  },
  shop: around([0, W], [-1, D], [0, H]),
};

/** Points that HTML labels hang on. */
export const SPOTS = {
  door: point(5.8, 0, 0),
  register: point(1.2, 3.7, 5.4),
  waiting: point(14.1, 10.2, 0),
  chair: (chair: number): Point => point(CHAIR_X + 3.6, CHAIR_YS[chair - 1], 3.6),
};

/** Grow a rectangle to a width / height ratio, with a margin around it. */
export function fit(r: Rect, aspect: number, pad = 1.06): Rect {
  let w = r.w * pad;
  let h = r.h * pad;
  if (w / h < aspect) w = h * aspect;
  else h = w / aspect;
  return { x: r.x + r.w / 2 - w / 2, y: r.y + r.h / 2 - h / 2, w, h };
}

export const viewBox = (r: Rect) => `${r.x.toFixed(2)} ${r.y.toFixed(2)} ${r.w.toFixed(2)} ${r.h.toFixed(2)}`;

// ── Drawing ────────────────────────────────────────────────────────────────
const BASE = "shopmap-room";

function Faces({ item, under }: { item: Item; under?: boolean }) {
  return (
    <>
      {item.faces.map((f, j) => (
        <polygon
          key={j}
          points={f.d}
          fill={(under && f.lit) || f.fill}
          // A lit chair gets a warm rim so its parts read apart.
          stroke={under ? "#ffdca0" : (f.stroke ?? "rgba(0,0,0,.4)")}
          strokeWidth={under ? 0.35 : 0.5}
          strokeLinejoin="round"
        />
      ))}
    </>
  );
}

/** The room itself. Render once per page, before any <ShopView/>. */
export function ShopDefs() {
  const { items, towers } = SCENE;
  const floor = pts([P(0, 0, 0), P(W, 0, 0), P(W, D, 0), P(0, D, 0)]);
  const leftWall = pts([P(0, 0, 0), P(0, D, 0), P(0, D, H), P(0, 0, H)]);
  const rightWall = pts([P(W, 0, 0), P(W, D, 0), P(W, D, H), P(W, 0, H)]);
  const backWall = pts([P(0, D, 0), P(W, D, 0), P(W, D, H), P(0, D, H)]);

  const planks: React.ReactNode[] = [];
  for (let x = 0.75; x < W; x += 0.75) {
    const [a, b] = P(x, 0, 0);
    const [c, d] = P(x, D, 0);
    planks.push(<line key={x} x1={a.toFixed(1)} y1={b.toFixed(1)} x2={c.toFixed(1)} y2={d.toFixed(1)} stroke="#2a1508" strokeOpacity={0.35} strokeWidth={0.8} />);
  }
  // staggered plank seams
  for (let y = 2; y < D; y += 4) {
    for (let x = 0; x < W; x += 0.75) {
      const yy = y + ((x / 0.75) % 3) * 1.33;
      if (yy > D) continue;
      const [a, b] = P(x, yy, 0);
      const [c, d] = P(x + 0.75, yy, 0);
      planks.push(<line key={`s${x}-${y}`} x1={a.toFixed(1)} y1={b.toFixed(1)} x2={c.toFixed(1)} y2={d.toFixed(1)} stroke="#2a1508" strokeOpacity={0.28} strokeWidth={0.7} />);
    }
  }

  const [a, b] = P(0, 0, 0);
  const [c] = P(W, 0, 0);
  const [ga] = P(3.0, 0, 0);
  const [gb] = P(6.2, 0, 0);

  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="sm-floor" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#b8743f" />
          <stop offset="1" stopColor="#7a4a2a" />
        </linearGradient>
        <linearGradient id="sm-mirror" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#a9b0aa" />
          <stop offset=".45" stopColor="#5d6561" />
          <stop offset=".6" stopColor="#8b938e" />
          <stop offset="1" stopColor="#566059" />
        </linearGradient>
        <radialGradient id="sm-pool">
          <stop offset="0" stopColor="#ffd794" stopOpacity=".95" />
          <stop offset=".55" stopColor="#ffc270" stopOpacity=".45" />
          <stop offset="1" stopColor="#ffc270" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="sm-beam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe2ad" stopOpacity="0" />
          <stop offset="1" stopColor="#ffe2ad" stopOpacity=".3" />
        </linearGradient>
        <linearGradient id="sm-street" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#cfa866" stopOpacity=".4" />
          <stop offset="1" stopColor="#cfa866" stopOpacity="0" />
        </linearGradient>

        <g id={BASE}>
          {/* shell */}
          <polygon points={backWall} fill={C.wallBack} />
          <polygon points={leftWall} fill={C.wall} />
          <polygon points={rightWall} fill={shade(C.wall, 1.12)} />
          <polygon points={floor} fill="url(#sm-floor)" />
          {planks}

          {/* long mirror down the right wall, with the style posters above it */}
          <polygon points={pts([P(W, 3, 3.2), P(W, 38, 3.2), P(W, 38, 7.0), P(W, 3, 7.0)])} fill="url(#sm-mirror)" stroke={C.brass} strokeWidth={1.2} />
          {Array.from({ length: 16 }, (_, i) => {
            const y0 = 4 + i * 2.1;
            return (
              <polygon
                key={`poster${i}`}
                points={pts([P(W, y0, 7.3), P(W, y0 + 1.5, 7.3), P(W, y0 + 1.5, 8.6), P(W, y0, 8.6)])}
                fill="#e6dac1"
                fillOpacity={0.75}
              />
            );
          })}

          {/* station mirrors on the left wall, one behind each chair */}
          {CHAIR_YS.map((y) => (
            <polygon
              key={y}
              points={pts([P(0, y - 2.6, 3.4), P(0, y + 2.6, 3.4), P(0, y + 2.6, 7.4), P(0, y - 2.6, 7.4)])}
              fill="url(#sm-mirror)"
              stroke={C.brass}
              strokeWidth={1.2}
            />
          ))}
          {/* sconces over the towers */}
          {towers.map((y) => {
            const [sx, sy] = P(0.15, y, 8.4);
            return <circle key={y} cx={sx} cy={sy} r={4} fill="#ffdc9e" />;
          })}

          {/* storefront line, door gap and the street */}
          <polygon points={`${a},${b} ${c},${b} ${c},${b + 60} ${a},${b + 60}`} fill="url(#sm-street)" />
          <line x1={a} y1={b} x2={ga} y2={b} stroke="#e6dac1" strokeWidth={3.5} />
          <line x1={gb} y1={b} x2={c} y2={b} stroke="#e6dac1" strokeWidth={3.5} />
          <path
            d={`M ${gb} ${b} A ${gb - ga} ${(gb - ga) * 0.35} 0 0 1 ${ga} ${b - (gb - ga) * 0.35}`}
            fill="none"
            stroke={C.brass}
            strokeDasharray="5 5"
            strokeWidth={1.5}
          />
          <line x1={ga} y1={b} x2={ga} y2={b - (gb - ga) * 0.35} stroke={C.brass} strokeWidth={3} />

          {/* mats under each chair */}
          {CHAIR_YS.map((y) => (
            <polygon key={y} points={pts(disc(2.0, y, 3.1, 0.01, -Math.PI / 2, Math.PI / 2))} fill={C.mat} stroke="#5a4636" strokeWidth={1} />
          ))}

          {/* everything that stands up, back to front */}
          {items.map((it) => (
            <g key={it.key}>
              <Faces item={it} />
            </g>
          ))}
        </g>
      </defs>
    </svg>
  );
}

export type Lit = "door" | "register" | number;

/** The light on one stop: a veil over the rest of the room, then the lamp. */
function Lamp({ at, uid }: { at: Lit; uid: string }) {
  const chair = typeof at === "number" ? at : null;
  const y = chair ? CHAIR_YS[chair - 1] : at === "door" ? 0.5 : 3.7;
  const x = chair ? CHAIR_X : at === "door" ? 4.6 : 1.4;
  const [cx, cy] = P(x, y, chair ? 2 : 1.5);
  const reach = chair ? 150 : 190;
  const [gx, gy] = P(x, y, 0);
  const [ex] = P(x + (chair ? 3.4 : 3), y, 0);
  const veil = `${uid}-veil-${at}`;
  // The register's light sits on the counter, the others on the floor.
  const top = at === "register" ? P(x, y, 3.6)[1] : gy;

  return (
    <>
      <radialGradient id={veil} gradientUnits="userSpaceOnUse" cx={cx} cy={cy} r={reach}>
        <stop offset=".3" stopColor="#120b06" stopOpacity="0" />
        <stop offset="1" stopColor="#120b06" stopOpacity=".66" />
      </radialGradient>
      <rect x={-1500} y={-1500} width={4000} height={4000} fill={`url(#${veil})`} />
      <ellipse cx={gx} cy={top} rx={ex - gx} ry={(ex - gx) * 0.6} fill="url(#sm-pool)" style={{ mixBlendMode: "screen" }} />
      {chair ? (
        <>
          {/* the chair again, lit, over its own pool of light */}
          {SCENE.items
            .filter((it) => it.chair === chair)
            .map((it) => (
              <g key={it.key}>
                <Faces item={it} under />
              </g>
            ))}
          <polygon
            points={pts([P(x - 0.6, y, 9.5), P(x + 1.6, y, 9.5), P(x + 3, y + 1.4, 0), P(x - 2.4, y + 1.4, 0)])}
            fill="url(#sm-beam)"
            style={{ mixBlendMode: "screen" }}
          />
        </>
      ) : null}
    </>
  );
}

type ShopViewProps = {
  /** what the viewBox starts on */
  view: Rect;
  /** every light this view can switch between */
  lamps?: Lit[];
  on?: Lit | null;
  /** chairs that get a leader line to their name tag */
  tags?: number[];
  className?: string;
  svgRef?: React.Ref<SVGSVGElement>;
  /** give the drawing a title and description for screen readers */
  describe?: boolean;
};

export function ShopView({ view, lamps = [], on = null, tags = [], className, svgRef, describe }: ShopViewProps) {
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <svg
      ref={svgRef}
      className={className}
      viewBox={viewBox(view)}
      preserveAspectRatio="xMidYMid meet"
      {...(describe
        ? { role: "img", "aria-labelledby": `${uid}-title`, "aria-describedby": `${uid}-desc` }
        : { "aria-hidden": true })}
      focusable="false"
    >
      {describe ? (
        <>
          <title id={`${uid}-title`}>Where each barber stands</title>
          <desc id={`${uid}-desc`}>
            Cutaway of the shop seen from the front door. The barber chairs run front to back along the mirrors on the
            left wall: Al&apos;s is the first inside the door, then an open chair, then Vlad&apos;s, and Rafael&apos;s is
            at the back. The waiting area and a long mirror are on the right, and the register is just inside the door.
          </desc>
        </>
      ) : null}
      <use href={`#${BASE}`} />
      {lamps.map((at) => (
        <g key={at} className="walk-lamp" data-on={at === on || undefined}>
          <Lamp at={at} uid={uid} />
        </g>
      ))}
      {tags.map((chair) => {
        const to = SPOTS.chair(chair);
        const [hx, hy] = P(CHAIR_X + 1.55, CHAIR_YS[chair - 1], 4.7);
        return <line key={chair} x1={hx} y1={hy} x2={to.x} y2={to.y} stroke={C.brass} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />;
      })}
    </svg>
  );
}
