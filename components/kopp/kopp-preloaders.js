/* The 7 preloaders. Each is fn(root, opts) -> { finished: Promise, destroy }.

   root holds your REAL hero, already in the HTML:
     <section id="hero">
       <div data-kp-hero>
         <div data-kp-media><img ...></div>
         <div data-kp-copy>
           <nav data-kp-fade>...</nav>
           <h1><span class="kp-mask"><span class="kp-mask-in" data-kp-line>Line one</span></span></h1>
         </div>
       </div>
     </section>
   The preloader only adds things on top and removes them again. Everything
   animates TO the hero's natural CSS, so when it ends (or is skipped, or
   JavaScript never runs) the page is simply the page.

   Shared opts: ready (promise to wait for, capped at 4s), hold (ms),
   once (sessionStorage key: play once per visit), onDone.                    */
import { clamp, lerp, smooth, inOut, expoOut, EASE, reducedMotion, h, letters, scope } from "./kopp-core.js";

const UP = [{ transform: "translateY(110%)" }, { transform: "none" }];

function setup(root, name, opts) {
  const s = scope(root, name);
  const $ = (q) => [...root.querySelectorAll(q)];
  const parts = { hero: $("[data-kp-hero]")[0], media: $("[data-kp-media]")[0], copy: $("[data-kp-copy]")[0], lines: $("[data-kp-line]"), fades: $("[data-kp-fade]") };
  const all = [];
  let dead = false, done, skipped = false;
  const finished = new Promise((r) => { done = r; });
  const run = (el, frames, { at = 0, dur = 800, ease = EASE.out } = {}) => {
    const a = el.animate(frames, { delay: at, duration: dur, easing: ease, fill: "both" });
    all.push(a); return a.finished.catch(() => {});
  };
  /* Text rises out of an invisible edge, line after line. */
  const reveal = (at, { gap = 110, dur = 850, frames = UP } = {}) => Promise.all([
    ...parts.lines.map((el, i) => run(el, frames, { at: at + i * gap, dur })),
    ...parts.fades.map((el, i) => run(el, [{ opacity: 0 }, { opacity: 1 }], { at: at + 150 + i * 80, dur: 600 })),
  ]);
  /* Hide the hero's words while the logo plays. */
  const cover = () => { if (parts.copy) { parts.copy.style.visibility = "hidden"; s.undo(() => { parts.copy.style.visibility = ""; }); } };
  const uncover = () => { if (parts.copy) parts.copy.style.visibility = ""; };
  const clean = () => { if (dead) return; dead = true; all.forEach((a) => a.cancel()); s.destroy(); opts.onDone?.(); done(); };
  const wait = (ms) => new Promise((r) => { const t = setTimeout(r, ms); s.undo(() => { clearTimeout(t); r(); }); });
  const loaded = () => Promise.race([Promise.resolve(opts.ready), wait(4000)]).catch(() => {});
  let seen = false;
  try { seen = opts.once && sessionStorage.getItem(opts.once); if (opts.once) sessionStorage.setItem(opts.once, "1"); } catch {}
  const play = async (fn) => {
    if (reducedMotion() || seen) return clean();
    root.removeAttribute("data-kp-pending");
    // Never make anyone wait: a click, a key or a scroll ends it.
    const skip = () => { skipped = true; clean(); };
    ["pointerdown", "keydown", "wheel"].forEach((t) => s.on(window, t, skip, { passive: true }));
    try { await fn(); } catch (e) { console.error(e); }
    if (!skipped) clean();
  };
  root.removeAttribute("data-kp-pending");
  /* How far el must move to sit in the middle of root. */
  const toCentre = (el) => { const a = root.getBoundingClientRect(), b = el.getBoundingClientRect(); return { x: a.left + a.width / 2 - (b.left + b.width / 2), y: a.top + a.height / 2 - (b.top + b.height / 2) }; };
  return { s, ...parts, run, reveal, cover, uncover, wait, loaded, play, toCentre, dead: () => dead, api: { finished, destroy: clean } };
}
const node = (x) => (x == null ? null : typeof x === "string" ? h("span", {}, x) : x.cloneNode(true));

