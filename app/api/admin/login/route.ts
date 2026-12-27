import { checkPassword, passwordSet, signIn, signOut } from "@/lib/booking/auth";

// Slows down password guessing. Per server instance, which is enough here.
let misses: number[] = [];

export async function POST(req: Request) {
  if (!passwordSet()) return Response.json({ error: "ADMIN_PASSWORD is not set in Vercel." }, { status: 503 });
  misses = misses.filter((t) => t > Date.now() - 10 * 60_000);
  if (misses.length >= 10) return Response.json({ error: "Too many tries. Wait ten minutes." }, { status: 429 });

  const body = (await req.json().catch(() => null)) as { password?: unknown } | null;
  if (typeof body?.password !== "string" || !checkPassword(body.password)) {
    misses.push(Date.now());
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
