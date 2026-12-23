import type { WeekHours } from "./shop";

export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Weekday and time at the shop (America/New_York), wherever the visitor is. */
export function getEasternParts(date: Date): { weekday: number; hour: number; minute: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    hour: "numeric",
    minute: "numeric",
    hour12: false,
  }).formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) map[p.type] = p.value;
  const weekdayIndex: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return {
    weekday: weekdayIndex[map.weekday],
    hour: Number(map.hour) % 24, // midnight can format as "24"
    minute: Number(map.minute),
  };
}

export function formatHour(h: number): string {
  const hour24 = Math.floor(h);
  const minutes = Math.round((h - hour24) * 60);
  const period = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 || 12;
  return minutes === 0 ? `${hour12} ${period}` : `${hour12}:${String(minutes).padStart(2, "0")} ${period}`;
}

export type ShopStatusResult = { open: true; closesAt: string } | { open: false; message: string };

export function getShopStatus(hours: WeekHours, now: Date): ShopStatusResult {
  const { weekday, hour, minute } = getEasternParts(now);
  const minutesNow = hour * 60 + minute;
  const today = hours[weekday];

  if (today && minutesNow >= today.open * 60 && minutesNow < today.close * 60) {
    return { open: true, closesAt: formatHour(today.close) };
  }
  if (today && minutesNow < today.open * 60) {
    return { open: false, message: `Opens today at ${formatHour(today.open)}` };
  }
  for (let i = 1; i <= 7; i++) {
    const day = hours[(weekday + i) % 7];
    if (day) {
      const label = i === 1 ? "tomorrow" : DAY_NAMES[(weekday + i) % 7];
      return { open: false, message: `Opens ${label} at ${formatHour(day.open)}` };
    }
  }
  return { open: false, message: "Call for hours" };
}