/* 1. PORTFOLIO ZOOM ----------------------------------------------------- */
export function portfolioZoom(root, opts = {}) {
  const k = setup(root, "zoom", opts), { tiles = [], hold = 350 } = opts;
  if (tiles.length) k.play(async () => {
    k.cover();
    const heroImg = k.media.querySelector("img,video");
    const grid = h("div.kp-zoom"), num = h("div.kp-zoom-count", {}, "0%");
    k.s.add(grid); k.s.add(num);
    const W = root.clientWidth, H = root.clientHeight, m = W < 768;
    const cols = m ? 3 : 5, rows = m ? 5 : 4, mid = (cols - 1) / 2, tw = m ? W * 0.42 : W * 0.235, th = m ? tw * 0.78 : tw * 0.62, gx = W * 0.02, gy = H * 0.035;
    // Columns sit at different depths. That is where the parallax comes from.
    const depth = m ? [0.88, 1, 1.14] : [1.16, 0.9, 1, 0.86, 1.12], tr = Math.floor(rows / 2);
    const list = [];
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
      const hit = c === mid && r === tr;
      const img = hit ? heroImg.cloneNode(true) : h("img", { src: tiles[(c * 2 + r) % tiles.length], alt: "" });
      const el = h("div.kp-zoom-tile", {}, img);
      grid.append(el);
      list.push({ el, img, hit, z: depth[c], x: W / 2 + (c - mid) * (tw + gx), y: H / 2 + (r - tr) * (th + gy) + (hit || c === mid ? 0 : (c % 2 ? 0.42 : 0.2) * (th + gy)), from: (c % 2 ? -1 : 1) * H * 1.25, late: Math.abs(c - mid) * 90 + (c % 2 ? rows - 1 - r : r) * 70 });
    }
    const IN = 1500, DIVE = 1350, S = W / tw;
    let t0 = 0, said = false;
    await new Promise((res) => {
      let raf;
      k.s.undo(() => { cancelAnimationFrame(raf); res(); });
      const step = (now) => {
        t0 ||= now;
        const t = now - t0, e = inOut(clamp((t - IN - 350 - hold) / DIVE)), s = Math.pow(S, e);
        num.textContent = `${Math.round(100 * clamp(t / (IN * 0.8)))}%`;
        num.style.opacity = 1 - smooth(IN * 0.7, IN, t);
        const cam = 1 - 1 / s; // the target sits at depth 1 and must reach scale s
        for (const q of list) {
          const z = q.z - cam, f = 1 / z, enter = q.from * (1 - expoOut(clamp((t - q.late) / IN)));
          if (!q.hit && z < 0.12) { q.el.style.visibility = "hidden"; continue; }
          const w = tw * q.z * f, hh0 = th * q.z * f;
          // Frame opens to the screen's shape; the photo inside grows slower.
          const hh = q.hit ? lerp(hh0, H, e * e) : hh0;
          const x = W / 2 + (q.x - W / 2) * q.z * f, y = H / 2 + (q.y - H / 2) * q.z * f + enter;
          Object.assign(q.el.style, { transform: `translate3d(${x - w / 2}px,${y - hh / 2}px,0)`, width: `${w}px`, height: `${hh}px`, zIndex: q.hit ? 99 : Math.round((2 - q.z) * 20) });
          if (q.hit) q.img.style.transform = `scale(${lerp(1.25, 1, e)})`;
          else q.el.style.filter = `brightness(${clamp(1 - (q.z - 0.86) * 0.9 - e * 0.35)})`;
        }
        // The title starts while the photo is still growing.
        if (!said && e > 0.86) { said = true; k.uncover(); k.title = k.reveal(0); }
        if (e < 1) raf = requestAnimationFrame(step); else res();
      };
      raf = requestAnimationFrame(step);
    });
    grid.remove(); await k.title;
  });
  return k.api;
}

