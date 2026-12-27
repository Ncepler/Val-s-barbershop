import { addDays, DAYS_AHEAD, openSlots, todayAtShop, type OpenDay } from "@/lib/booking/schedule";
import { readData, storageReady } from "@/lib/booking/store";

export const dynamic = "force-dynamic";

/** Open times only. Never names or phone numbers. */
export async function GET() {
  if (!storageReady()) return Response.json({ error: "Online booking isn't set up yet." }, { status: 503 });
  try {
    const data = await readData();
    const today = todayAtShop().date;
    const days: OpenDay[] = Array.from({ length: DAYS_AHEAD + 1 }, (_, n) => {
      const date = addDays(today, n);
      return { date, slots: openSlots(data, date) };
    });
    return Response.json({ days }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("availability:", error);
    return Response.json({ error: "We couldn't load the times." }, { status: 500 });
  }
}
