"use client";

import Image from "next/image";
import * as React from "react";
import { curtainLift } from "./kopp/kopp-preloaders.js";
import { OpenStatus } from "./ui/OpenStatus";
import { PHONE, TEL } from "@/lib/shop";

// Runs before first paint, so the hero never flashes ahead of the curtain.
// Once per visit, never with reduced motion, and nothing at all without JS.
const CURTAIN_BOOT = `try{if(!matchMedia("(prefers-reduced-motion: reduce)").matches&&!sessionStorage.getItem("vals-curtain")){sessionStorage.setItem("vals-curtain","1");var d=document.documentElement;d.dataset.curtain="run";d.classList.add("curtain-cover");setTimeout(function(){d.classList.remove("curtain-cover")},4000)}}catch(e){}`;

export function Hero() {
  const root = React.useRef<HTMLElement>(null);
  const word = React.useRef<HTMLDivElement>(null);
  const chair = React.useRef<HTMLDivElement>(null);

  // Opening: Kopp curtain lift. The name travels with the curtain, slower,
  // and stops exactly where the hero's own letters are.
  React.useEffect(() => {
    const el = root.current;
    const html = document.documentElement;
    if (!el || html.dataset.curtain !== "run") return;
    let cancelled = false;
    const name = document.createElement("span");
    name.textContent = "VAL'S";
    const fx = curtainLift(el, {
      logo: name,
      color: "var(--oxblood)",
      hold: 0,
      onDone: () => {
        if (cancelled) return;
        delete html.dataset.curtain;
        // The real letters are underneath, in the same place.
        el.querySelector(".kp-cl-logo")?.remove();
      },
    });
    const rise = chair.current?.animate([{ transform: "translateY(105%)" }, { transform: "none" }], {
      delay: 350,
      duration: 1100,
      easing: "cubic-bezier(0.76, 0, 0.24, 1)",
      fill: "backwards",
    });
    html.classList.remove("curtain-cover");
    return () => {
      cancelled = true;
      rise?.cancel();
      fx.remove();
    };
  }, []);

  // The letters scroll slower than the chair, so they sit further back.
  React.useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const draw = () => {
      raf = 0;
      const y = Math.max(0, Math.min(scrollY, innerHeight));
      if (word.current) word.current.style.transform = `translate3d(0, ${y * 0.38}px, 0)`;
    };
    const queue = () => {
      raf ||= requestAnimationFrame(draw);
    };
    draw();
    addEventListener("scroll", queue, { passive: true });
    return () => {
      removeEventListener("scroll", queue);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: CURTAIN_BOOT }} />
      <section id="top" ref={root} className="hero">
        <div data-kp-hero="">
          <div data-kp-media="">
            <div ref={word} className="hero-word display" aria-hidden="true">
              VAL&apos;S
            </div>
          </div>
          <div data-kp-copy="">
            <div className="hero-info">
              <h1 className="hero-line display">
                <span className="kp-mask">
                  <span className="kp-mask-in" data-kp-line="">
                    <span className="sr-only">Val&apos;s Elegant Barbershop. </span>
                    Val, Vlad and Rafael.
                  </span>
                </span>
                <span className="kp-mask">
                  <span className="kp-mask-in" data-kp-line="">
                    8 Main Street, Roslyn.
                  </span>
                </span>
              </h1>
              <div className="hero-act" data-kp-fade="">
                <div className="hero-buttons">
                  <a href="/book" className="btn hero-book">
                    Book a chair
                  </a>
                  <a href={TEL} className="btn hero-call">
                    Call {PHONE}
                  </a>
                </div>
                <OpenStatus className="hero-status" />
              </div>
            </div>
          </div>
        </div>
        <div className="hero-chair">
          <div ref={chair}>
            <Image
              src="/chair-cutout.webp"
              alt="A black leather and chrome barber chair"
              width={508}
              height={832}
              preload
              quality={90}
              sizes="(max-width: 767px) 260px, 460px"
            />
          </div>
        </div>
      </section>
    </>
  );
}