/* 2. SLICED LETTERS ----------------------------------------------------- */
export function slicedLetters(root, opts = {}) {
  const k = setup(root, "sliced", opts), { name = "Studio", meta = [], hold = 450 } = opts;
  // The big name is part of the finished page here, so it stays.
  const word = h("div.kp-sl-word", { role: "img", "aria-label": name }, [...name].map((c) => {
    const g = c === " " ? "\u00a0" : c;
    return h("span.kp-sl-cell", { "aria-hidden": "true" }, h("span.kp-sl-reel", {}, h("b", {}, g), h("b", {}, g)));
  }));
  root.prepend(word); root.classList.add("is-sliced");
  const fit = () => { word.style.fontSize = "100px"; word.style.fontSize = `${(100 * root.clientWidth * 0.96) / word.scrollWidth}px`; root.style.setProperty("--kp-word", `${word.offsetHeight}px`); };
  fit(); addEventListener("resize", fit); document.fonts?.ready.then(fit);
  k.play(async () => {
    k.cover(); fit();
    const pct = h("span", {}, "0%"), bits = [...meta, null].map((t) => h("span.kp-mask", {}, h("span.kp-mask-in", {}, t ?? "Loading ", t == null ? pct : "")));
    k.s.add(h("div.kp-sl-meta", {}, bits));
    k.run(k.hero, [{ transform: "translateY(110%)" }, { transform: "translateY(110%)" }], { dur: 1 });
    const { y } = k.toCentre(word), mid = `translateY(${y}px)`;
    k.run(word, [{ transform: mid }, { transform: mid }], { dur: 1 });
    bits.forEach((b, i) => k.run(b.firstChild, UP, { at: i * 60, dur: 600 }));
    const t0 = performance.now(), iv = setInterval(() => { pct.textContent = `${Math.round(100 * expoOut(clamp((performance.now() - t0) / 1900)))}%`; }, 40);
    k.s.undo(() => clearInterval(iv));
    // Two copies of each letter pass one slot: the first goes straight
    // through and out of the top, the second follows it and stays.
    const roll = [...word.children].map((c, i) => k.run(c.firstChild, [{ transform: "translateY(200%)" }, { transform: "none" }], { at: 150 + i * 42, dur: 1150, ease: "cubic-bezier(0.5, 0, 0.1, 1)" }));
    await Promise.all([...roll, k.loaded()]); await k.wait(hold);
    pct.textContent = "100%"; clearInterval(iv);
    bits.forEach((b, i) => k.run(b.firstChild, [{ transform: "none" }, { transform: "translateY(-110%)" }], { at: i * 40, dur: 400 }));
    const D = { dur: 950, ease: "cubic-bezier(0.7, 0, 0.12, 1)" };
    k.uncover();
    await Promise.all([
      k.run(word, [{ transform: mid }, { transform: "none" }], D),
      k.run(k.hero, [{ transform: "translateY(100%) scale(.6)" }, { transform: "none" }], D),
      k.run(k.media, [{ transform: "scale(.82)" }, { transform: "none" }], { ...D, dur: 1150 }),
      k.reveal(720),
    ]);
  });
  const { destroy } = k.api;
  return { ...k.api, remove: () => { destroy(); word.remove(); root.classList.remove("is-sliced"); removeEventListener("resize", fit); } };
}

