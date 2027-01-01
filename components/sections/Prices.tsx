import { ClientOnly } from "@/components/ui/ClientOnly";
import { Section } from "@/components/ui/Section";
import { PRICES } from "@/lib/shop";
import "./sections.css";

// The hover copy of a row is the same content in oxblood, revealed by clip-path,
// so the type changes colour exactly where the fill has reached.
function Face({ name, price, note }: (typeof PRICES)[number]) {
  return (
    <>
      <div className="price-line display">
        <span className="price-name">{name}</span>
        <span className="price-cost">{price}</span>
      </div>
      <p className="price-note">{note}</p>
    </>
  );
}

export function Prices() {
  return (
    <Section id="prices" tone="bone" className="prices" aria-labelledby="prices-h">
      <div className="prices-head">
        <h2 id="prices-h" className="display t-mega">Prices</h2>
        <p className="display t-big">Cash only</p>
      </div>
      <ul className="price-board">
        {PRICES.map((item) => (
          <li key={item.name} className="price-row">
            <div className="price-face">
              <Face {...item} />
            </div>
            <ClientOnly>
              <div className="price-face price-fill" aria-hidden="true">
                <Face {...item} />
              </div>
            </ClientOnly>
          </li>
        ))}
      </ul>
    </Section>
  );
}
