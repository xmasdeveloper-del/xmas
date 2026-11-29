import { ExecArgs } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import { createPromotionsWorkflow } from "@medusajs/medusa/core-flows";

// X-MAS percentage codes. The shop no longer advertises discount codes — bonus
// points are what a shopper takes off an order — so these exist only for the
// odd one-off campaign the owner runs from Medusa's own Promotions screen.
// There is deliberately no free-shipping promo: delivery is always charged, at
// the fee set on the admin's Хүргэлт page.
const PROMOS = [
  {
    code: "XMAS10",
    type: "standard" as const,
    status: "active" as const,
    application_method: { type: "percentage" as const, target_type: "order" as const, allocation: "across" as const, value: 10 },
  },
  {
    code: "XMAS20",
    type: "standard" as const,
    status: "active" as const,
    application_method: { type: "percentage" as const, target_type: "order" as const, allocation: "across" as const, value: 20 },
  },
];

export default async function seedPromotions({ container }: ExecArgs) {
  const logger = container.resolve("logger");
  const promotionModule = container.resolve(Modules.PROMOTION);

  const existing = await promotionModule.listPromotions({ code: PROMOS.map(p => p.code) });
  const have = new Set(existing.map(p => p.code));
  const toCreate = PROMOS.filter(p => !have.has(p.code));

  if (!toCreate.length) {
    logger.info(`Promotions already present: ${PROMOS.map(p => p.code).join(", ")}`);
    return;
  }

  await createPromotionsWorkflow(container).run({ input: { promotionsData: toCreate } });
  logger.info(`Created promotions: ${toCreate.map(p => p.code).join(", ")}`);
}
