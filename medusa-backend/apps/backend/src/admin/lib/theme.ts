/**
 * X-MAS admin theme — the whole visual language of the admin, in one
 * stylesheet injected into <head>.
 *
 * Two layers live here. The first is the design: a warm grey desk, the app
 * itself as a single floating rounded sheet on it, cards with a hairline and
 * a soft drop, pill buttons, and a tinted table head. The second is the
 * branding and the menu edits that were here before — the accent recolor,
 * the login clean-up, and the rows taken out of the sidebar.
 *
 * It is injected rather than written as Tailwind because most of it has to
 * reach markup this project does not own: Medusa's own shell, its sidebar,
 * its tables and its buttons. Every selector that reaches into that markup is
 * written to no-op if Medusa changes it — nothing here is load-bearing, and
 * a rule that stops matching costs the look of one element, not the page.
 *
 * ensureBrandTheme() is idempotent and called from two places: the widget
 * that mounts on Medusa's own list pages, and the PageHeader of every custom
 * route, so a cold load straight to /app/тайлан is styled too.
 */

const DESIGN_CSS = `
/* ---------------------------------------------------------------- tokens */
:root {
  --xmas-canvas: #e6e4e0;                 /* the desk the app sits on */
  --xmas-work: #f5f4f1;                   /* the work surface inside the sheet */
  --xmas-app-radius: 24px;
  --xmas-card-radius: 16px;
  --xmas-card-shadow: 0 1px 2px rgba(17,18,20,.04), 0 14px 34px -22px rgba(17,18,20,.40);
  --xmas-head-tint: rgba(17,18,20,.04);   /* table head strip */
  --xmas-rail: rgba(17,18,20,.16);        /* scrollbar thumb */
}
.dark {
  --xmas-canvas: #0e0e10;
  --xmas-work: #161619;
  --xmas-card-shadow: 0 1px 2px rgba(0,0,0,.5), 0 14px 34px -22px rgba(0,0,0,.95);
  --xmas-head-tint: rgba(255,255,255,.045);
  --xmas-rail: rgba(255,255,255,.18);
}

/* ------------------------------------------------------------ the sheet */
/* The admin used to run edge to edge, so every page was a white rectangle
   bounded by the browser window. Now the desk shows around it and the app is
   one object on that desk: rounded, bordered, lifted. The root shell is
   matched on the four utility classes it has carried since Medusa 2 —
   "relative h-screen overflow-hidden lg:flex-row" — which is distinctive
   enough not to catch anything else, and harmless if it ever changes. */
div.relative[class*="h-screen"][class*="overflow-hidden"][class*="lg:flex-row"] {
  background-color: var(--bg-base) !important;
  border: 1px solid var(--border-base) !important;
  border-radius: var(--xmas-app-radius) !important;
  box-shadow: var(--xmas-card-shadow) !important;
  margin: 14px !important;
  width: calc(100% - 28px) !important;
  height: calc(100dvh - 28px) !important;
}

/* The work surface. The sheet was white and the cards on it were white too,
   so a page of one big card read as a plain page with a line around it —
   nothing separated the thing you work in from the thing it sits on. The rail
   keeps the sheet's own white; everything to the right of it is a shade
   warmer, and every card now reads as a card. */
div.relative[class*="h-screen"][class*="overflow-hidden"][class*="lg:flex-row"] > div[class*="overflow-auto"] {
  background-color: var(--xmas-work) !important;
}
/* The sidebar column and the content column are both "h-screen" too, so they
   would hang 16px past the sheet they now live inside. The sidebar's own
   column sits one level down, inside a wrapper div with no classes at all —
   so that wrapper has to be told its height first, or the column resolves
   100% against a box that is only as tall as its content and the rail stops
   under the last menu row with the desk showing below it. */
/* Desktop only. Below lg the shell stacks, and the wrapper holds nothing but
   a hidden sidebar — giving it a height there pushed the whole page down by a
   full screen before the first heading. */
/* ONLY the unclassed wrapper. Never a bare "> div".
   The shell's FIRST child is Medusa's loading bar — "fixed inset-x-0 top-0
   z-50 h-1" — and a bare "> div" caught it: a 4px hairline became a
   full-height, full-width, transparent sheet at z-50 over the entire app, and
   every click in the admin landed on it instead of the page. Nothing looked
   wrong, because the bar paints nothing when it is not loading. Desktop only,
   so the login page and every phone test passed while the owner could not
   click a single row. ":not([class])" matches the wrapper at shell.tsx:31,
   which carries no class at all, and can never match a styled element again;
   ":not(.fixed)" keeps the second selector off anything pinned to the
   viewport. If Medusa ever gives that wrapper a class, this rule stops
   applying and the sidebar rail comes up short — a cosmetic failure, which is
   the direction this rule is allowed to fail in. */
@media (min-width: 1024px) {
  div.relative[class*="h-screen"][class*="overflow-hidden"][class*="lg:flex-row"] > div:not([class]),
  div.relative[class*="h-screen"][class*="overflow-hidden"][class*="lg:flex-row"] div[class*="h-screen"]:not(.fixed) {
    height: 100% !important;
  }
}
body { background-color: var(--xmas-canvas) !important; }

/* On a phone the desk is wasted width: the app goes back to filling it. */
@media (max-width: 1023px) {
  div.relative[class*="h-screen"][class*="overflow-hidden"][class*="lg:flex-row"] {
    margin: 0 !important;
    width: 100% !important;
    height: 100dvh !important;
    border: 0 !important;
    border-radius: 0 !important;
    box-shadow: none !important;
  }
}

/* The sidebar rail: tinted, and rounded on the outside to follow the sheet. */
div[class*="w-[220px]"][class*="border-e"] > aside {
  background-color: var(--bg-base) !important;
  border-start-start-radius: var(--xmas-app-radius) !important;
  border-end-start-radius: var(--xmas-app-radius) !important;
}
/* Medusa paints the rail's sticky header and footer bg-ui-bg-subtle, which
   striped the rail once the rail itself turned white. */
div[class*="w-[220px]"][class*="border-e"] aside div[class*="sticky"] {
  background-color: transparent !important;
}
/* Menu rows as pills, so the active one is the same shape filled in rather
   than a different shape altogether. */
nav a[href^="/app"] { border-radius: 9999px !important; }

/* The topbar carried a full-width rule under it, which cut the sheet in two
   right below its rounded top. The breadcrumb reads fine without it. */
div.relative[class*="h-screen"][class*="overflow-hidden"][class*="lg:flex-row"] > div[class*="h-screen"] > div[class*="grid-cols-2"] {
  border-bottom-color: transparent !important;
}

/* The page you are on, as a filled pill rather than a tinted row. It is the
   one piece of colour in the rail, so it should read at a glance. */
nav a[aria-current="page"] {
  color: #fff !important;
  background-image: linear-gradient(135deg, #FF8A3D 0%, #E8550A 100%) !important;
  box-shadow: 0 8px 18px -10px rgba(232, 85, 10, .95) !important;
  border-radius: 9999px !important;
}
nav a[aria-current="page"] svg,
nav a[aria-current="page"] * { color: #fff !important; }

/* ---------------------------------------------------------------- cards */
/* Every card in the admin — ours and Medusa's — is the same object: a
   hairline, a generous radius and a shadow that reads as height rather than
   as a grey edge. Matched on the exact class token, so the "hover:" variant
   of the same name is left to fire on hover as it was written to. */
.shadow-elevation-card-rest {
  border-radius: var(--xmas-card-radius) !important;
  box-shadow: var(--xmas-card-shadow) !important;
  border: 1px solid var(--border-base) !important;
}

/* --------------------------------------------------------------- shapes */
/* Buttons become pills. Comboboxes and tabs keep their corners: a full-width
   select rounded to a pill reads as a button and invites a click, and a tab
   strip of pills loses the joined edge that makes it a strip. */
button[class*="rounded-md"]:not([role="tab"]):not([role="combobox"]) {
  border-radius: 9999px !important;
}
input[class*="rounded-md"],
textarea[class*="rounded-md"],
select[class*="rounded-md"],
[role="combobox"][class*="rounded-md"] {
  border-radius: 12px !important;
}

/* The table head as a tinted strip with rounded ends, instead of a row
   fenced in by two full-width rules. The tint sits on the cells rather than
   the row so the corners actually round. */
table thead { border-top: 0 !important; border-bottom: 0 !important; }
table thead tr { background-color: transparent !important; }
table thead th { background-color: var(--xmas-head-tint) !important; }
table thead th:first-child {
  border-start-start-radius: 10px !important;
  border-end-start-radius: 10px !important;
}
table thead th:last-child {
  border-start-end-radius: 10px !important;
  border-end-end-radius: 10px !important;
}

/* Scrollbars, so a panel that scrolls sideways says so quietly. */
*::-webkit-scrollbar { width: 10px; height: 10px; }
*::-webkit-scrollbar-track { background: transparent; }
*::-webkit-scrollbar-thumb {
  background: var(--xmas-rail);
  border-radius: 9999px;
  border: 3px solid transparent;
  background-clip: content-box;
}
`;

