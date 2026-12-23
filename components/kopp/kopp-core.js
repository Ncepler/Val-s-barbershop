/* Shared helpers for the Kopp design effects. No dependencies. */
export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const expoOut = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
export const inOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
/* Frame-rate independent easing toward a target. rate 6 = graceful, 24 = tight. */
export const damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));

export const EASE = {
  curtain: "cubic-bezier(0.76, 0, 0.24, 1)", // big surfaces: slow, fast, slow
  out: "cubic-bezier(0.16, 1, 0.3, 1)",      // text and things arriving
};
export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/* h("div.kp-x", {attrs}, ...children) */
export function h(sel, props = {}, ...kids) {
  const [tag, ...cls] = sel.split(".");
  const el = document.createElement(tag || "div");
  if (cls.length) el.className = cls.join(" ");
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === "style") for (const [p, x] of Object.entries(v)) p.startsWith("--") ? el.style.setProperty(p, x) : (el.style[p] = x);
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  el.append(...kids.flat().filter((k) => k != null));
  return el;
}
export const photo = (item, eager = true) =>
  h("img", { src: item.src, alt: item.alt || item.title || "", draggable: "false", loading: eager ? "eager" : "lazy", decoding: "async" });
/* Text that can rise out of an invisible edge. Animate the inner span. */
export const masked = (text) => h("span.kp-mask", {}, h("span.kp-mask-in", {}, text));
export const letters = (text) =>
  h("span.kp-letters", { role: "text", "aria-label": text }, [...text].map((c) => h("span", { "aria-hidden": "true" }, c === " " ? "\u00a0" : c)));

/* Collects everything an effect must undo, so destroy() leaves nothing behind. */
export function scope(root, name) {
  const undo = [];
  const before = root.getAttribute("data-kopp");
  root.setAttribute("data-kopp", name);
  undo.push(() => (before == null ? root.removeAttribute("data-kopp") : root.setAttribute("data-kopp", before)));
  const s = {
    add: (el, parent = root) => { parent.append(el); undo.push(() => el.remove()); return el; },
    on: (t, type, fn, opt) => { t.addEventListener(type, fn, opt); undo.push(() => t.removeEventListener(type, fn, opt)); },
    undo: (fn) => undo.push(fn),
    /* One rAF loop that sleeps while the effect is off screen. */
    loop: (fn) => {
      let raf = 0, last = 0, seen = true;
      const tick = (now) => {
        const dt = Math.min(0.064, last ? (now - last) / 1000 : 0.016);
        last = now;
        fn(dt, now);
        raf = seen ? requestAnimationFrame(tick) : 0;
      };
      const io = new IntersectionObserver(([e]) => {
        seen = e.isIntersecting;
        if (seen && !raf) { last = 0; raf = requestAnimationFrame(tick); }
      });
      io.observe(root);
      raf = requestAnimationFrame(tick);
      undo.push(() => { io.disconnect(); cancelAnimationFrame(raf); });
    },
    destroy: () => { while (undo.length) undo.pop()(); },
  };
  return s;
}

/* Pinning without hijacking the scroll: root becomes `screens` tall and holds a
   sticky full-height stage. progress() is 0..1 through the pinned distance. */
export function pin(s, root, screens) {
  const prev = root.style.height;
  root.style.height = `calc(${screens} * 100svh)`;
  s.undo(() => { root.style.height = prev; });
  const stage = s.add(h("div.kp-stage.is-pinned"));
  const progress = () => {
    const r = root.getBoundingClientRect();
    return clamp(-r.top / Math.max(1, r.height - stage.clientHeight));
  };
  const scrollTo = (p) => {
    const r = root.getBoundingClientRect();
    window.scrollTo({ top: window.scrollY + r.top + p * (r.height - stage.clientHeight), behavior: reducedMotion() ? "auto" : "smooth" });
  };
  return { stage, progress, scrollTo };
}
