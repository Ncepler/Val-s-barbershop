import type * as React from "react";

export type Tone = "bone" | "paper" | "dark" | "oxblood";

/** Section shell: background and text color only. Layout is the section's own. */
export function Section({
  tone = "bone",
  id,
  className = "",
  children,
  ...rest
}: { tone?: Tone; children: React.ReactNode } & React.ComponentPropsWithoutRef<"section">) {
  return (
    <section id={id} className={`sec tone-${tone} ${className}`} {...rest}>
      {children}
    </section>
  );
}
