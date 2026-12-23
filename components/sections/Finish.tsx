import { Drift } from "@/components/ui/Drift";
import { Section } from "@/components/ui/Section";
import { PHOTOS } from "@/lib/photos";
import "./sections.css";

const STEPS = ["Hot towel", "Shoulder massage", "Out the door"];

export function Finish() {
  return (
    <Section tone="paper" className="finish" aria-labelledby="finish-h">
      <div className="finish-words">
        <h2 id="finish-h" className="display t-big">Every cut ends the same way.</h2>
        <ol className="finish-steps display">
          {STEPS.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </div>
      {/* The stand-in is not confirmed to be this shop: no caption. */}
      <Drift
        src={PHOTOS.towel ?? "/the-chair.webp"}
        alt={PHOTOS.towel ? "A hot towel finish" : "Close detail of a black leather barber chair"}
        position={PHOTOS.towel ? "50% 50%" : "36% 40%"}
        zoom={PHOTOS.towel ? 1 : 2}
        sizes="(max-width: 859px) 150vw, 720px"
        className="finish-photo"
      />
    </Section>
  );
}
