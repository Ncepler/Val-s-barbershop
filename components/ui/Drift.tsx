"use client";

import Image from "next/image";
import * as React from "react";

/**
 * Photo in a frame. The picture is larger than its window and drifts a little
 * as the page scrolls. Still with reduced motion or without JavaScript.
 * The frame takes its size from `className` (give it a height or aspect-ratio).
 */
export function Drift({
  src,
  alt,
  sizes,
  className = "",
  position = "50% 50%",
  zoom = 1,
}: {
  src: string;
  alt: string;
  sizes: string;
  className?: string;
  /** object-position, to choose the crop */
  position?: string;
  /** extra scale for a tight detail crop */
  zoom?: number;
}) {
  const frame = React.useRef<HTMLDivElement>(null);
  const layer = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const f = frame.current;
    const l = layer.current;
    if (!f || !l || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const draw = () => {
      raf = 0;
      const r = f.getBoundingClientRect();
      // -1 when the frame is just below the screen, 1 when just above it.
      const t = Math.max(-1, Math.min(1, (innerHeight / 2 - (r.top + r.height / 2)) / ((innerHeight + r.height) / 2)));
      l.style.transform = `translate3d(0, ${(t * r.height * 0.07).toFixed(1)}px, 0)`;
    };
    const queue = () => {
      raf ||= requestAnimationFrame(draw);
    };
    draw();
    addEventListener("scroll", queue, { passive: true });
    addEventListener("resize", queue);
    return () => {
      removeEventListener("scroll", queue);
      removeEventListener("resize", queue);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div ref={frame} className={`drift ${className}`}>
      <div ref={layer} className="drift-layer">
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          style={{ objectFit: "cover", objectPosition: position, scale: String(zoom), transformOrigin: position }}
        />
      </div>
    </div>
  );
}
