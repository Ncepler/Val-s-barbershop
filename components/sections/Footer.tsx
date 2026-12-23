import { ADDRESS, MAPS_URL, NAME, PHONE, TEL } from "@/lib/shop";
import "./sections.css";

export function Footer() {
  return (
    <footer className="foot tone-bone">
      <p className="foot-name display">{NAME}</p>
      <ul className="foot-facts">
        <li>{ADDRESS}</li>
        <li>
          <a className="sec-link" href={TEL}>{PHONE}</a>
        </li>
        <li>
          <a className="sec-link" href={MAPS_URL} target="_blank" rel="noopener noreferrer">Google</a>
        </li>
      </ul>
      <p className="foot-credit">
        <a className="sec-link" href="https://vilas.studio" target="_blank" rel="noopener noreferrer">
          Site by vilas.studio
        </a>
      </p>
    </footer>
  );
}
