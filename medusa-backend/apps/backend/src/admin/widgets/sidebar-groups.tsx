import { defineWidgetConfig } from "@medusajs/admin-sdk";
import { useEffect } from "react";
import { ensureSidebarOrder } from "../lib/sidebar-order";

/**
 * The ordering itself moved to lib/sidebar-order.ts, which <Page> calls, so
 * the menu is ordered on every page of ours rather than only on Medusa's list
 * pages — all of which are hidden from the menu, which is why the order used
 * to apply on none of them. This widget stays so Medusa's own pages order too.
 */
const SidebarGroups = () => {
  useEffect(() => { ensureSidebarOrder(); }, []);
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
