"use client";

import { Drift } from "@/components/ui/Drift";
import { Section } from "@/components/ui/Section";
import { DAY_NAMES, formatHour, getEasternParts } from "@/lib/hours";
import { PHOTOS } from "@/lib/photos";
import { ADDRESS, HOURS, MAPS_URL, PHONE, TEL } from "@/lib/shop";
import { useNow } from "@/lib/use-now";
import "./sections.css";

const MONDAY_FIRST = [1, 2, 3, 4, 5, 6, 0];
const short = (h: number) => formatHour(h).replace(" ", "").toLowerCase();

export function Visit() {
  // null without JavaScript: every day still shows, none is marked.
  const now = useNow();
  const today = now ? getEasternParts(now).weekday : null;
  const [street, ...town] = ADDRESS.split(", ");

  return (
    <Section id="visit" tone="paper" className="visit" aria-labelledby="visit-h">
      <div className="visit-top">
        <h2 id="visit-h" className="display">
          <span className="visit-street">{street}</span>
          <span className="visit-town">{town.join(", ")}</span>
        </h2>
        <div className="visit-way t-lead">
          <p>On Main Street, a short walk from the clock tower.</p>
          <p>
            <a className="sec-link" href={MAPS_URL} target="_blank" rel="noopener noreferrer">
              Find us on Google
            </a>
          </p>
          <p className="display t-big">Cash only</p>
        </div>
      </div>

      {PHOTOS.shop && (
        <Drift src={PHOTOS.shop} alt="Inside the shop" sizes="100vw" className="visit-photo" />
      )}

      <ol className="week" aria-label="Opening hours, Eastern time">
        {MONDAY_FIRST.map((d) => {
          const day = HOURS[d];
          return (
            <li
              key={d}
              className={`week-day${day ? "" : " is-closed"}${today === d ? " is-today" : ""}`}
              aria-current={today === d ? "date" : undefined}
            >
              <span className="week-name display">
                <span aria-hidden="true">{DAY_NAMES[d].slice(0, 3)}</span>
                <span className="sr-only">{DAY_NAMES[d]}</span>
              </span>
              {day ? (
                <span className="week-hours display">
                  <span>{short(day.open)}</span>
                  <span className="sr-only"> to </span>
                  <span>{short(day.close)}</span>
                </span>
              ) : (
                <span className="week-hours week-shut display">Closed</span>
              )}
              {today === d && <span className="week-today">Today</span>}
            </li>
          );
        })}
      </ol>

      <div className="visit-call">
        <p className="display t-big">Walk in or call</p>
        {/* SVG text so the number fills the width exactly at any screen size. */}
        <a href={TEL} className="visit-phone" aria-label={`Call ${PHONE}`}>
          <svg viewBox="0 -14 1000 204" aria-hidden="true" focusable="false">
            <text x="0" y="150" textLength="1000" lengthAdjust="spacingAndGlyphs">
              {PHONE}
            </text>
          </svg>
        </a>
      </div>
    </Section>
  );
}
