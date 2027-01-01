// The address the site is really served from. Vercel fills this in with the
// custom domain once one is connected, so search results follow it by themselves.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const SITE_URL = host ? `https://${host}` : "https://valsbarbershop.vercel.app";

export const DESCRIPTION =
  "Barbershop at 8 Main St, Roslyn Village. Haircuts, fades, beard trims and hot towel shaves with Val, Vlad and Rafael. Book online, walk in or call (516) 399-2220.";
