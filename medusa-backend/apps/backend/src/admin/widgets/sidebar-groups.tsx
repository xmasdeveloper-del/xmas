import { defineWidgetConfig } from "@medusajs/admin-sdk";
import { useEffect } from "react";

/**
 * The sidebar, in the order a shop day happens.
 *
 * Twenty pages had arrived one at a time and the menu listed them the way the
 * folders happen to sort — "Аудит лог" above "Касс", a second set of charts
 * next to the first. Nothing was wrong with any one page; the list as a whole
 * had stopped being readable, and a menu you have to read twice is a menu that
 * slows down every single task behind it.
 *
 * So the pages are put in five groups, each under a plain heading, in the order
 * they are actually reached: what needs you now, then the goods, then the
 * people, then the numbers, then the settings you touch once a month.
 *
 * Medusa gives no way to declare this — defineRouteConfig takes a label and an
 * icon and nothing else — so the order is applied to the rendered list. The
 * rules below are deliberately timid: every step checks what it found, and any
 * step that does not recognise the markup returns and leaves the menu exactly
 * as Medusa drew it. A sidebar that is merely unsorted is a far smaller problem
 * than one this file has half-rearranged.
 */
const GROUPS: { title: string; hrefs: string[] }[] = [
  { title: "Өдөр тутам", hrefs: ["/app/notifications", "/app/offline-sale", "/app/day-report", "/app/fulfillment", "/app/returns"] },
  { title: "Бараа",       hrefs: ["/app/catalog", "/app/bulk-edit", "/app/images", "/app/delivery"] },
  { title: "Харилцагч",   hrefs: ["/app/crm", "/app/loyalty", "/app/reviews"] },
  { title: "Тайлан",      hrefs: ["/app/reports"] },
  { title: "Тохиргоо",    hrefs: ["/app/content", "/app/team", "/app/other"] },
];

const MARK = "data-xmas-group";

function heading(text: string, order: number, container: HTMLElement): void {
  let el = container.querySelector<HTMLElement>(`[${MARK}="${text}"]`);
  if (!el) {
    el = document.createElement("div");
    el.setAttribute(MARK, text);
    el.textContent = text;
    el.style.cssText =
      "padding:14px 12px 4px;font-size:11px;font-weight:600;letter-spacing:.04em;" +
      "text-transform:uppercase;color:var(--fg-muted,#8a8a8a);pointer-events:none;";
    container.appendChild(el);
  }
  el.style.order = String(order);
}

function arrange(): void {
  // Where does each page's row sit, and which list holds most of them?
  const rows: { href: string; row: HTMLElement }[] = [];
  const tally = new Map<HTMLElement, number>();
  for (const group of GROUPS) {
    for (const href of group.hrefs) {
      // The menu link, not a link to the same page inside the page. Medusa has
      // moved its sidebar between a nav and a plain aside across versions, so
      // the anchor is found by what it is not: anything under main is content.
      const link = Array.from(document.querySelectorAll<HTMLAnchorElement>(`a[href="${href}"]`))
        .find(a => !a.closest("main, [role=main]"));
      const row = (link?.closest("li") as HTMLElement | null) ?? link?.parentElement ?? null;
      const parent = row?.parentElement;
      if (!link || !row || !parent) continue;
      rows.push({ href, row });
      tally.set(parent, (tally.get(parent) ?? 0) + 1);
    }
  }
  const best = [...tally.entries()].sort((a, b) => b[1] - a[1])[0];
  // Fewer than three of our pages in one list means this is not the list we
  // think it is. Leave the menu alone rather than reorder something else.
  if (!best || best[1] < 3) return;
  const container = best[0];

  container.style.display = "flex";
  container.style.flexDirection = "column";

  // Anything we do not place — a page added later — keeps its place at the end
  // rather than jumping to the top, which is where order:0 would put it.
  for (const child of Array.from(container.children)) {
    (child as HTMLElement).style.order = "9000";
  }

  let slot = 1;
  for (const group of GROUPS) {
    const mine = rows.filter(r => r.href && r.row.parentElement === container && group.hrefs.includes(r.href));
    if (mine.length === 0) continue;
    heading(group.title, slot++, container);
    for (const href of group.hrefs) {
      const found = mine.find(r => r.href === href);
      if (found) found.row.style.order = String(slot++);
    }
  }

  // Medusa's caption above these rows is hidden by lib/theme.ts. It was tried
  // here first and could not work: it matched the caption's English text, and
  // this admin runs in Mongolian, where the word reads "Сунгалтууд" — and it
  // searched the wrong set of nodes besides, since the caption is not a
  // sibling of this list but of the collapsible that wraps it.
}

/**
 * Installed once for the session, not per page.
 *
 * A widget is mounted on the page it was declared for and unmounted on the way
 * out, but the sidebar outlives both: were the observer to leave with the
 * widget, the next re-render would hand every row the default order of 0 and
 * drop the lot above the headings. So the observer is a singleton on the
 * document, put in place by whichever page mounts first and left there, the way
 * the theme leaves its stylesheet in the head.
 */
let installed = false;

function install(): void {
  if (installed) return;
  installed = true;
  let queued = 0;
  const run = () => {
    queued = 0;
    try { arrange(); } catch { /* a menu in Medusa's own order is fine */ }
  };
  const schedule = () => {
    if (queued) return;
    queued = window.setTimeout(run, 60);
  };
  schedule();
  // Our own heading is itself a mutation; the debounce lets it settle in one
  // extra pass rather than feeding the observer in a loop.
  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
}

const SidebarGroups = () => {
  useEffect(() => { install(); }, []);
  return null;
};

export const config = defineWidgetConfig({
  zone: [
    "order.list.before",
    "product.list.before",
    "customer.list.before",
    "inventory_item.list.before",
    "price_list.list.before",
    "product_collection.list.before",
    "product_category.list.before",
    "user.list.before",
    "region.list.before",
    "return_reason.list.before",
  ],
});

export default SidebarGroups;
