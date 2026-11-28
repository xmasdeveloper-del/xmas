import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { loyaltySettings } from "../../../../lib/loyalty";

/**
 * GET /store/loyalty/settings — the rules of the points scheme, for anyone.
 *
 * Public on purpose: the shop advertises "+2,500 оноо" under a price to a
 * visitor who has not signed in yet, which is the whole point of the scheme.
 * It carries no one's balance — only the published rules.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const s = await loyaltySettings(req.scope);
  res.json({
    enabled: s.enabled,
    earnPercent: s.earnPercent,
    pointValue: s.pointValue,
    minRedeem: s.minRedeem,
  });
}
