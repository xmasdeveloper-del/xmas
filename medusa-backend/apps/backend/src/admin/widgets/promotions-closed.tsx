import { defineWidgetConfig } from "@medusajs/admin-sdk";
import { useEffect } from "react";

/**
 * Medusa's own Promotions and Campaigns pages, closed off.
 *
 * The shop runs no discount codes. The only promotions in this database are
 * machinery: the single-use bonus-point coupons the loyalty module mints
 * behind the scenes (XP######), and any delivery rule, which the Хүргэлт page
 * owns. None of them is something to hand-edit — a promotion edited here
 * detaches from the points ledger that paid for it, and the ledger is what the
 * customer's balance is computed from.
 *
 * brand-theme.tsx takes the pair out of the sidebar. Hiding a menu entry is
 * not a control, though: the pages keep their URLs and Medusa binds G-then-M
 * and G-then-K to them. So this sits on all four zones and sends the browser
 * back to the orders page, which makes the hiding real for a typed address and
 * a keyboard shortcut alike.
 *
 * replace(), not href: it leaves no history entry, so Back does not land the
 * owner straight back on the page they were just bounced off.
 */
const PromotionsClosed = () => {
  useEffect(() => {
    if (typeof window === "undefined") return;
    window.location.replace("/app/orders");
  }, []);
  return null;
};

export const config = defineWidgetConfig({
  zone: [
    "promotion.list.before",
    "promotion.details.before",
    "campaign.list.before",
    "campaign.details.before",
  ],
});

export default PromotionsClosed;
