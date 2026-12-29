// Shared by the server, the booking page and the shop screen. No secrets here.
import { getEasternParts } from "../hours";
import { BARBERS, HOURS } from "../shop";

export const SLOT_MINUTES = 20;
export const DAYS_AHEAD = 30; // how far out a customer can book

export const BARBER_NAMES: string[] = BARBERS.map((b) => b.name);

export type Booking = {
  id: string;
  date: string; // YYYY-MM-DD, shop time
  time: number; // minutes after midnight
  barber: string; // a barber's name, or "any", "any2"... until one takes it
  name: string;
  phone: string; // 10 digits, or "" for a chair held at the shop without one
  createdAt: number;
  source: "online" | "shop";
};

/** Times a barber is not taking bookings: blocks[date][barber] = [minutes]. */
export type Blocks = Record<string, Record<string, number[]>>;
export type ShopData = { bookings: Booking[]; blocks: Blocks };

export const emptyData = (): ShopData => ({ bookings: [], blocks: {} });

export function todayAtShop(now = new Date()): { date: string; minutes: number } {
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(now);
  const { hour, minute } = getEasternParts(now);
  return { date, minutes: hour * 60 + minute };
}

// Noon UTC, so adding days never trips over daylight saving.
const asDate = (date: string) => new Date(`${date}T12:00:00Z`);

export function addDays(date: string, n: number): string {
  const d = asDate(date);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const weekdayOf = (date: string) => asDate(date).getUTCDay();

export function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = asDate(value);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** Every start time on a date, on the hour, :20 and :40. Empty when closed. */
export function slotsFor(date: string): number[] {
  const day = HOURS[weekdayOf(date)];
  if (!day) return [];
  const out: number[] = [];
  for (let t = day.open * 60; t + SLOT_MINUTES <= day.close * 60; t += SLOT_MINUTES) out.push(t);
  return out;
}

export function formatTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  return `${h % 12 || 12}:${String(minutes % 60).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}

export function formatDate(date: string, style: "long" | "short" = "long"): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: style,
    month: style,
    day: "numeric",
  }).format(asDate(date));
}

/** 516-555-0142, also while only part of it has been typed. */
export function formatPhone(digits: string): string {
  return [digits.slice(0, 3), digits.slice(3, 6), digits.slice(6)].filter(Boolean).join("-");
}

/**
 * A name fit to show on the shop screen, or "" if there's nothing to read.
 * Drops invisible and control characters, which also upset the database.
 */
export function cleanName(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const name = [...raw.replace(/\s+/g, " ").replace(/\p{C}/gu, "").trim()].slice(0, 60).join("").trim();
  return /[\p{L}\p{N}]/u.test(name) ? name : "";
}

/** Ten US digits, or null. */
export function cleanPhone(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  let digits = raw.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("1")) digits = digits.slice(1);
  // No US area code starts with 1.
  return digits.length === 10 && digits[0] !== "1" ? digits : null;
}

/** A "no preference" booking nobody has taken yet. */
export const isUnassigned = (b: { barber: string }) => b.barber.startsWith("any");

/** Numbered, because the database allows one booking per chair and time. */
export function unassignedChair(data: ShopData, date: string, time: number): string {
  const used = new Set(data.bookings.filter((b) => b.date === date && b.time === time).map((b) => b.barber));
  let n = 1;
  while (used.has(n === 1 ? "any" : `any${n}`)) n++;
  return n === 1 ? "any" : `any${n}`;
}

export const isTaken = (data: ShopData, date: string, time: number, barber: string) =>
  data.bookings.some((b) => b.date === date && b.time === time && b.barber === barber);

export const isBlocked = (data: ShopData, date: string, time: number, barber: string) =>
  data.blocks[date]?.[barber]?.includes(time) ?? false;

export type OpenSlot = { time: number; barbers: string[] };
export type OpenDay = { date: string; slots: OpenSlot[] };

/** What a customer can still book on a date. */
export function openSlots(data: ShopData, date: string, now = new Date()): OpenSlot[] {
  const today = todayAtShop(now);
  if (date < today.date || date > addDays(today.date, DAYS_AHEAD)) return [];
  return slotsFor(date)
    .filter((time) => date > today.date || time > today.minutes)
    .map((time) => {
      const free = BARBER_NAMES.filter((b) => !isTaken(data, date, time, b) && !isBlocked(data, date, time, b));
      // Each "no preference" booking still needs one of the free barbers.
      const waiting = data.bookings.filter((b) => b.date === date && b.time === time && isUnassigned(b)).length;
      return { time, barbers: free.length > waiting ? free : [] };
    })
    .filter((slot) => slot.barbers.length > 0);
}
