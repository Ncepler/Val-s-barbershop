// A speed bump against scripts. It is counted per server instance, so it slows
// abuse down rather than ruling it out.
import "server-only";

export function limiter(max: number, windowMs: number) {
  const seen = new Map<string, number[]>();
  const recent = (key: string) => (seen.get(key) ?? []).filter((t) => t > Date.now() - windowMs);
  return {
    full: (key: string) => recent(key).length >= max,
    /** Counts one. Call the returned function to take it back. */
    count(key: string) {
      if (seen.size > 5000) seen.clear();
      const at = Date.now();
      seen.set(key, [...recent(key), at]);
      return () => {
        const list = seen.get(key);
        const i = list?.indexOf(at) ?? -1;
        if (i >= 0) list!.splice(i, 1);
      };
    },
  };
}

// Vercel sets this header itself, so a visitor can't pick their own.
export const visitor = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
