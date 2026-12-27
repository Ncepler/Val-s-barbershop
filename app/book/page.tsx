import type { Metadata } from "next";
import { BookingFlow } from "./BookingFlow";

export const metadata: Metadata = {
  title: "Book a chair — Val's Elegant Barbershop",
  description: "Pick a day, time and barber at Val's Elegant Barbershop, 8 Main St, Roslyn. Pay cash at the shop.",
  alternates: { canonical: "https://valselegant.com/book" },
};

export default function BookPage() {
  return <BookingFlow />;
}
