"use client";

import Image from "next/image";
import * as React from "react";

// Small fixed badge, bottom-left, after the hero. Click to expand it, click
// anywhere to close it.
export function StickyLogo() {
  const [visible, setVisible] = React.useState(false);
  const [expanded, setExpanded] = React.useState(false);

  React.useEffect(() => {
    const hero = document.getElementById("top");
    if (!hero) return;
    const io = new IntersectionObserver(([e]) => setVisible(!e.isIntersecting), { threshold: 0 });
    io.observe(hero);
    return () => io.disconnect();
  }, []);

  React.useEffect(() => {
    if (!expanded) return;
    const close = () => setExpanded(false);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [expanded]);

  return (
    <button
      type="button"
      aria-label="Expand logo"
      aria-pressed={expanded}
      onClick={(e) => {
        e.stopPropagation();
        setExpanded((v) => !v);
      }}
      className={`sticky-logo ${visible || expanded ? "is-on" : ""} ${expanded ? "is-big" : ""}`}
    >
      <Image src="/logo.png" alt="" width={512} height={512} sizes="320px" />
    </button>
  );
}
