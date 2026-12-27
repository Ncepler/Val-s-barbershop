"use client";

import Link from "next/link";
import * as React from "react";
import { cleanPhone, formatDate, formatPhone, formatTime, type OpenDay } from "@/lib/booking/schedule";
import { NAME, PHONE, TEL } from "@/lib/shop";
import "./book.css";

type Step = "day" | "time" | "barber" | "details" | "confirm" | "done";
const ORDER: Step[] = ["day", "time", "barber", "details", "confirm"];

const pause = () => new Promise((r) => setTimeout(r, 900));

async function fetchDays(): Promise<OpenDay[]> {
  const res = await fetch("/api/availability", { cache: "no-store" });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? "We couldn't load the times.");
  return body.days;
}

export function BookingFlow() {
  const [step, setStep] = React.useState<Step>("day");
  const [busy, setBusy] = React.useState<string | null>("Opening the book");
  const [days, setDays] = React.useState<OpenDay[] | null>(null);
  const [error, setError] = React.useState("");
  const [date, setDate] = React.useState("");
  const [time, setTime] = React.useState<number | null>(null);
  const [barber, setBarber] = React.useState("");
  const [name, setName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const heading = React.useRef<HTMLHeadingElement>(null);

  const load = React.useCallback(
    () =>
      Promise.all([fetchDays(), pause()])
        .then(([fresh]) => {
          setDays(fresh);
          setError("");
        })
        .catch((e: Error) => setError(e.message))
        .finally(() => setBusy(null)),
    [],
  );

  React.useEffect(() => {
    void load();
  }, [load]);

  // Each new step starts at its heading, for scroll position and screen readers.
  React.useEffect(() => {
    if (busy) return;
    window.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, [step, busy]);

  const day = days?.find((d) => d.date === date);
  const slot = day?.slots.find((s) => s.time === time);
  const who = barber === "any" ? "First available barber" : barber;

  /** Moves on after a short load, checking the times again on the way. */
  async function go(next: Step, message: string, picked: { date?: string; time?: number | null; barber?: string } = {}) {
    setError("");
    setBusy(message);
    const d = picked.date ?? date;
    const t = picked.time === undefined ? time : picked.time;
    const b = picked.barber ?? barber;
    try {
      const [fresh] = await Promise.all([fetchDays(), pause()]);
      setDays(fresh);
      const freshDay = fresh.find((x) => x.date === d);
      const freshSlot = freshDay?.slots.find((s) => s.time === t);
      if (next === "time" && !freshDay?.slots.length) {
        setError("That day just filled up. Please pick another.");
        setStep("day");
      } else if (ORDER.indexOf(next) > 1 && (!freshSlot || (b && b !== "any" && next !== "barber" && !freshSlot.barbers.includes(b)))) {
        setError("Sorry, that time was just taken. Please pick another.");
        setStep("time");
      } else {
        setStep(next);
      }
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(null);
  }

  async function confirm() {
    setError("");
    setBusy("Saving your chair");
    try {
      const [res] = await Promise.all([
        fetch("/api/book", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ date, time, barber, name, phone }),
        }),
        pause(),
      ]);
      const body = await res.json().catch(() => ({}));
      if (res.ok) {
        setBarber(body.booking.barber);
        setStep("done");
      } else {
        setError(body.error ?? "Something went wrong. Please try again.");
        if (res.status === 409) {
          setDays(await fetchDays());
          setStep("time");
        }
      }
    } catch {
      setError("No connection. Please try again, or call the shop.");
    }
    setBusy(null);
  }

  function submitDetails(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError("Please enter your name.");
    if (!cleanPhone(phone)) return setError("Please enter a 10-digit phone number.");
    go("confirm", "Almost there");
  }

  const back = (to: Step) => (
    <button
      type="button"
      className="bk-back"
      onClick={() => {
        setError("");
        setStep(to);
      }}
    >
      ← Back
    </button>
  );

  const title = (text: string) => (
    <h1 ref={heading} tabIndex={-1} className="display bk-title">
      {text}
    </h1>
  );

  return (
    <div className="bk">
      <header className="bk-head">
        <Link href="/" className="display bk-mark">
          {NAME}
        </Link>
        <a href={TEL} className="bk-phone">
          {PHONE}
        </a>
      </header>

      <main className="bk-main">
        {step !== "done" && (
          <ol className="bk-progress" aria-hidden="true">
            {ORDER.map((s, i) => (
              <li key={s} data-on={i <= ORDER.indexOf(step) || undefined} />
            ))}
          </ol>
        )}

        {error && !busy && (
          <p className="bk-error" role="alert">
            {error}
          </p>
        )}

        {busy ? (
          <div className="bk-loading" role="status">
            <span className="bk-pole d-barberpole" aria-hidden="true" />
            <p className="display">{busy}…</p>
          </div>
        ) : !days ? (
          <div>
            <p className="t-lead">
              Call <a href={TEL}>{PHONE}</a> to hold a chair.
            </p>
            <button type="button" className="btn" onClick={() => { setBusy("Opening the book"); load(); }}>
              Try again
            </button>
          </div>
        ) : step === "day" ? (
          <section>
            {title("Pick a day")}
            <ul className="bk-grid bk-days">
              {days.map((d, i) => (
                <li key={d.date}>
                  <button
                    type="button"
                    className="bk-choice"
                    disabled={!d.slots.length}
                    onClick={() => {
                      setDate(d.date);
                      setTime(null);
                      setBarber("");
                      go("time", "Checking the times", { date: d.date, time: null, barber: "" });
                    }}
                  >
                    <span className="display bk-choice-main">{i === 0 ? "Today" : formatDate(d.date, "short")}</span>
                    <span className="bk-choice-sub">{d.slots.length ? `${d.slots.length} times` : "No times"}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : step === "time" ? (
          <section>
            {back("day")}
            {title("Pick a time")}
            <p className="bk-sub t-lead">{formatDate(date)}</p>
            <ul className="bk-grid bk-times">
              {day?.slots.map((s) => (
                <li key={s.time}>
                  <button
                    type="button"
                    className="bk-choice"
                    onClick={() => {
                      setTime(s.time);
                      setBarber("");
                      go("barber", "Seeing who's free", { time: s.time, barber: "" });
                    }}
                  >
                    <span className="display bk-choice-main">{formatTime(s.time)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : step === "barber" && slot ? (
          <section>
            {back("time")}
            {title("Pick your barber")}
            <p className="bk-sub t-lead">
              Free {formatDate(date)} at {formatTime(slot.time)}
            </p>
            <ul className="bk-list">
              {[...slot.barbers, ...(slot.barbers.length > 1 ? ["any"] : [])].map((b) => (
                <li key={b}>
                  <button
                    type="button"
                    className="bk-choice"
                    onClick={() => {
                      setBarber(b);
                      go("details", "Holding that spot", { barber: b });
                    }}
                  >
                    <span className="display bk-choice-main">{b === "any" ? "No preference" : b}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : step === "details" ? (
          <section>
            {back("barber")}
            {title("Your details")}
            <form className="bk-form" onSubmit={submitDetails} noValidate>
              <label>
                Name
                <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={60} required />
              </label>
              <label>
                Phone number
                <input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" inputMode="tel" autoComplete="tel" required />
              </label>
              <button type="submit" className="btn">
                Continue
              </button>
            </form>
          </section>
        ) : step === "confirm" || step === "done" ? (
          <section>
            {step === "confirm" && back("details")}
            {title(step === "done" ? "You're booked" : "Confirm your booking?")}
            {step === "done" && <p className="bk-sub t-lead">See you then, {name.trim().split(" ")[0]}.</p>}
            <dl className="bk-summary">
              <div><dt>Day</dt><dd>{formatDate(date)}</dd></div>
              <div><dt>Time</dt><dd>{formatTime(time!)}</dd></div>
              <div><dt>Barber</dt><dd>{who}</dd></div>
              <div><dt>Name</dt><dd>{name.trim()}</dd></div>
              <div><dt>Phone</dt><dd>{formatPhone(cleanPhone(phone) ?? "")}</dd></div>
            </dl>
            <p className="bk-cash">Nothing to pay now. Cash only, at the shop.</p>
            {step === "confirm" ? (
              <button type="button" className="btn bk-confirm" onClick={confirm}>
                Confirm booking
              </button>
            ) : (
              <>
                <p>
                  Need to change or cancel? Call <a href={TEL}>{PHONE}</a>.
                </p>
                <Link href="/" className="btn">
                  Back to the shop
                </Link>
              </>
            )}
          </section>
        ) : null}
      </main>
    </div>
  );
}
