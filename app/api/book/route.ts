import { randomUUID } from "node:crypto";
import { BARBER_NAMES, cleanPhone, isDate, openSlots, todayAtShop, type Booking } from "@/lib/booking/schedule";
import { mutate, storageReady } from "@/lib/booking/store";

const MAX_PER_PHONE = 4; // upcoming online bookings, enough for a family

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
  const name = typeof body.name === "string" ? body.name.trim().replace(/\s+/g, " ").slice(0, 60) : "";
  const phone = cleanPhone(body.phone);
  if (!name) return fail("Please enter your name.", 400);
  if (!phone) return fail("Please enter a 10-digit phone number.", 400);
  if (!isDate(date) || typeof time !== "number") return fail("Please pick a day and time.", 400);
  if (typeof barber !== "string" || (barber !== "any" && !BARBER_NAMES.includes(barber))) return fail("Please pick a barber.", 400);

  try {
    const booking = await mutate((data) => {
      const slot = openSlots(data, date).find((s) => s.time === time);
      if (!slot || (barber !== "any" && !slot.barbers.includes(barber))) {
        throw new Refused("Sorry, that time was just taken. Please pick another.");
      }
      const today = todayAtShop().date;
      const mine = data.bookings.filter((b) => b.phone === phone && b.date >= today);
      if (mine.some((b) => b.date === date && b.time === time && b.name.toLowerCase() === name.toLowerCase())) {
        throw new Refused("You already have a chair at that time.");
      }
      if (mine.filter((b) => b.source === "online").length >= MAX_PER_PHONE) {
        throw new Refused("That number has several bookings already. Please call the shop.", 429);
      }
      // "Anyone": whoever has the lightest day.
      const load = (b: string) => data.bookings.filter((x) => x.date === date && x.barber === b).length;
      const who = barber === "any" ? [...slot.barbers].sort((a, b) => load(a) - load(b))[0] : barber;
      const made: Booking = { id: randomUUID(), date, time, barber: who, name, phone, createdAt: Date.now(), source: "online" };
      data.bookings.push(made);
      return made;
    });
    return Response.json({ booking: { date: booking.date, time: booking.time, barber: booking.barber, name: booking.name } });
  } catch (error) {
    if (error instanceof Refused) return fail(error.message, error.status);
    console.error("book:", error);
    return fail("Something went wrong. Please try again, or call the shop.", 500);
  }
}