const BRAND_CSS = `
:root {
  --fg-interactive: rgba(255, 106, 26, 1) !important;        /* #FF6A1A */
  --fg-interactive-hover: rgba(232, 85, 10, 1) !important;   /* #E8550A */
  --bg-interactive: rgba(232, 85, 10, 1) !important;
  --border-interactive: rgba(232, 85, 10, 1) !important;
}
/* Login page: hide Medusa's default logo + "Welcome to Medusa" heading/subtitle
   (the first two children of the max-w-[280px] login column) so the X-MAS sign-in
   header renders as the hero. Best-effort — a no-op if Medusa changes the markup. */
[class*="min-h-dvh"] [class*="max-w-[280px]"] > :first-child,
[class*="min-h-dvh"] [class*="max-w-[280px]"] > :nth-child(2) {
  display: none !important;
}
/* Promotions and Campaigns out of the sidebar. The shop has no discount codes:
   the only promotions here are the bonus-point coupons the loyalty module mints
   for itself and the delivery rules the Хүргэлт page owns, so the menu does not
   offer a page for hand-editing them. The group is one NavItem div holding the
   link and its nested Campaigns list, so hiding that div takes both; the bare
   anchor rules are the fallback where :has() is unavailable, and the whole
   thing no-ops if Medusa changes the markup. promotions-closed.tsx turns the
   pages themselves away. */
nav div.px-3:has(> div > a[href="/app/promotions"]),
nav div.px-3:has(> div > div > a[href="/app/promotions"]) {
  display: none !important;
}
nav li:has(> div > a[href="/app/campaigns"]),
nav a[href="/app/promotions"],
nav a[href="/app/campaigns"] {
  display: none !important;
}
/* "Сунгалтууд" — Medusa captions the extension routes and hangs a collapse
   chevron on them. Every page under that caption is one this shop had built
   for it, so the word tells the owner nothing except that a programmer put
   them there, and the chevron offers to hide half the menu by accident. The
   dashed rule above it stays: it still marks where Medusa's pages end and
   ours begin. The rows themselves are untouched; only the caption goes.
   sidebar-groups.tsx tried to do this in script and could not — it matched
   the caption's English text, and the admin has been in Mongolian since. */
div[class*="w-[220px]"][class*="border-e"] aside div.px-4:has(> button[data-state]),
div[class*="w-[220px]"][class*="border-e"] aside div.px-4 > button[data-state] {
  display: none !important;
}

/* Medusa's own Захиалгууд leaves the menu — routes/sales/page.tsx is the
   shop's own order list now, and two rows with the same name is worse than
   either. Only the sidebar row goes: /app/orders/:id is still where an order
   is fulfilled, returned and refunded, and the new list links straight to it,
   so that page must stay reachable. */
nav div.px-3:has(> div > a[href="/app/orders"]),
nav a[href="/app/orders"] {
  display: none !important;
}

/* And Medusa's Бүтээгдэхүүнүүд, for the same reason: Бараа
   lists and searches the catalogue now, and its rows open the shop's own
   product page. Only the sidebar row goes — /app/products/:id still holds the
   parts this shop does not edit weekly (options, new variants), and the
   product page links there by name. */
nav div.px-3:has(> div > a[href="/app/products"]),
nav a[href="/app/products"] {
  display: none !important;
}

/* Drafts. The draft-order plugin adds its own row under Захиалгууд — in
   English, and for a way of writing an order by hand that nobody here uses:
   a till sale goes through Касс and an online one through the shop. The
   page still answers at /app/draft-orders. */
nav li:has(> div > a[href="/app/draft-orders"]),
nav div.px-3:has(> div > a[href="/app/draft-orders"]),
nav a[href="/app/draft-orders"] {
  display: none !important;
}

/* The machinery, out of the menu.
   Medusa ships a sidebar for every shop it could ever run: stock pools and
   reservations, price lists, sales channels, regions, tax regions, workflow
   runs, API keys. This shop keeps no stock figures (every variant was imported
   with manage_inventory off, and Үнэ, нөөц sets the exceptions), sells in one
   currency to one country through one channel, and has no second system to
   hand a key to. So those pages described work nobody here does, in words
   nobody here uses, above the pages that get opened every morning.
   None of it is deleted: each still answers at its own address, and taking an
   entry out of a list is all that happens below.
   Rows come in three shapes, so each is matched: a group with nested children
   is one div.px-3, a nested child is an li, and the bare anchor rules cover a
   flat row and stand in where :has() is unavailable. Every rule no-ops if
   Medusa changes its markup. */
nav div.px-3:has(> div > a[href="/app/inventory"]),
nav div.px-3:has(> div > div > a[href="/app/inventory"]),
nav div.px-3:has(> div > a[href="/app/customers"]),
nav div.px-3:has(> div > div > a[href="/app/customers"]),
nav div.px-3:has(> div > a[href="/app/price-lists"]),
nav div.px-3:has(> div > div > a[href="/app/price-lists"]) {
  display: none !important;
}
nav li:has(> div > a[href="/app/reservations"]),
nav li:has(> div > a[href="/app/customer-groups"]),
nav li:has(> div > a[href="/app/collections"]),
nav li:has(> div > a[href="/app/product-options"]),
nav a[href="/app/inventory"],
nav a[href="/app/reservations"],
nav a[href="/app/customers"],
nav a[href="/app/customer-groups"],
nav a[href="/app/price-lists"],
nav a[href="/app/collections"],
nav a[href="/app/product-options"] {
  display: none !important;
}
/* The same inside Settings, whose own list is the longest in the admin. Store,
   Хэрэглэгчид, Байршил, Буцаалтын шалтгаан and the profile stay; the rest is
   for whoever wired the shop up, and they can reach it by address. */
li:has(> a[href="/app/settings/sales-channels"]),
li:has(> a[href="/app/settings/regions"]),
li:has(> a[href="/app/settings/tax-regions"]),
li:has(> a[href="/app/settings/workflows"]),
li:has(> a[href="/app/settings/publishable-api-keys"]),
li:has(> a[href="/app/settings/secret-api-keys"]),
li:has(> a[href="/app/settings/product-types"]),
li:has(> a[href="/app/settings/product-tags"]),
li:has(> a[href="/app/settings/translations"]),
a[href="/app/settings/sales-channels"],
a[href="/app/settings/regions"],
a[href="/app/settings/tax-regions"],
a[href="/app/settings/workflows"],
a[href="/app/settings/publishable-api-keys"],
a[href="/app/settings/secret-api-keys"],
a[href="/app/settings/product-types"],
a[href="/app/settings/product-tags"],
a[href="/app/settings/translations"] {
  display: none !important;
}
/* Sidebar store badge → X-MAS sun mark. Targets the store-header button's first
   (24px avatar) cell via its distinctive arbitrary grid template. Best-effort:
   if Medusa changes this structure the rule simply no-ops. A white sun sits over
   the warm gradient; the gradient alone still brands the badge if the SVG fails. */
[class*="1fr_15px"] > :first-child > * {
  background-image:
    url("data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%2024%2024'%20fill='none'%20stroke='%23fff'%20stroke-width='2.2'%20stroke-linecap='round'%3E%3Ccircle%20cx='12'%20cy='12'%20r='4.2'%20fill='%23fff'/%3E%3Cpath%20d='M12%203v2M12%2019v2M5%205l1.5%201.5M17.5%2017.5L19%2019M3%2012h2M19%2012h2M5%2019l1.5-1.5M17.5%206.5L19%205'/%3E%3C/svg%3E"),
    linear-gradient(135deg, #FF8A3D 0%, #E8550A 100%) !important;
  background-size: 66% 66%, cover !important;
  background-position: center, center !important;
  background-repeat: no-repeat, no-repeat !important;
  border-radius: 6px !important;
  color: transparent !important;
}
`;

/** Inject the theme once per document. Safe to call from anywhere, any number
 *  of times — the second call finds the <style> already there and returns. */
export function ensureBrandTheme() {
  const ID = "xmas-admin-theme";
  if (typeof document === "undefined" || document.getElementById(ID)) return;
  const style = document.createElement("style");
  style.id = ID;
  style.textContent = DESIGN_CSS + BRAND_CSS;
  document.head.appendChild(style);
}
