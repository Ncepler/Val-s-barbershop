import { randomUUID } from "node:crypto";
import { isSignedIn } from "@/lib/booking/auth";
import { BARBER_NAMES, cleanName, cleanPhone, isDate, isTaken, slotsFor } from "@/lib/booking/schedule";
import { mutate } from "@/lib/booking/store";

class Refused extends Error {}
const fail = (error: string, status = 400) => Response.json({ error }, { status });

/** Everything the shop screen can change. */
export async function POST(req: Request) {
  if (!(await isSignedIn())) return fail("Signed out.", 401);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return fail("Invalid request.");
  const { type, barber } = body;

  try {
    if (type === "cancel") {
      const data = await mutate((d) => {
        d.bookings = d.bookings.filter((b) => b.id !== body.id);
        return d;
      });
      return Response.json(data);
    }

    if (typeof barber !== "string" || !BARBER_NAMES.includes(barber)) return fail("Pick a barber.");

    // Who's doing it: takes a "no preference" booking, or moves any booking.
    if (type === "assign") {
      const data = await mutate((d) => {
        const booking = d.bookings.find((b) => b.id === body.id);
        if (!booking) throw new Refused("That booking was cancelled.");
        if (booking.barber !== barber && isTaken(d, booking.date, booking.time, barber)) {
          throw new Refused(`${barber} already has someone then.`);
        }
        // A new object, so the store knows to write it again.
        d.bookings = d.bookings.map((b) => (b === booking ? { ...b, barber } : b));
        return d;
      });
      return Response.json(data);
    }

    if (type === "add") {
      const { date, time } = body;
      const name = cleanName(body.name);
      const phone = body.phone ? cleanPhone(body.phone) : "";
      if (!name) return fail("Enter a name.");
      if (phone === null) return fail("That phone number isn't 10 digits.");
      if (!isDate(date) || typeof time !== "number" || !slotsFor(date).includes(time)) return fail("Pick an open day and time.");
      const data = await mutate((d) => {
        if (isTaken(d, date, time, barber)) throw new Refused("That time is already booked.");
        d.bookings.push({ id: randomUUID(), date, time, barber, name, phone, createdAt: Date.now(), source: "shop" });
        return d;
      });
      return Response.json(data);
    }

    // Break or time off: block (or reopen) times on one or more days.
    if (type === "block") {
      const dates = Array.isArray(body.dates) ? body.dates.filter(isDate).slice(0, 62) : [];
      const times = Array.isArray(body.times) ? body.times.filter((t): t is number => typeof t === "number") : [];
      if (!dates.length || !times.length) return fail("Pick a time.");
      const data = await mutate((d) => {
        for (const date of dates) {
          const valid = slotsFor(date);
          const set = new Set(d.blocks[date]?.[barber]);
          for (const t of times) {
            if (!valid.includes(t)) continue;
            if (body.blocked) set.add(t);
            else set.delete(t);
          }
          const day = (d.blocks[date] ??= {});
          if (set.size) day[barber] = [...set].sort((a, b) => a - b);
          else delete day[barber];
          if (!Object.keys(day).length) delete d.blocks[date];
        }
        return d;
      });
      return Response.json(data);
    }

    return fail("Unknown action.");
  } catch (error) {
    if (error instanceof Refused) return fail(error.message, 409);
    console.error("admin action:", error);
    return fail("Couldn't save. Try again.", 500);
  }
}
