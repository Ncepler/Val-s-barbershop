// One password for the shop screen, kept in ADMIN_PASSWORD. Signing in leaves a
// signed cookie so the iPad stays signed in. Changing the password signs out.
import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "vals_shop";
const YEAR = 60 * 60 * 24 * 365;

export const passwordSet = () => Boolean(process.env.ADMIN_PASSWORD);

const sign = (value: string) => createHmac("sha256", process.env.ADMIN_PASSWORD!).update(value).digest("hex");

function same(a: string, b: string) {
  const x = createHmac("sha256", "compare").update(a).digest();
  const y = createHmac("sha256", "compare").update(b).digest();
  return timingSafeEqual(x, y);
}

export const checkPassword = (given: string) => passwordSet() && same(given, process.env.ADMIN_PASSWORD!);

export async function isSignedIn(): Promise<boolean> {
  if (!passwordSet()) return false;
  const [expires, signature] = (await cookies()).get(COOKIE)?.value.split(".") ?? [];
  if (!expires || !signature || Number(expires) < Date.now()) return false;
  return same(signature, sign(expires));
}

export async function signIn() {
  const expires = String(Date.now() + YEAR * 1000);
  (await cookies()).set(COOKIE, `${expires}.${sign(expires)}`, {
    httpOnly: true,
    sameSite: "strict",
    secure: Boolean(process.env.VERCEL),
    path: "/",
    maxAge: YEAR,
  });
}

export async function signOut() {
  (await cookies()).delete(COOKIE);
}
