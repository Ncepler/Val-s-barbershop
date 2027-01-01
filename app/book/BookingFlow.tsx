"use client";

import Link from "next/link";
import * as React from "react";
import { PhoneInput } from "@/components/PhoneInput";
import { cleanName, cleanPhone, formatDate, formatPhone, formatTime, type OpenDay } from "@/lib/booking/schedule";
import { NAME, PHONE, TEL } from "@/lib/shop";
import "./book.css";
import { DayPicker } from "./DayPicker";

type Step = "day" | "time" | "barber" | "details" | "confirm" | "done";
const ORDER: Step[] = ["day", "time", "barber", "details", "confirm"];

type Mine = { id: string; date: string; time: number; barber: string };

const barberName = (b: string) => (b === "any" ? "First available barber" : b);

const calendarLink = (id: string) => (
  <a href={`/api/calendar?id=${id}`} className="btn bk-calendar">
    Add to calendar
  </a>
);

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
  const [first, setFirst] = React.useState("");
  const [last, setLast] = React.useState("");
  const name = `${first.trim()} ${last.trim()}`.trim();
  const [phone, setPhone] = React.useState("");
  const [tried, setTried] = React.useState(false); // pressed Continue with something missing
  const [mine, setMine] = React.useState<Mine[]>([]); // booked from this phone
  const [booked, setBooked] = React.useState(""); // id of the one just made
  const heading = React.useRef<HTMLHeadingElement>(null);
  const ticket = React.useRef(0); // bumps on Back, to drop a step still loading
  const saving = React.useRef(false);
  const current = React.useRef<Step>("day");
  const chosen = React.useRef({ date: "", time: null as number | null, barber: "" });

  React.useEffect(() => {
    current.current = step;
    chosen.current = { date, time, barber };
  });

  // Each step is a page of browser history, so the phone's Back button goes
  // back one step instead of leaving.
  const track = React.useCallback((next: Step) => {
    const depth = (s: unknown) => Math.max(0, ORDER.indexOf(s as Step));
    const move = depth(next) - depth(window.history.state?.bk);
    if (next === "done") window.history.replaceState({ bk: next }, "");
    else if (move > 0) window.history.pushState({ bk: next }, "");
    else if (move < 0) window.history.go(move);
  }, []);
  const moveTo = React.useCallback((next: Step) => {
    track(next);
    current.current = next;
    setStep(next);
  }, [track]);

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

  React.useEffect(() => {
    // Keep what Next.js stores there, or going back would reload the page.
    window.history.replaceState({ ...window.history.state, bk: "day" }, "");
    const onPop = (e: PopStateEvent) => {
      if (saving.current) return;
      let to: Step = e.state?.bk ?? "day";
      const have = chosen.current;
      const finished = current.current === "done";
      // Never land on a step whose choices are gone, or re-open a finished one.
      if (finished || !have.date || (ORDER.indexOf(to) > 1 && have.time === null) || (ORDER.indexOf(to) > 2 && !have.barber)) to = "day";
      if (finished) {
        setDate("");
        setTime(null);
        setBarber("");
      }
      ticket.current++; // whatever was loading is no longer wanted
      setBusy(null);
      if (to === current.current) return;
      current.current = to;
      setStep(to);
      setError("");
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // Looked up again on the first step and whenever the phone comes back to the
  // page, so a booking the shop moved or cancelled shows as it is now.
  React.useEffect(() => {
    if (step !== "day") return;
    const look = () => {
      if (document.visibilityState !== "visible") return;
      fetch("/api/mine", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((body) => body && setMine(body.bookings))
        .catch(() => {}); // booking still works without it
    };
    look();
    document.addEventListener("visibilitychange", look);
    return () => document.removeEventListener("visibilitychange", look);
  }, [step]);

  // Each new step starts at its heading, for scroll position and screen readers.
  React.useEffect(() => {
    if (busy) return;
    window.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, [step, busy]);

  const day = days?.find((d) => d.date === date);
  const slot = day?.slots.find((s) => s.time === time);
  const who = barberName(barber);

  /** Moves on after a short load, checking the times again on the way. */
  async function go(next: Step, message: string, picked: { date?: string; time?: number | null; barber?: string } = {}) {
    setError("");
    setBusy(message);
    const d = picked.date ?? date;
    const t = picked.time === undefined ? time : picked.time;
    const b = picked.barber ?? barber;
    const mine = ticket.current;
    track(next); // now, so Back works while this is still loading
    try {
      const [fresh] = await Promise.all([fetchDays(), pause()]);
      if (mine !== ticket.current) return;
      setDays(fresh);
      const freshDay = fresh.find((x) => x.date === d);
      const freshSlot = freshDay?.slots.find((s) => s.time === t);
      if (next === "time" && !freshDay?.slots.length) {
        setError("That day just filled up. Please pick another.");
        moveTo("day");
      } else if (ORDER.indexOf(next) > 1 && (!freshSlot || (b && b !== "any" && next !== "barber" && !freshSlot.barbers.includes(b)))) {
        setError("Sorry, that time was just taken. Please pick another.");
        moveTo("time");
      } else {
        moveTo(next);
      }
    } catch (e) {
      if (mine !== ticket.current) return;
      track(current.current);
      setError((e as Error).message);
    }
    setBusy(null);
  }

  async function confirm() {
    setError("");
    setBusy("Saving your chair");
    saving.current = true;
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
        setBooked(body.booking.id);
        moveTo("done");
      } else {
        setError(body.error ?? "Something went wrong. Please try again.");
        if (res.status === 409) {
          setDays(await fetchDays());
          moveTo("time");
        }
      }
    } catch {
      setError("No connection. Please try again, or call the shop.");
    }
    saving.current = false;
    setBusy(null);
  }

  function submitDetails(e: React.FormEvent) {
    e.preventDefault();
    const missing = !cleanName(first) ? "first" : !cleanName(last) ? "last" : !cleanPhone(phone) ? "phone" : null;
    setTried(missing !== null);
    if (missing) return (e.currentTarget as HTMLFormElement).querySelector<HTMLInputElement>(`[name=${missing}]`)?.focus();
    go("confirm", "Almost there");
  }

  const back = (to: Step) => (
    <button
      type="button"
      className="bk-back"
      onClick={() => {
        setError("");
        moveTo(to);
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
            {mine.length > 0 && (
              <div className="bk-mine">
                <h2 className="display">{mine.length > 1 ? "Your bookings" : "You're booked"}</h2>
                <ul>
                  {mine.map((b) => (
                    <li key={b.id}>
                      <p>
                        <strong>
                          {formatDate(b.date)} at {formatTime(b.time)}
                        </strong>
                        <br />
                        {barberName(b.barber)}
                      </p>
                      {calendarLink(b.id)}
                    </li>
                  ))}
                </ul>
                <p>
                  Need to change or cancel? Call <a href={TEL}>{PHONE}</a>.
                </p>
              </div>
            )}
            {title("Pick a day")}
            <DayPicker
              days={days}
              onPick={(picked) => {
                setDate(picked);
                setTime(null);
                setBarber("");
                go("time", "Checking the times", { date: picked, time: null, barber: "" });
              }}
            />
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
                First name
                <input name="first" value={first} onChange={(e) => setFirst(e.target.value)} autoComplete="given-name" autoCapitalize="words" maxLength={29} aria-invalid={tried && !cleanName(first)} required />
                {tried && !cleanName(first) && <span className="field-bad">Enter your first name.</span>}
              </label>
              <label>
                Last name
                <input name="last" value={last} onChange={(e) => setLast(e.target.value)} autoComplete="family-name" autoCapitalize="words" maxLength={29} aria-invalid={tried && !cleanName(last)} required />
                {tried && !cleanName(last) && <span className="field-bad">Enter your last name.</span>}
              </label>
              <label>
                Phone number
                <PhoneInput value={phone} onChange={setPhone} showBad={tried} required autoComplete="tel" />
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
            {step === "done" && <p className="bk-sub t-lead">See you then, {first.trim()}.</p>}
            <dl className="bk-summary">
              <div><dt>Day</dt><dd>{formatDate(date)}</dd></div>
              <div><dt>Time</dt><dd>{formatTime(time!)}</dd></div>
              <div><dt>Barber</dt><dd>{who}</dd></div>
              <div><dt>Name</dt><dd>{name}</dd></div>
              <div><dt>Phone</dt><dd>{formatPhone(cleanPhone(phone) ?? "")}</dd></div>
            </dl>
            <p className="bk-cash">Nothing to pay now. Cash only, at the shop.</p>
            {step === "confirm" ? (
              <button type="button" className="btn bk-confirm" onClick={confirm}>
                Confirm booking
              </button>
            ) : (
              <>
                {calendarLink(booked)}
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
