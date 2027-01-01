# Val's Elegant Barbershop

Homepage for Val's Elegant Barbershop — 8 Main St, Roslyn, NY 11576. Built with
Next.js (App Router), TypeScript, and Tailwind CSS.

## Develop

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Structure

- `app/page.tsx` — homepage route, renders `BarberDemo` and the `LocalBusiness`/`BarberShop` JSON-LD.
- `app/layout.tsx` — fonts (Oswald + Inter Tight) and site metadata.
- `app/api/notify-client/route.ts` — contact-form endpoint; reads the recipient from `CLIENT_EMAIL` server-side.
- `components/demos/BarberDemo.tsx` — puts the page together.
- `components/Header.tsx`, `components/Hero.tsx` — header, opening curtain and hero.
- `components/walk/` — the scroll walk through the shop; `scene/` is the 3D model (three.js).
- `scripts/render-walk.mjs` — re-renders the still pictures in `public/walk/` after the model changes.
- `components/sections/` — prices, last step, questions, visit, footer.
- `lib/shop.ts` — phone, address, hours, prices, barbers, questions.
- `lib/photos.ts` — where real photos get plugged in (see `public/photos/README.md`).

## Booking

- `/book` — customers pick a day, time, barber, then leave name and phone. No payment. The
  phone that booked sees it there again (a cookie, no account) and can add it to its calendar.
- `/admin` — the shop screen (password). Updates every 5 seconds. Bookings, breaks, days off.
- `lib/booking/` — 20-minute times (from `HOURS`), storage and sign-in. Bookings are kept
  60 days in Supabase, schema `barber` (`supabase/barber.sql`).

Setup: run `supabase/barber.sql`, give the login a password
(`alter role barber_app password '...';`), then set `BARBER_DATABASE_URL` and
`ADMIN_PASSWORD` in Vercel and redeploy.

## Environment

Copy `.env.example` to `.env.local` and set `CLIENT_EMAIL` to the address that
should receive contact-form submissions. It is only ever read server-side.

## Deploy

Deploy target is `valselegant.com` on Vercel.
