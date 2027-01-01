import type { Metadata } from "next";
import { Oswald, Inter_Tight } from "next/font/google";
import "./globals.css";
import "@/components/kopp/kopp.css";
import "./shell.css";
import { NAME } from "@/lib/shop";
import { DESCRIPTION, SITE_URL } from "@/lib/site";

const oswald = Oswald({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-oswald",
  display: "swap",
});

const interTight = Inter_Tight({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-tight",
  display: "swap",
});

const TITLE = "Val's Elegant Barbershop — Barbershop in Roslyn, NY";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    siteName: NAME,
    locale: "en_US",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${oswald.variable} ${interTight.variable}`}
      // The curtain script adds a class before React loads.
      suppressHydrationWarning
    >
      <body>{children}</body>
    </html>
  );
}
