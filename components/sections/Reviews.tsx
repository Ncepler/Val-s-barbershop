"use client";

import { useState } from "react";
import { ClientOnly } from "@/components/ui/ClientOnly";
import { Section } from "@/components/ui/Section";
import { REVIEWS } from "@/lib/reviews";
import { MAPS_URL } from "@/lib/shop";
import "./reviews.css";

function Stars() {
  return (
    <span className="review-stars" role="img" aria-label="5 out of 5 stars">
      {[0, 1, 2, 3, 4].map((i) => (
        <svg key={i} viewBox="0 0 20 20" aria-hidden="true">
          <path d="M10 1l2.6 5.6 6.1.7-4.5 4.2 1.2 6L10 14.5 4.6 17.5l1.2-6L1.3 7.3l6.1-.7z" />
        </svg>
      ))}
    </span>
  );
}

// The second copy only exists to make the loop seamless.
function Cards({ copy = false }: { copy?: boolean }) {
  return (
    <ul className="review-set" aria-hidden={copy || undefined}>
      {REVIEWS.map(({ name, quote }) => (
        <li key={name} className="review">
          <figure>
            <Stars />
            <blockquote>{quote}</blockquote>
            <figcaption className="display">{name}</figcaption>
          </figure>
        </li>
      ))}
    </ul>
  );
}

export function Reviews() {
  const [paused, setPaused] = useState(false);

  return (
    <Section id="reviews" tone="dark" className="reviews" aria-labelledby="reviews-h">
      <div className="reviews-head">
        <h2 id="reviews-h" className="display t-big">From the chair</h2>
        <div className="reviews-tools">
          <a href={MAPS_URL} target="_blank" rel="noopener noreferrer">
            Find us on Google
          </a>
          <button type="button" onClick={() => setPaused((p) => !p)}>
            {paused ? "Play" : "Pause"}
          </button>
        </div>
      </div>
      <div className={`review-window${paused ? " is-paused" : ""}`}>
        {/* Timed per card, so adding reviews does not speed the row up. */}
        <div className="review-track" style={{ animationDuration: `${REVIEWS.length * 9.4}s` }}>
          <Cards />
          <ClientOnly>
            <Cards copy />
          </ClientOnly>
        </div>
      </div>
    </Section>
  );
}
