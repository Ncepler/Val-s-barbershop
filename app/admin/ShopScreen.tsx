"use client";

// The iPad at the shop: one column per barber, one row per 20 minutes.

import * as React from "react";
import { HoldButton } from "@/components/HoldButton";
import { PhoneInput } from "@/components/PhoneInput";
import {
  addDays,
  BARBER_NAMES,
  DAYS_AHEAD,
  emptyData,
  formatDate,
  formatPhone,
  formatTime,
  isUnassigned,
  slotsFor,
  todayAtShop,
  weekdayOf,
  type Booking,
  type ShopData,
} from "@/lib/booking/schedule";
import { ding, onSoundChange, soundReady, unlockSound } from "./ding";
import { Bell, WaitingPopup } from "./Waiting";

const EVERY = 5000;

type Sheet =
  | { kind: "slot"; barber: string; time: number }
  | { kind: "booking"; booking: Booking }
  | { kind: "add" }
  | { kind: "break" }
  | null;

export function ShopScreen() {
  const [data, setData] = React.useState<ShopData>(emptyData);
  const [loaded, setLoaded] = React.useState(false);
  const [problem, setProblem] = React.useState("");
  const [updated, setUpdated] = React.useState<Date | null>(null);
  const [now, setNow] = React.useState(() => todayAtShop());
  const [picked, setPicked] = React.useState<string | null>(null); // null follows today
  const [sheet, setSheet] = React.useState<Sheet>(null);
  const [fresh, setFresh] = React.useState<Booking[]>([]); // unseen online bookings
  const known = React.useRef<Set<string> | null>(null);
  const version = React.useRef(0); // bumps on every save, to drop older answers
  const [tray, setTray] = React.useState(false); // the "no preference" pop-up
  const popped = React.useRef(new Set<string>()); // ones it has already opened for
  const bell = React.useRef<HTMLButtonElement>(null);

  const date = picked ?? now.date;

  const accept = React.useCallback((next: ShopData) => {
    setData(next);
    setLoaded(true);
    setProblem("");
    setUpdated(new Date());
    const seen = known.current;
    if (seen) {
      const arrived = next.bookings.filter((b) => !seen.has(b.id) && b.source === "online");
      if (arrived.length) {
        // "No preference" ones get the pop-up in place of the yellow bar.
        setFresh((f) => [...f, ...arrived.filter((b) => !isUnassigned(b))]);
        ding();
      }
    }
    const today = todayAtShop().date;
    const unclaimed = next.bookings.filter((b) => isUnassigned(b) && b.date >= today);
    if (unclaimed.some((b) => !popped.current.has(b.id))) setTray(true);
    if (!unclaimed.length) setTray(false);
    for (const b of unclaimed) popped.current.add(b.id);
    known.current = new Set([...(seen ?? []), ...next.bookings.map((b) => b.id)]);
    // Drop cancelled ones, and keep the rest up to date.
    const latest = new Map(next.bookings.map((b) => [b.id, b]));
    setFresh((f) => (f.length ? f.flatMap((b) => latest.get(b.id) ?? []) : f));
  }, []);

  // Ask for the latest every five seconds, one request at a time.
  React.useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const tick = async () => {
      clearTimeout(timer);
      const asked = version.current;
      try {
        const res = await fetch("/api/admin/data", { cache: "no-store", signal: AbortSignal.timeout(15_000) });
        if (res.status === 401) return window.location.reload();
        const body = await res.json();
        if (!res.ok) throw new Error(body.error);
        if (!stopped && asked === version.current) accept(body);
      } catch (e) {
        if (!stopped) setProblem(e instanceof Error && e.message ? e.message : "No connection.");
      }
      setNow(todayAtShop());
      if (!stopped) timer = setTimeout(tick, EVERY);
    };
    tick();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [accept]);

  // Any touch switches the bell on, and back on after the iPad has slept.
  const sound = React.useSyncExternalStore(onSoundChange, soundReady, () => false);
  React.useEffect(() => {
    const wake = () => void unlockSound();
    window.addEventListener("pointerup", wake);
    window.addEventListener("keydown", wake);
    return () => {
      window.removeEventListener("pointerup", wake);
      window.removeEventListener("keydown", wake);
    };
  }, []);

  // Keep the plugged-in iPad from going to sleep, where the browser allows it.
  React.useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    const hold = async () => {
      if (document.visibilityState !== "visible") return;
      lock = (await navigator.wakeLock?.request("screen").catch(() => null)) ?? null;
    };
    hold();
    document.addEventListener("visibilitychange", hold);
    return () => {
      document.removeEventListener("visibilitychange", hold);
      lock?.release().catch(() => {});
    };
  }, []);

  /** Saves a change. Returns an error message, or "" when it worked. */
  async function act(body: Record<string, unknown>): Promise<string> {
    version.current++;
    try {
      const res = await fetch("/api/admin/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const answer = await res.json().catch(() => ({}));
      if (!res.ok) return answer.error ?? "Couldn't save.";
      version.current++;
      accept(answer);
      return "";
    } catch {
      return "No connection. Nothing was saved.";
    }
  }

  async function signOut() {
    await fetch("/api/admin/login", { method: "DELETE" });
    window.location.reload();
  }

  const show = (d: string) => setPicked(d === now.date ? null : d);
  const slots = slotsFor(date);
  const onDay = data.bookings.filter((b) => b.date === date);
  const at = new Map(onDay.map((b) => [`${b.barber}|${b.time}`, b]));
  const freshIds = new Set(fresh.map((b) => b.id));
  const waiting = data.bookings
    .filter((b) => isUnassigned(b) && b.date >= now.date)
    .sort((a, b) => a.date.localeCompare(b.date) || a.time - b.time || a.createdAt - b.createdAt);
  const nextSlot = date === now.date ? slots.find((t) => t + 20 > now.minutes) : undefined;

  // Start each day at the current time.
  const board = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const box = board.current;
    if (!box || !loaded) return;
    const row = box.querySelector<HTMLElement>("[data-now]");
    const head = box.querySelector<HTMLElement>(".ad-col-head");
    box.scrollTop = row ? row.offsetTop - (head?.offsetHeight ?? 0) - 8 : 0;
  }, [date, loaded]);

  return (
    <div className="ad">
      <aside className="ad-side">
        <p className="ad-brand display">Val&apos;s book</p>
        <Calendar value={date} today={now.date} bookings={data.bookings} onPick={show} />
        <div className="ad-actions">
          <button type="button" className="ad-btn" onClick={() => setPicked(null)}>Today</button>
          <button type="button" className="ad-btn ad-btn-main" onClick={() => setSheet({ kind: "add" })} disabled={!slots.length}>
            Add booking
          </button>
          <button type="button" className="ad-btn" onClick={() => setSheet({ kind: "break" })} disabled={!slots.length}>
            Break / time off
          </button>
          <button
            type="button"
            className={`ad-btn ${sound ? "" : "ad-btn-sound"}`}
            onClick={() => unlockSound().then(ding)}
          >
            {sound ? "Test sound" : "Turn sound on"}
          </button>
          <button type="button" className="ad-btn ad-btn-quiet" onClick={signOut}>Sign out</button>
        </div>
        <p className={`ad-status ${problem ? "is-bad" : ""}`} role="status">
          {problem
            ? `Not updating. ${problem}`
            : updated
              ? `Live. Updated ${updated.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", second: "2-digit" })}`
              : "Loading…"}
        </p>
      </aside>

      <main className="ad-main">
        <header className="ad-top">
          <button type="button" className="ad-btn" onClick={() => show(addDays(date, -1))} aria-label="Previous day">←</button>
          <h1 className="display">
            {date === now.date ? "Today, " : ""}
            {formatDate(date)}
          </h1>
          <button type="button" className="ad-btn" onClick={() => show(addDays(date, 1))} aria-label="Next day">→</button>
        </header>

        {fresh.length > 0 && (
          <div className="ad-new" role="alert">
            {fresh.slice(-3).map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => {
                  show(b.date);
                  setSheet({ kind: "booking", booking: b });
                  setFresh((f) => f.filter((x) => x.id !== b.id));
                }}
              >
                <strong>New booking:</strong> {b.name}, {formatDate(b.date, "short")} at {formatTime(b.time)}{" "}
                {isUnassigned(b) ? "(no preference)" : `with ${b.barber}`}
              </button>
            ))}
            <button type="button" className="ad-new-ok" onClick={() => setFresh([])}>OK</button>
          </div>
        )}

        {!slots.length ? (
          <p className="ad-closed display">Closed</p>
        ) : (
          <div className="ad-board" ref={board}>
            {BARBER_NAMES.map((barber) => {
              const count = onDay.filter((b) => b.barber === barber).length;
              return (
                <section key={barber} className="ad-col" aria-label={barber}>
                  <header className="ad-col-head">
                    <h2 className="display">{barber}</h2>
                    <span>{count} booked</span>
                  </header>
                  <ol>
                    {slots.map((time) => {
                      const booking = at.get(`${barber}|${time}`);
                      const blocked = data.blocks[date]?.[barber]?.includes(time);
                      const past = date < now.date || (date === now.date && time + 20 <= now.minutes);
                      const state = booking ? "booked" : blocked ? "break" : "open";
                      return (
                        <li key={time} data-now={time === nextSlot || undefined}>
                          <button
                            type="button"
                            className={`ad-slot is-${state} ${past ? "is-past" : ""} ${booking && freshIds.has(booking.id) ? "is-new" : ""}`}
                            onClick={() =>
                              setSheet(booking ? { kind: "booking", booking } : { kind: "slot", barber, time })
                            }
                          >
                            <span className="ad-time">{formatTime(time)}</span>
                            <span className="ad-who">{booking ? booking.name : blocked ? "Break" : "Open"}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </section>
              );
            })}
          </div>
        )}
      </main>

      <Bell ref={bell} count={waiting.length} onOpen={() => setTray(true)} />
      {/* Waits its turn if the barber is in the middle of something else. */}
      {tray && !sheet && (
        <WaitingPopup
          waiting={waiting}
          today={now.date}
          taken={(b, barber) => data.bookings.some((x) => x.date === b.date && x.time === b.time && x.barber === barber)}
          bell={bell}
          assign={(id, barber) => act({ type: "assign", id, barber })}
          details={(b) => {
            setTray(false);
            show(b.date);
            setSheet({ kind: "booking", booking: b });
          }}
          close={() => setTray(false)}
        />
      )}

      {sheet && <SheetView sheet={sheet} date={date} data={data} act={act} close={() => setSheet(null)} />}
    </div>
  );
}

// ── Month calendar ─────────────────────────────────────────────────────────
function Calendar({ value, today, bookings, onPick }: { value: string; today: string; bookings: Booking[]; onPick: (d: string) => void }) {
  const [month, setMonth] = React.useState(value.slice(0, 7));
  const [last, setLast] = React.useState(value);
  if (last !== value) {
    setLast(value);
    setMonth(value.slice(0, 7));
  }
  const first = `${month}-01`;
  const days: string[] = [];
  for (let d = first; d.startsWith(month); d = addDays(d, 1)) days.push(d);
  const counts = new Map<string, number>();
  for (const b of bookings) counts.set(b.date, (counts.get(b.date) ?? 0) + 1);
  const label = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${first}T12:00:00Z`));

  return (
    <div className="ad-cal">
      <div className="ad-cal-head">
        <button type="button" onClick={() => setMonth(addDays(first, -1).slice(0, 7))} aria-label="Previous month">‹</button>
        <span>{label}</span>
        <button type="button" onClick={() => setMonth(addDays(first, 31).slice(0, 7))} aria-label="Next month">›</button>
      </div>
      <div className="ad-cal-grid">
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <span key={i} className="ad-cal-dow" aria-hidden="true">{d}</span>
        ))}
        {days.map((d, i) => (
          <button
            key={d}
            type="button"
            style={i === 0 ? { gridColumnStart: weekdayOf(d) + 1 } : undefined}
            className={`${d === value ? "is-on" : ""} ${d === today ? "is-today" : ""} ${slotsFor(d).length ? "" : "is-shut"}`}
            aria-label={`${formatDate(d)}, ${counts.get(d) ?? 0} booked`}
            aria-pressed={d === value}
            onClick={() => onPick(d)}
          >
            {Number(d.slice(8))}
            <small>{counts.get(d) ?? ""}</small>
          </button>
        ))}
      </div>
    </div>
  );
}

// ── Pop-up sheets ──────────────────────────────────────────────────────────
function SheetView({
  sheet,
  date,
  data,
  act,
  close,
}: {
  sheet: NonNullable<Sheet>;
  date: string;
  data: ShopData;
  act: (body: Record<string, unknown>) => Promise<string>;
  close: () => void;
}) {
  const slots = slotsFor(date);
  const [barber, setBarber] = React.useState(sheet.kind === "slot" ? sheet.barber : BARBER_NAMES[0]);
  // Start at the next time still to come, which is what a walk-in wants.
  const [next] = React.useState(() => {
    const at = todayAtShop();
    return (date === at.date ? slots.find((t) => t + 20 > at.minutes) : undefined) ?? slots[0] ?? 0;
  });
  const [time, setTime] = React.useState(sheet.kind === "slot" ? sheet.time : next);
  const [until, setUntil] = React.useState(next + 40);
  const [first, setFirst] = React.useState("");
  const [last, setLast] = React.useState("");
  const name = `${first.trim()} ${last.trim()}`.trim();
  const [phone, setPhone] = React.useState("");
  const [repeat, setRepeat] = React.useState(false);
  const [sure, setSure] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const dialog = React.useRef<HTMLDialogElement>(null);

  React.useEffect(() => {
    const d = dialog.current;
    if (d && !d.open) d.showModal();
  }, []);

  async function run(body: Record<string, unknown>) {
    setBusy(true);
    setError("");
    const message = await act(body);
    setBusy(false);
    if (message) setError(message);
    else close();
  }

  const free = slots.filter((t) => !data.bookings.some((b) => b.date === date && b.barber === barber && b.time === t));
  // If the chosen time is taken for this barber, offer their next free one.
  const addTime = sheet.kind === "slot" || free.includes(time) ? time : (free.find((t) => t >= time) ?? free[0]);

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    run({ type: "add", date, time: addTime, barber, name, phone });
  };

  function breakDates() {
    if (!repeat) return [date];
    return Array.from({ length: DAYS_AHEAD + 1 }, (_, n) => addDays(date, n));
  }

  const barberPick = (
    <label>
      Barber
      <select value={barber} onChange={(e) => setBarber(e.target.value)}>
        {BARBER_NAMES.map((b) => (
          <option key={b}>{b}</option>
        ))}
      </select>
    </label>
  );
  const timeOptions = (list: number[]) =>
    list.map((t) => (
      <option key={t} value={t}>
        {formatTime(t)}
      </option>
    ));
  const who = (
    <>
      <div className="ad-row">
        <label>
          First name
          <input value={first} onChange={(e) => setFirst(e.target.value)} autoComplete="off" autoCapitalize="words" maxLength={29} />
        </label>
        <label>
          Last name
          <input value={last} onChange={(e) => setLast(e.target.value)} autoComplete="off" autoCapitalize="words" maxLength={29} />
        </label>
      </div>
      <label>
        Phone (optional)
        <PhoneInput value={phone} onChange={setPhone} autoComplete="off" />
      </label>
    </>
  );

  let body: React.ReactNode;
  if (sheet.kind === "booking") {
    const b = data.bookings.find((x) => x.id === sheet.booking.id) ?? sheet.booking;
    body = (
      <>
        <h2 className="display">{b.name}</h2>
        <p className="ad-big">
          {formatDate(b.date)} at {formatTime(b.time)} {isUnassigned(b) ? "(no preference)" : `with ${b.barber}`}
        </p>
        <p className="ad-big">{b.phone ? <a href={`tel:+1${b.phone}`}>{formatPhone(b.phone)}</a> : "No phone number"}</p>
        <p>{b.source === "online" ? "Booked on the website" : "Added at the shop"}</p>
        <p>{isUnassigned(b) ? "Who's taking it?" : "Move to another barber:"}</p>
        <div className="ad-pick">
          {BARBER_NAMES.filter((name) => name !== b.barber).map((name) => (
            <button
              key={name}
              type="button"
              className="ad-btn"
              disabled={busy || data.bookings.some((x) => x.date === b.date && x.time === b.time && x.barber === name)}
              onClick={() => run({ type: "assign", id: b.id, barber: name })}
            >
              {name}
            </button>
          ))}
        </div>
        {sure ? (
          <HoldButton label="Hold to cancel booking" disabled={busy} onHeld={() => run({ type: "cancel", id: b.id })} />
        ) : (
          <button type="button" className="ad-btn ad-btn-danger" onClick={() => setSure(true)}>
            Cancel booking
          </button>
        )}
      </>
    );
  } else if (sheet.kind === "slot") {
    const blocked = data.blocks[date]?.[barber]?.includes(time);
    body = (
      <>
        <h2 className="display">
          {barber}, {formatTime(time)}
        </h2>
        <button
          type="button"
          className="ad-btn ad-btn-main"
          disabled={busy}
          onClick={() => run({ type: "block", barber, dates: [date], times: [time], blocked: !blocked })}
        >
          {blocked ? "Open this time again" : "Mark as break"}
        </button>
        <form onSubmit={add}>
          <p>Or book someone in:</p>
          {who}
          <button type="submit" className="ad-btn" disabled={busy || !first.trim()}>Book this time</button>
        </form>
      </>
    );
  } else if (sheet.kind === "add") {
    body = (
      <>
        <h2 className="display">Add booking</h2>
        <p>{formatDate(date)}</p>
        <form onSubmit={add}>
          {barberPick}
          <label>
            Time
            <select value={addTime ?? ""} onChange={(e) => setTime(Number(e.target.value))}>{timeOptions(free)}</select>
          </label>
          {who}
          <button type="submit" className="ad-btn ad-btn-main" disabled={busy || !first.trim() || addTime === undefined}>Book</button>
        </form>
      </>
    );
  } else {
    const ends = slots.map((t) => t + 20).filter((t) => t > time);
    const end = ends.includes(until) ? until : ends[0];
    const times = slots.filter((t) => t >= time && t < end);
    const clashes = data.bookings.filter((b) => b.date === date && b.barber === barber && times.includes(b.time));
    const send = (blocked: boolean, list = times) =>
      run({ type: "block", barber, dates: breakDates(), times: list, blocked });
    // Every day has different hours, so "all day" covers the longest one.
    const allDay = Array.from({ length: 72 }, (_, i) => i * 20);
    body = (
      <>
        <h2 className="display">Break / time off</h2>
        <p>{formatDate(date)}</p>
        {barberPick}
        <div className="ad-row">
          <label>
            From
            <select value={time} onChange={(e) => setTime(Number(e.target.value))}>{timeOptions(slots)}</select>
          </label>
          <label>
            Until
            <select value={end} onChange={(e) => setUntil(Number(e.target.value))}>{timeOptions(ends)}</select>
          </label>
        </div>
        <label className="ad-check">
          <input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} />
          Every day for the next {DAYS_AHEAD} days
        </label>
        {clashes.length > 0 && (
          <p className="ad-warn">
            Already booked then: {clashes.map((b) => `${b.name} at ${formatTime(b.time)}`).join(", ")}. A break does not cancel
            them.
          </p>
        )}
        <button type="button" className="ad-btn ad-btn-main" disabled={busy} onClick={() => send(true)}>Save break</button>
        <button type="button" className="ad-btn" disabled={busy} onClick={() => send(false)}>Remove break</button>
        <div className="ad-row">
          <button type="button" className="ad-btn" disabled={busy} onClick={() => send(true, repeat ? allDay : slots)}>
            Off all day
          </button>
          <button type="button" className="ad-btn" disabled={busy} onClick={() => send(false, repeat ? allDay : slots)}>
            Back all day
          </button>
        </div>
      </>
    );
  }

  return (
    <dialog ref={dialog} className="ad-sheet" onClose={close}>
      {body}
      {error && (
        <p className="ad-warn" role="alert">
          {error}
        </p>
      )}
      <button type="button" className="ad-btn ad-btn-quiet" onClick={close}>Close</button>
    </dialog>
  );
}
