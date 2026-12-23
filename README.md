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
- `components/walk/`, `components/demos/ShopMap.tsx` — the scroll walk through the shop.
- `components/sections/` — prices, last step, questions, visit, footer.
- `lib/shop.ts` — phone, address, hours, prices, barbers, questions.
- `lib/photos.ts` — where real photos get plugged in (see `public/photos/README.md`).

## Environment

Copy `.env.example` to `.env.local` and set `CLIENT_EMAIL` to the address that
should receive contact-form submissions. It is only ever read server-side.

## Deploy

Deploy target is `valselegant.com` on Vercel.
