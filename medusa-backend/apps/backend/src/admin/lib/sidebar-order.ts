/**
 * Sidebar ordering, installed from any page of ours.
 *
 * This lived in a widget, and the widget was declared for Medusa's own list
 * zones — order.list.before, product.list.before and eight more. Every one of
 * those pages has since been taken out of the menu, so the owner has no way to
 * open one, so the widget never mounted, so the order was never applied. The
 * menu the shop actually saw was whatever order Medusa's folders happened to
 * sort in. The ordering was correct and simply never ran.
 *
 * So it is a module now, called by <Page> like the theme is: every custom
 * route renders one, and the first to render puts the observer in place for
 * the session. The widget still exists and calls the same function, which
 * costs nothing and keeps Medusa's own pages ordered too.
 */
/**
 * The sidebar, in the order a shop day happens.
 *
 * It orders the rows and prints nothing. It used to write a caption over each
 * run of pages — ОДӨР ТУТАМ, БАРАА, ХАРИЛЦАГЧ — and the owner read them as
 * menu items and clicked them. A caption cannot be clicked, so the menu felt
 * dead: "Бараа, Харилцагч дээр дарахаар ажиллахгүй... юу ч дарж болохгүй".
 * In a menu where every other line opens a page, a line that opens nothing is
 * not a heading, it is a broken item. The order already groups the pages by
 * eye; the words only got in the way.
 *
 * Twenty pages had arrived one at a time and the menu listed them the way the
 * folders happen to sort — "Аудит лог" above "Касс", a second set of charts
 * next to the first. Nothing was wrong with any one page; the list as a whole
 * had stopped being readable, and a menu you have to read twice is a menu that
 * slows down every single task behind it.
 *
 * So the pages are put in five runs, in the order they are actually reached:
 * what needs you now, then the goods, then the people, then the numbers, then
 * the settings you touch once a month. No captions — the runs show themselves.
 *
 * Medusa gives no way to declare this — defineRouteConfig takes a label and an
 * icon and nothing else — so the order is applied to the rendered list. The
 * rules below are deliberately timid: every step checks what it found, and any
 * step that does not recognise the markup returns and leaves the menu exactly
 * as Medusa drew it. A sidebar that is merely unsorted is a far smaller problem
 * than one this file has half-rearranged.
 */
/** The runs, in order. "title" is a note to a reader of this file — it is
 *  never drawn; see the comment above. */
const GROUPS: { title: string; hrefs: string[] }[] = [
  { title: "Өдөр тутам", hrefs: ["/app/notifications", "/app/sales", "/app/offline-sale", "/app/day-report", "/app/fulfillment", "/app/returns"] },
  { title: "Бараа",       hrefs: ["/app/catalog", "/app/bulk-edit", "/app/images", "/app/delivery"] },
  { title: "Харилцагч",   hrefs: ["/app/crm", "/app/loyalty", "/app/reviews"] },
  { title: "Тайлан",      hrefs: ["/app/reports"] },
  { title: "Тохиргоо",    hrefs: ["/app/content", "/app/team", "/app/other"] },
];

function arrange(): void {
  // Find each page's menu link. Not a link to the same page from inside the
  // page: anything under main is content, not menu.
  const links: { href: string; link: HTMLElement }[] = [];
  for (const group of GROUPS) {
    for (const href of group.hrefs) {
      const link = Array.from(document.querySelectorAll<HTMLAnchorElement>(`a[href="${href}"]`))
        .find(a => !a.closest("main, [role=main]"));
      if (link) links.push({ href, link });
    }
  }
  if (links.length < 3) return;

  // Which element holds the rows as its children?
  //
  // This used to assume the row was the link's <li>, or failing that the
  // link's own parent. Medusa wraps each row in its own <div class="px-3">,
  // so every link came back with a different parent holding exactly one of
  // them, the "is this really the menu?" guard saw no list with three of our
  // pages in it, and the function returned having done nothing. Every time,
  // on every page, since the day it was written.
  //
  // So nothing is assumed about the depth now. Walk up from each link and
  // tally every ancestor's parent; the container is whichever parent the most
  // links reach. That is true of a <ul> of <li>, of this div-in-div-in-nav,
  // and of whatever Medusa does next.
  const tally = new Map<HTMLElement, number>();
  const chains: { href: string; chain: HTMLElement[] }[] = [];
  for (const { href, link } of links) {
    const chain: HTMLElement[] = [];
    let node: HTMLElement | null = link;
    for (let up = 0; node && up < 6; up++) {
      chain.push(node);
      const parent = node.parentElement;
      if (parent) tally.set(parent, (tally.get(parent) ?? 0) + 1);
      node = parent;
    }
    chains.push({ href, chain });
  }

  const best = [...tally.entries()].sort((a, b) => b[1] - a[1])[0];
  // Fewer than three of our pages under one element means this is not the menu.
  // Leave it as Medusa drew it rather than reorder something else.
  if (!best || best[1] < 3) return;
  const container = best[0];

  // The row is the child of the container that this link sits under.
  const rows: { href: string; row: HTMLElement }[] = [];
  for (const { href, chain } of chains) {
    const row = chain.find(n => n.parentElement === container);
    if (row) rows.push({ href, row });
  }
  if (rows.length < 3) return;

  container.style.display = "flex";
  container.style.flexDirection = "column";

  // Anything we do not place — a page added later — keeps its place at the end
  // rather than jumping to the top, which is where order:0 would put it.
  for (const child of Array.from(container.children)) {
    (child as HTMLElement).style.order = "9000";
  }

  let slot = 1;
  for (const group of GROUPS) {
    for (const href of group.hrefs) {
      const found = rows.find(r => r.href === href);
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
 * The sidebar outlives any one page: were the observer to leave with the page
 * that started it, the next re-render would hand every row the default order
 * of 0 and scramble the lot back to Medusa's order. So the observer is a
 * singleton on the document, put in place by whichever page renders first and
 * left there, the way the theme leaves its stylesheet in the head.
 */
let installed = false;

export function ensureSidebarOrder(): void {
  if (installed || typeof document === "undefined") return;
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
  // The debounce lets a burst of Medusa's own re-renders settle into one pass.
  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
}
