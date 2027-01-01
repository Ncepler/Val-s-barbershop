import { myBookings } from "@/lib/booking/mine";
import { isUnassigned, SLOT_MINUTES, todayAtShop } from "@/lib/booking/schedule";
import { ADDRESS, NAME, PHONE } from "@/lib/shop";

export const dynamic = "force-dynamic";

/** A time on the shop's clock as a moment: New York is 4 or 5 hours behind UTC. */
function moment(date: string, minutes: number): Date {
  const wall = Date.parse(`${date}T00:00:00Z`) + minutes * 60_000;
  const summer = new Date(wall + 4 * 3_600_000);
  return todayAtShop(summer).minutes === minutes ? summer : new Date(wall + 5 * 3_600_000);
}

const stamp = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, "");
const text = (s: string) => s.replace(/[\\;,]/g, "\\$&");

/** One booking as a calendar file, only for the phone that made it. */
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id");
  const booking = (await myBookings()).find((b) => b.id === id);
  if (!booking) return new Response(`That booking isn't there any more. Call ${PHONE}.`, { status: 404 });
  const start = moment(booking.date, booking.time);
  const title = isUnassigned(booking) ? "Haircut at Val's" : `Haircut with ${booking.barber} at Val's`;
  const file = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Val's Elegant Barbershop//Booking//EN",
    "BEGIN:VEVENT",
    `UID:${booking.id}@vals`,
    `DTSTAMP:${stamp(new Date(booking.createdAt))}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(new Date(start.getTime() + SLOT_MINUTES * 60_000))}`,
    `SUMMARY:${text(title)}`,
    `LOCATION:${text(`${NAME}, ${ADDRESS}`)}`,
    `DESCRIPTION:${text(`Cash only. To change or cancel, call ${PHONE}.`)}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "DESCRIPTION:Haircut in 1 hour",
    "TRIGGER:-PT1H",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
  return new Response(file, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="vals-booking.ics"',
      "Cache-Control": "no-store",
    },
  });
}
