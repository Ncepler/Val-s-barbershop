"use client";

import * as React from "react";
import { OpenStatus } from "./ui/OpenStatus";
import { PHONE, TEL } from "@/lib/shop";

// Espresso while the hero is behind it, bone once you are past the hero.
export function Header() {
  const [past, setPast] = React.useState(false);

  React.useEffect(() => {
    const hero = document.getElementById("top");
    if (!hero) return;
    const io = new IntersectionObserver(([e]) => setPast(!e.isIntersecting), { rootMargin: "-70px 0px 0px 0px" });
    io.observe(hero);
    return () => io.disconnect();
  }, []);

  return (
    <header className={`site-header ${past ? "is-past" : ""}`}>
      <a href="#top" className="site-mark display">
        Val&apos;s <span>Elegant Barbershop</span>
      </a>
      <nav aria-label="Page" className="site-nav">
        <a href="#prices">Prices</a>
        <a href="#walk-in">The chairs</a>
        <a href="#visit">Visit</a>
      </nav>
      <OpenStatus className="site-status" />
      <a href="/book" className="btn site-book">
        Book
      </a>
      <a href={TEL} className="btn site-call" aria-label={`Call the shop, ${PHONE}`}>
        <span className="site-call-long">{PHONE}</span>
        <span className="site-call-short">Call</span>
      </a>
    </header>
  );
}
