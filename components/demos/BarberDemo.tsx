// Val's Elegant Barbershop, one page. Facts live in lib/shop.ts.

import { Header } from "../Header";
import { Hero } from "../Hero";
import { StickyLogo } from "../StickyLogo";
import { WalkIn } from "../walk/WalkIn";
import { Prices } from "../sections/Prices";
import { Finish } from "../sections/Finish";
import { Reviews } from "../sections/Reviews";
import { Questions } from "../sections/Questions";
import { Visit } from "../sections/Visit";
import { Footer } from "../sections/Footer";

export function BarberDemo() {
  return (
    <>
      <Header />
      <main>
        <Hero />
        <Prices />
        <WalkIn />
        <Finish />
        <Reviews />
        <Questions />
        <Visit />
      </main>
      <Footer />
      <StickyLogo />
    </>
  );
}
