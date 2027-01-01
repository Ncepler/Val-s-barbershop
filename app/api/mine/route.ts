import { myBookings } from "@/lib/booking/mine";
import { isUnassigned } from "@/lib/booking/schedule";
import { storageReady } from "@/lib/booking/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  if (!storageReady()) return Response.json({ bookings: [] }, { headers });
  try {
    const bookings = (await myBookings()).map((b) => ({ id: b.id, date: b.date, time: b.time, barber: isUnassigned(b) ? "any" : b.barber }));
    return Response.json({ bookings }, { headers });
  } catch (error) {
    console.error("mine:", error);
    return Response.json({ error: "We couldn't load your booking." }, { status: 500, headers });
  }
}
