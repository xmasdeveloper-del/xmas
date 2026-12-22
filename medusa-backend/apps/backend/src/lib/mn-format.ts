import { UB_OFFSET_MINUTES } from "./money";

/**
 * Dates, times and numbers written in Mongolian.
 *
 * The whole admin asked for `mn-MN` and believed it was getting Mongolian.
 * It was not: Chrome carries no Mongolian date data at all and quietly
 * resolves the locale to `en-US`, so `new Intl.DateTimeFormat("mn-MN")`
 * reports its locale as en-US and every date in a Mongolian admin came out
 * American —
 *
 *   toLocaleDateString("mn-MN")                    →  11/18/2026
 *   toLocaleDateString("mn-MN", {month:"short"})   →  Nov 18, 2026
 *   toLocaleTimeString("mn-MN")                    →  06:30 PM
 *
 * — month before day, English month names, and a 12-hour clock in a country
 * that uses 24. Worse on the server, where a full-ICU Node does know Mongolian:
 * the same call produced one format in a report and another in the page showing
 * it.
 *
 * So nothing here asks a locale for anything. The month comes from the number,
 * the layout from a template, and the grouping from a regular expression, which
 * is the whole of the rule for both languages here (1,234,567).
 *
 * The clock is Ulaanbaatar's, as the fixed offset the rest of the shop's day
 * boundaries already use, so a report read from another timezone still shows
 * the shop's own hours. Mongolia keeps no summer time.
 */
const UB_OFFSET_MS = UB_OFFSET_MINUTES * 60 * 1000;

function ubParts(value: string | number | Date | null | undefined) {
  const ms = value instanceof Date ? value.getTime() : typeof value === "number" ? value : Date.parse(String(value ?? ""));
  if (!Number.isFinite(ms)) return null;
  const d = new Date(ms + UB_OFFSET_MS);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
  };
}

const pad = (n: number) => String(n).padStart(2, "0");

/** 2026 оны 11-р сарын 18 */
export function mnDate(value: string | number | Date | null | undefined): string {
  const p = ubParts(value);
  return p ? `${p.year} оны ${p.month}-р сарын ${p.day}` : "—";
}

/** 11-р сарын 18 — for a table that already says which year it is about. */
export function mnDateShort(value: string | number | Date | null | undefined): string {
  const p = ubParts(value);
  return p ? `${p.month}-р сарын ${p.day}` : "—";
}

/** 18:30 — a 24-hour clock, which is the one Mongolia reads. */
export function mnTime(value: string | number | Date | null | undefined): string {
  const p = ubParts(value);
  return p ? `${pad(p.hour)}:${pad(p.minute)}` : "—";
}

/** 2026 оны 11-р сарын 18, 18:30 */
export function mnDateTime(value: string | number | Date | null | undefined): string {
  const p = ubParts(value);
  return p ? `${p.year} оны ${p.month}-р сарын ${p.day}, ${pad(p.hour)}:${pad(p.minute)}` : "—";
}

/** 1,234,567 — grouped by the rule, not by whichever locale answers. */
export function mnNum(value: unknown): string {
  const n = Math.round(Number(value) || 0);
  const sign = n < 0 ? "-" : "";
  return sign + String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}
