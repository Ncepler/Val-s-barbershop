// "When did I book?" without accounts: the phone that made a booking keeps its
// id in a cookie. Ids are random, so nobody can guess their way to one.
import "server-only";
import { cookies } from "next/headers";
import { SLOT_MINUTES, todayAtShop, type Booking } from "./schedule";
import { readData } from "./store";

const COOKIE = "vals_mine";
const KEEP = 8;

async function ids(): Promise<string[]> {
  return (await cookies()).get(COOKIE)?.value.split(".").filter(Boolean).slice(-KEEP) ?? [];
}

export async function remember(id: string) {
  const next = [...(await ids()).filter((x) => x !== id), id].slice(-KEEP);
  (await cookies()).set(COOKIE, next.join("."), {
    httpOnly: true,
    sameSite: "lax",
    secure: Boolean(process.env.VERCEL),
    path: "/",
    maxAge: 60 * 60 * 24 * 90,
  });
}

/** This phone's bookings still to come, as the shop has them now. */
export async function myBookings(): Promise<Booking[]> {
  const mine = new Set(await ids());
  if (!mine.size) return [];
  const now = todayAtShop();
  return (await readData()).bookings
    .filter((b) => mine.has(b.id) && (b.date > now.date || (b.date === now.date && b.time + SLOT_MINUTES > now.minutes)))
    .sort((a, b) => a.date.localeCompare(b.date) || a.time - b.time);
}
