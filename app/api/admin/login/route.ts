import { checkPassword, passwordSet, signIn, signOut } from "@/lib/booking/auth";
import { limiter, visitor } from "@/lib/booking/limit";

// Slows down password guessing, without letting a stranger lock the shop out.
const misses = limiter(10, 10 * 60_000);

export async function POST(req: Request) {
  if (!passwordSet()) return Response.json({ error: "ADMIN_PASSWORD is not set in Vercel." }, { status: 503 });
  const from = visitor(req);
  if (misses.full(from)) return Response.json({ error: "Too many tries. Wait ten minutes." }, { status: 429 });

  const body = (await req.json().catch(() => null)) as { password?: unknown } | null;
  if (typeof body?.password !== "string" || !checkPassword(body.password)) {
    misses.count(from);
    await new Promise((r) => setTimeout(r, 800));
    return Response.json({ error: "Wrong password." }, { status: 401 });
  }
  await signIn();
  return Response.json({ ok: true });
}

export async function DELETE() {
  await signOut();
  return Response.json({ ok: true });
}
