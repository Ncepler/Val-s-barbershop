import type { Metadata } from "next";
import { BarberDemo } from "@/components/demos/BarberDemo";
import { BARBERS, HOURS, MAPS_URL, NAME, PRICES, TEL } from "@/lib/shop";
import { DESCRIPTION, SITE_URL } from "@/lib/site";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const clock = (h: number) => `${String(h).padStart(2, "0")}:00`;

const JSON_LD = {
  "@context": "https://schema.org",
  "@type": "BarberShop",
  name: NAME,
  description: DESCRIPTION,
  url: SITE_URL,
  image: `${SITE_URL}/opengraph-image.png`,
  telephone: TEL.replace("tel:", ""),
  priceRange: "$",
  paymentAccepted: "Cash",
  address: {
    "@type": "PostalAddress",
    streetAddress: "8 Main St",
    addressLocality: "Roslyn",
    addressRegion: "NY",
    postalCode: "11576",
    addressCountry: "US",
  },
  hasMap: MAPS_URL,
  sameAs: [MAPS_URL],
  openingHoursSpecification: HOURS.flatMap((day, i) =>
    day ? [{ "@type": "OpeningHoursSpecification", dayOfWeek: DAYS[i], opens: clock(day.open), closes: clock(day.close) }] : [],
  ),
  employee: BARBERS.map((b) => ({ "@type": "Person", name: b.name, jobTitle: "Barber" })),
  makesOffer: PRICES.map((p) => ({
    "@type": "Offer",
    price: p.price.replace("$", ""),
    priceCurrency: "USD",
    itemOffered: { "@type": "Service", name: p.name },
  })),
  potentialAction: { "@type": "ReserveAction", target: `${SITE_URL}/book` },
};

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
      />
      <BarberDemo />
    </>
  );
}
