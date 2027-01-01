import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { updateShippingOptionsWorkflow } from "@medusajs/core-flows";
import { mergeOptional } from "../../../lib/graph";
import { audit } from "../../../lib/audit";

/**
 * The delivery fee, read and written without Medusa's field set.
 *
 * The Хүргэлт page used to call GET /admin/shipping-options directly, and the
 * owner's screenshot of it said, in English, "An unknown error occurred".
 *
 * That endpoint is three lines long and does nothing but hand Medusa's default
 * field list to the remote query:
 *
 *   id, name, price_type, data, provider_id, metadata, created_at, updated_at,
 *   *rules, *type, *prices, *prices.price_rules, *service_zone,
 *   *shipping_profile, *provider
 *
 * Fifteen entries, of which this shop's page uses three — the id, the name and
 * the MNT price. Seven of them are relations, and a relation that will not
 * resolve throws out of the whole query, so any one of service_zone, profile,
 * provider, type, rules or the price rules takes down a page whose entire job
 * is to hold one number. Medusa's own write path refetches with the same list
 * afterwards, so even a save that worked would have reported a failure.
 *
 * I could not reproduce the exception: the shop's database is not reachable
 * from here, so which of those relations is at fault is unproven. What is
 * certain is that the page was asking for twelve things it never reads, and
 * could only ever have been as reliable as the least reliable of them. So it
 * asks for what it uses, through the house helper that treats a relation as
 * optional by design: a column that will not load leaves its key absent
 * instead of throwing, and the page says so in Mongolian.
 */

const CURRENCY = "mnt";

type Price = { id: string; currency_code: string; amount: number };
type Option = { id: string; name: string; price_type: string; prices: Price[] };

const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

/** Shipping options with their prices, and nothing else. */
async function readOptions(scope: MedusaRequest["scope"]): Promise<{ options: Option[]; pricesLoaded: boolean }> {
  const query = scope.resolve(ContainerRegistrationKeys.QUERY);

  // The option's own columns. No relation in this call, so it cannot throw on
  // one.
  const { data } = await query.graph({
    entity: "shipping_option",
    fields: ["id", "name", "price_type"],
    pagination: { take: 50, skip: 0 },
  });
  const rows: any[] = Array.isArray(data) ? data : [];
  if (!rows.length) return { options: [], pricesLoaded: true };

  // The prices, asked for separately and allowed to fail.
  const withPrices = await mergeOptional(scope, "shipping_option", rows as any[], [
    { fields: ["prices.id", "prices.currency_code", "prices.amount"], keys: ["prices"] },
  ]);

  const pricesLoaded = withPrices.some((o: any) => Array.isArray(o?.prices));

  return {
    pricesLoaded,
    options: withPrices.map((o: any) => ({
      id: str(o?.id),
      name: str(o?.name),
      price_type: str(o?.price_type),
      prices: (Array.isArray(o?.prices) ? o.prices : []).map((p: any) => ({
        id: str(p?.id),
        currency_code: str(p?.currency_code),
        amount: num(p?.amount),
      })),
    })),
  };
}

const mnt = (o: Option) => o.prices.find((p) => p.currency_code.toLowerCase() === CURRENCY);

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { options, pricesLoaded } = await readOptions(req.scope);

  // The first option is the one a cart lands on, so its price is the fee the
  // page should open with. null means "the prices did not load" — never 0,
  // which would read as free delivery.
  const current = options.map(mnt).find(Boolean);

  res.json({
    options,
    fee: pricesLoaded ? (current ? Math.round(current.amount) : 0) : null,
    currency: CURRENCY,
  });
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as { fee?: unknown };
  const fee = Math.round(Number(body.fee));
  if (!Number.isFinite(fee) || fee < 0) {
    res.status(400).json({ message: "Төлбөр буруу байна." });
    return;
  }

  const { options } = await readOptions(req.scope);
  if (!options.length) {
    res.status(409).json({ message: "Хүргэлтийн хувилбар байхгүй байна." });
    return;
  }

  // Every option carries the same fee: this shop has one delivery.
  const input = options.map((o) => {
    const p = mnt(o);
    return {
      id: o.id,
      price_type: "flat" as const,
      prices: [p ? { id: p.id, amount: fee } : { currency_code: CURRENCY, amount: fee }],
    };
  });

  await updateShippingOptionsWorkflow(req.scope).run({ input: input as any });

  await audit(
    req.scope,
    {
      actor_id: (req as any).auth_context?.actor_id || null,
      action: "delivery.fee",
      target: `${options.length} shipping options`,
      meta: { fee },
    },
    Date.now(),
  );

  // Read back our way, not Medusa's — the refetch its own route does here uses
  // the same fifteen fields that broke the page in the first place.
  const after = await readOptions(req.scope);
  res.json({ options: after.options, fee, currency: CURRENCY });
}
