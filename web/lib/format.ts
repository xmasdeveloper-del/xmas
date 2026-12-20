import type { Lang } from "./i18n";

/**
 * Dates and counts that read the same on the server as in the browser.
 *
 * Every product page with a review was breaking its own hydration. The review
 * date went through `toLocaleDateString("mn-MN")`, and the two sides disagreed
 * about what that means: the server, with a full ICU build, wrote "2026 оны
 * 11-р сарын 18"; Chrome has no Mongolian date pattern and wrote "Nov 18,
 * 2026". React found text it did not put there, threw out the server's HTML
 * and rendered the page again on the client — on the most visited page in the
 * shop, and invisibly, because the error only shows in the console.
 *
 * So: no Intl. The month comes from a list and the layout from a template, and
 * both sides produce the same bytes.
 *
 * The clock is Ulaanbaatar's, applied as a fixed offset rather than a
 * timezone: a server in UTC and a phone in UB would otherwise disagree about
 * which day an evening review belongs to. Mongolia keeps no summer time, so
 * the offset is the whole of the rule.
 */
const UB_OFFSET_MS = 8 * 60 * 60 * 1000;

const EN_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatDate(iso: string | number | Date | null | undefined, lang: Lang): string {
  const ms = iso instanceof Date ? iso.getTime() : typeof iso === "number" ? iso : Date.parse(String(iso ?? ""));
  if (!Number.isFinite(ms)) return "";
  const d = new Date(ms + UB_OFFSET_MS);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth();
  const day = d.getUTCDate();
  return lang === "mn" ? `${year} оны ${month + 1}-р сарын ${day}` : `${day} ${EN_MONTHS[month]} ${year}`;
}

/**
 * A count, grouped the same way everywhere.
 *
 * Bare `toLocaleString()` takes the host's locale, which is the server's in one
 * render and the reader's in the next — the same hydration trap, waiting for
 * the first number over a thousand.
 */
export const formatCount = (n: number): string => Math.round(Number(n) || 0).toLocaleString("en-US");

/**
 * A brand's label, falling back to its own name.
 *
 * Brands are looked up as `cat.<name>`, and a missing key renders the key —
 * so the day the shop adds a brand the dictionary has not met, the sidebar and
 * every card under it would read "cat.Hoka" to a customer. A brand name is
 * already the label; when there is no translation, use it.
 */
export const catLabel = (t: (k: string) => string, name: string): string => {
  const key = `cat.${name}`;
  const value = t(key);
  return value === key ? name : value;
};
