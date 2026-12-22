import { defineWidgetConfig } from "@medusajs/admin-sdk";
import { useEffect } from "react";
import { ensureBrandTheme } from "../lib/theme";

/**
 * Puts the X-MAS admin theme on Medusa's own pages. The stylesheet itself
 * lives in lib/theme.ts — every custom route injects it too, through
 * PageHeader, so the look does not depend on which page was opened first.
 *
 * The zone list is broad on purpose: a widget only mounts on the pages it
 * names, and the <style> it appends then persists across client-side
 * navigation, so one visit to any list page covers the rest of the session.
 */
const BrandTheme = () => {
  useEffect(() => { ensureBrandTheme(); }, []);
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
