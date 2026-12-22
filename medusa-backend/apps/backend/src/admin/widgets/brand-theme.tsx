import { defineWidgetConfig } from "@medusajs/admin-sdk";
import { useEffect } from "react";

/**
 * X-MAS brand theme for the Medusa admin. Medusa's built-in accent is blue
 * (--fg/bg/border-interactive = rgba(59,130,246)); this recolors it to X-MAS's
 * warm accent so links, focus rings, active nav items and selected states match
 * the storefront brand. Injected as a single <style> in <head> (persists across
 * client-side navigation), and mounted on the same broad zones as the language
 * toggle — including `login.before`, so branding shows from the login screen on.
 *
 * `!important` on the custom-property declarations makes this :root block win in
 * both light and dark mode without having to duplicate the .dark selector.
 */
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
/* Active sidebar nav item → X-MAS orange accent. React Router's NavLink sets
   aria-current="page" on the active link, so this reliably tints the active
   route's label + icon warm and adds a soft orange rail, without depending on
   Medusa's (minified) active class names. Best-effort: no-op if absent. */
nav a[aria-current="page"] {
  color: var(--fg-interactive) !important;
  background-image: linear-gradient(rgba(232,85,10,.08), rgba(232,85,10,.08)) !important;
  box-shadow: inset 2px 0 0 0 var(--fg-interactive) !important;
}
nav a[aria-current="page"] svg {
  color: var(--fg-interactive) !important;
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

const BrandTheme = () => {
  useEffect(() => {
    const ID = "xmas-brand-theme";
    if (typeof document === "undefined" || document.getElementById(ID)) return;
    const style = document.createElement("style");
    style.id = ID;
    style.textContent = BRAND_CSS;
    document.head.appendChild(style);
  }, []);
  return null;
};

export const config = defineWidgetConfig({
  zone: [
    "login.before",
    "order.list.before",
    "product.list.before",
    "customer.list.before",
    "inventory_item.list.before",
    "promotion.list.before",
    "price_list.list.before",
    "customer_group.list.before",
    "product_collection.list.before",
    "product_category.list.before",
    "campaign.list.before",
    "reservation.list.before",
    "user.list.before",
    "sales_channel.list.before",
    "region.list.before",
    "tax.list.before",
    "return_reason.list.before",
  ],
});

export default BrandTheme;
