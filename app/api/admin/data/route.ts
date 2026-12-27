import { isSignedIn } from "@/lib/booking/auth";
import { readData, storageReady } from "@/lib/booking/store";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isSignedIn())) return Response.json({ error: "Signed out." }, { status: 401 });
  if (!storageReady()) return Response.json({ error: "BARBER_DATABASE_URL is not filled in on Vercel yet." }, { status: 503 });
  try {
    return Response.json(await readData(), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("admin data:", error);
    return Response.json({ error: "Couldn't read the bookings." }, { status: 500 });
  }
}
