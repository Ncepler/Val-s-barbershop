"use client";

import { getShopStatus } from "@/lib/hours";
import { HOURS } from "@/lib/shop";
import { useNow } from "@/lib/use-now";

/** Live "Open now / Closed" line. Renders nothing without JavaScript. */
export function OpenStatus({ className = "" }: { className?: string }) {
  const now = useNow();
  if (!now) return null;
  const status = getShopStatus(HOURS, now);
  return (
    <p className={`open-status ${className}`}>
      <span aria-hidden className={`open-dot ${status.open ? "d-barberpole" : ""}`} />
      <span>
        {status.open ? "Open now" : "Closed"}
        <span className="open-detail">{status.open ? `, till ${status.closesAt}` : `. ${status.message}`}</span>
      </span>
    </p>
  );
}
