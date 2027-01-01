import { randomUUID } from "node:crypto";
import { limiter, visitor } from "@/lib/booking/limit";
import { remember } from "@/lib/booking/mine";
import { BARBER_NAMES, cleanName, cleanPhone, isDate, isUnassigned, openSlots, todayAtShop, unassignedChair, type Booking } from "@/lib/booking/schedule";
import { mutate, storageReady } from "@/lib/booking/store";

const MAX_PER_PHONE = 4; // upcoming online bookings, enough for a family
const perVisitor = limiter(8, 60 * 60_000); // stops a script filling the calendar

class Refused extends Error {
  constructor(message: string, readonly status = 409) {
    super(message);
  }
}

const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function POST(req: Request) {
  if (!storageReady()) return fail("Online booking isn't set up yet.", 503);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return fail("Invalid request.", 400);

  const { date, time, barber } = body;
  const name = cleanName(body.name);
  const phone = cleanPhone(body.phone);
  if (!name) return fail("Please enter your name.", 400);
  if (!phone) return fail("Please enter a 10-digit phone number.", 400);
  if (!isDate(date) || typeof time !== "number") return fail("Please pick a day and time.", 400);
  if (typeof barber !== "string" || (barber !== "any" && !BARBER_NAMES.includes(barber))) return fail("Please pick a barber.", 400);

  const from = visitor(req);
  if (perVisitor.full(from)) return fail("Too many bookings from here. Please call the shop.", 429);
  const refund = perVisitor.count(from);

  try {
    const booking = await mutate((data) => {
      const today = todayAtShop().date;
      const mine = data.bookings.filter((b) => b.phone === phone && b.date >= today);
      const same = mine.find((b) => b.date === date && b.time === time && b.name.toLowerCase() === name.toLowerCase());
      if (same) {
        // Sent again because the first answer got lost: it worked, say so.
        if (barber !== "any" && barber !== same.barber) throw new Refused("You already have a chair at that time.");
        refund();
        return same;
      }
      const slot = openSlots(data, date).find((s) => s.time === time);
      if (!slot || (barber !== "any" && !slot.barbers.includes(barber))) {
        throw new Refused("Sorry, that time was just taken. Please pick another.");
      }
      if (mine.filter((b) => b.source === "online").length >= MAX_PER_PHONE) {
        throw new Refused("That number has several bookings already. Please call the shop.", 429);
      }
      // "No preference" waits on the shop screen for a barber to take it.
      const who = barber === "any" ? unassignedChair(data, date, time) : barber;
      const made: Booking = { id: randomUUID(), date, time, barber: who, name, phone, createdAt: Date.now(), source: "online" };
      data.bookings.push(made);
      return made;
    });
    await remember(booking.id);
    return Response.json({ booking: { id: booking.id, date: booking.date, time: booking.time, barber: isUnassigned(booking) ? "any" : booking.barber, name: booking.name } });
  } catch (error) {
    refund();
    if (error instanceof Refused) return fail(error.message, error.status);
    console.error("book:", error);
    return fail("Something went wrong. Please try again, or call the shop.", 500);
  }
}
