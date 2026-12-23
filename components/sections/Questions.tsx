import { Section } from "@/components/ui/Section";
import { FAQ } from "@/lib/shop";
import "./sections.css";

export function Questions() {
  return (
    <Section id="questions" tone="bone" className="questions" aria-labelledby="questions-h">
      <h2 id="questions-h" className="display t-big">Questions</h2>
      <div className="question-list">
        {FAQ.map(({ q, a }) => (
          <details key={q} className="question">
            <summary>
              <span className="display">{q}</span>
              <span className="question-mark" aria-hidden="true" />
            </summary>
            <p className="t-lead">{a}</p>
          </details>
        ))}
      </div>
    </Section>
  );
}