/* 3. CURTAIN LIFT ------------------------------------------------------- */
export function curtainLift(root, opts = {}) {
  const k = setup(root, "curtain", opts), { logo, sides = [], color = "#6f6350", hold = 650 } = opts;
  const mark = h("div.kp-cl-logo", {}, node(logo)); // stays on the hero afterwards
  root.append(mark);
  k.play(async () => {
    k.cover();
    const sheet = k.s.add(h("div.kp-sheet", { style: { background: color } }));
    const words = sides.map((t, i) => h("span.kp-mask.kp-cl-side", { "data-side": i }, h("span.kp-mask-in", {}, t)));
    words.forEach((w) => k.s.add(w));
    const { y } = k.toCentre(mark), mid = `translateY(${y}px)`;
    k.run(mark, [{ transform: mid, opacity: 0 }, { transform: mid, opacity: 1 }], { dur: 700 });
    await Promise.all([...words.map((w, i) => k.run(w.firstChild, UP, { at: 250 + i * 90, dur: 700 })), k.loaded()]);
    await k.wait(hold);
    words.forEach((w, i) => k.run(w.firstChild, [{ transform: "none" }, { transform: "translateY(-110%)" }], { at: i * 120, dur: 420 }));
    k.uncover();
    await Promise.all([
      k.run(sheet, [{ transform: "none" }, { transform: "translateY(-100%)" }], { at: 150, dur: 1000, ease: EASE.curtain }),
      // The logo leaves with the curtain but slower, and stops on the hero.
      k.run(mark, [{ transform: mid }, { transform: "none" }], { at: 190, dur: 1100, ease: EASE.curtain }),
      k.run(k.media, [{ transform: "translateY(14%) scale(1.08)" }, { transform: "none" }], { at: 150, dur: 1300, ease: EASE.curtain }),
      k.reveal(620), // shortened from 980 to keep the whole opening under 2s
    ]);
  });
  return { ...k.api, remove: () => { k.api.destroy(); mark.remove(); } };
}

/* 4. GRADIENT SWEEP ----------------------------------------------------- */
export function gradientSweep(root, opts = {}) {
  const k = setup(root, "gradient", opts), { logo, light = "#f4f4f4", dark = "#000", lines = 9, hold = 120 } = opts;
  k.play(async () => {
    k.cover();
    const sheet = k.s.add(h("div.kp-sheet.kp-gs", { style: { "--light": light, "--dark": dark } }));
    const mark = k.s.add(h("div.kp-gs-logo"));
    // The logo is cut into thin horizontal strips that land top to bottom.
    const strips = Array.from({ length: lines }, (_, i) => h("div", { "aria-hidden": i > 0, style: { clipPath: `inset(${(i * 100) / lines}% -5% ${100 - ((i + 1) * 100) / lines - 0.6}% -5%)` } }, node(logo)));
    mark.append(...strips);
    await Promise.all([...strips.map((el, i) => k.run(el, [{ opacity: 0, transform: "translateY(10px) scaleX(.7)" }, { opacity: 1, transform: "none" }], { at: 120 + i * 45, dur: 420 })), k.loaded()]);
    await k.wait(hold);
    // Dark climbs in from the bottom corners and closes at the top centre.
    k.run(mark, [{ opacity: 1 }, { opacity: 1, offset: 0.55 }, { opacity: 0 }], { dur: 720, ease: "linear" });
    await k.run(sheet, [{ "--kp-r": "125%" }, { "--kp-r": "-75%" }], { dur: 850, ease: "cubic-bezier(0.55, 0, 0.55, 1)" });
    k.uncover();
    await Promise.all([
      k.run(sheet, [{ opacity: 1, "--kp-r": "-75%" }, { opacity: 0, "--kp-r": "-75%" }], { dur: 900, ease: "ease-in-out" }),
      k.run(k.media, [{ transform: "scale(1.08)" }, { transform: "none" }], { dur: 1700 }),
      k.reveal(220),
    ]);
  });
  return k.api;
}

/* 5. SPINNING CUBE ------------------------------------------------------ */
export function spinningCube(root, opts = {}) {
  const k = setup(root, "cube", opts), { name = "Studio", icon, paper = "#f0ede8", hold = 550 } = opts;
  k.play(async () => {
    k.cover();
    const sheet = k.s.add(h("div.kp-sheet", { style: { background: paper } }));
    const cube = h("div.kp-cu-cube", {}, Array.from({ length: 6 }, () => h("i")));
    const line = h("div.kp-cu-icon", {}, node(icon) || (() => { const d = h("div"); d.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><path d="M12 1.8 21 7v10l-9 5.2L3 17V7z"/><path d="M12 12 21 7M12 12v10.2M12 12 3 7"/></svg>'; return d.firstChild; })());
    const text = letters(name), solid = h("div.kp-cu-solid", {}, cube), slot = h("div.kp-cu-slot", {}, solid, line), row = h("div.kp-cu-row", {}, slot, h("div.kp-cu-name", {}, text));
    k.s.add(row);
    k.run(k.hero, [{ transform: "translateY(110%)" }, { transform: "translateY(110%)" }], { dur: 1 });
    const { x } = k.toCentre(slot);
    // Born as a dot, turns as it grows, then steps left to make room.
    k.run(cube, [{ transform: "scale(0) rotateX(-20deg) rotateY(0deg)" }, { transform: "scale(1) rotateX(-35.26deg) rotateY(405deg)" }], { dur: 1250, ease: "cubic-bezier(0.3, 0, 0.2, 1)" });
    k.run(slot, [{ transform: `translateX(${x}px)` }, { transform: "none" }], { at: 760, dur: 560, ease: "cubic-bezier(0.5, 0, 0.1, 1)" });
    const said = [...text.children].map((c, i) => k.run(c, [{ transform: "translateY(120%)" }, { transform: "none" }], { at: 1040 + i * 45, dur: 600 }));
    // The solid cube hands over to the line icon once it is standing still.
    // Fade the wrapper: opacity on the cube itself would flatten its 3D.
    k.run(solid, [{ opacity: 1 }, { opacity: 0 }], { at: 1420, dur: 220 }); k.run(line, [{ opacity: 0 }, { opacity: 1 }], { at: 1420, dur: 220 });
    await Promise.all([...said, k.loaded()]); await k.wait(hold);
    k.uncover();
    // Up first, zoom second, overlapping: that overlap is the choreography.
    k.run(sheet, [{ backgroundColor: paper }, { backgroundColor: "#857f79" }], { dur: 700, ease: "ease-out" });
    k.run(row, [{ transform: "none" }, { transform: "translateY(-7cqh)" }], { dur: 700, ease: "ease-in" });
    await Promise.all([
      k.run(k.hero, [{ translate: "0 100%" }, { translate: "0 0" }], { dur: 1000, ease: "cubic-bezier(0.5, 0, 0.15, 1)" }).then(() => {}),
      k.run(k.hero, [{ transform: "scale(.8)" }, { transform: "none" }], { at: 420, dur: 900, ease: "cubic-bezier(0.6, 0, 0.15, 1)" }),
      k.reveal(1050),
    ]);
  });
  return k.api;
}

/* 6. BLURRED CLIP ------------------------------------------------------- */
export function blurredClip(root, opts = {}) {
  const k = setup(root, "clip", opts), { paper = "#ececec", hold = 200 } = opts;
  k.play(async () => {
    k.cover();
    const sheet = h("div.kp-sheet.is-under", { style: { background: paper } });
    root.prepend(sheet); k.s.undo(() => sheet.remove());
    k.run(k.media, [{ opacity: 0 }, { opacity: 0 }], { dur: 1 });
    await k.loaded(); await k.wait(hold);
    k.uncover();
    await Promise.all([
      k.run(k.media, [
        { opacity: 0, filter: "blur(16px)", borderRadius: "2cqw", transform: "perspective(120cqw) translateY(22cqh) rotateX(38deg) rotateZ(5deg) scale(.5)" },
        { opacity: 1, offset: 0.16 },
        { opacity: 1, filter: "blur(0px)", borderRadius: "0", transform: "perspective(120cqw) translateY(0) rotateX(0deg) rotateZ(0deg) scale(1)" }], { dur: 1250, ease: "cubic-bezier(0.22, 0.8, 0.2, 1)" }),
      // The words start before the picture has landed.
      k.reveal(560, { gap: 130, dur: 900, frames: [{ transform: "translateY(85%)", opacity: 0 }, { transform: "none", opacity: 1 }] }),
    ]);
  });
  return k.api;
}

/* 7. HERO DROP ---------------------------------------------------------- */
export function heroDrop(root, opts = {}) {
  const k = setup(root, "drop", opts), { path = "M20 30 C35 5 60 60 78 38 C96 14 112 18 104 40 C94 68 66 84 58 62 C52 44 34 48 20 30 Z", box = "0 0 124 90", name = "", color = "#0068e8", hold = 150 } = opts;
  root.style.setProperty("--kp-drop", color); root.classList.add("is-drop");
  const holder = h("div");
  holder.innerHTML = `<svg viewBox="${box}" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path pathLength="1" d="${path}"/></svg>`;
  const svg = holder.firstChild, brand = h("span.kp-dr-name", {}, name), mark = h("div.kp-dr-logo", {}, svg, brand);
  root.append(mark);
  // Titles come in word by word here, so split them (and join them again).
  k.lines.forEach((el) => { el.setAttribute("aria-label", el.textContent); el.replaceChildren(...el.textContent.trim().split(/\s+/).flatMap((w, i) => [i ? " " : "", h("span.kp-word", { "aria-hidden": "true" }, w)])); });
  k.play(async () => {
    k.cover();
    k.run(k.hero, [{ transform: "translateY(-102%)" }, { transform: "translateY(-102%)" }], { dur: 1 });
    k.run(brand, [{ opacity: 0 }, { opacity: 0 }], { dur: 1 });
    const { x, y } = k.toCentre(svg), mid = `translate(${x}px,${y}px) scale(1.9)`;
    k.run(svg, [{ transform: mid }, { transform: mid }], { dur: 1 });
    // A short dash runs a lap, then lets out into the whole line.
    const drawn = k.run(svg.firstChild, [
      { strokeDasharray: "0.03 0.97", strokeDashoffset: 0, easing: "cubic-bezier(0.4, 0, 0.6, 1)" },
      { strokeDasharray: "0.05 0.95", strokeDashoffset: -1, offset: 0.5, easing: "cubic-bezier(0.5, 0, 0.1, 1)" },
      { strokeDasharray: "1 0", strokeDashoffset: -1.35 }], { dur: 1650, ease: "linear" });
    await Promise.all([drawn, k.loaded()]); await k.wait(hold);
    k.uncover();
    const words = root.querySelectorAll(".kp-word");
    await Promise.all([
      k.run(svg, [{ transform: mid }, { transform: "none" }], { dur: 900, ease: EASE.curtain }),
      k.run(k.hero, [{ transform: "translateY(-102%)" }, { transform: "none" }], { at: 160, dur: 950, ease: "cubic-bezier(0.6, 0, 0.12, 1)" }),
      ...[...words].map((w, i) => k.run(w, [{ transform: "translateY(90%)", opacity: 0 }, { opacity: 1, offset: 0.25 }, { transform: "none", opacity: 1 }], { at: 760 + i * 80, dur: 650 })),
      k.run(brand, [{ opacity: 0, transform: "translateX(-.4em)" }, { opacity: 1, transform: "none" }], { at: 1150, dur: 500 }),
      ...k.fades.map((el) => k.run(el, [{ opacity: 0 }, { opacity: 1 }], { at: 900, dur: 600 })),
    ]);
  });
  return { ...k.api, remove: () => { k.api.destroy(); mark.remove(); root.classList.remove("is-drop"); } };
}
