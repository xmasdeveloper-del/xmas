import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { mergeOptional } from "../../../../lib/graph";
import { payStateOf } from "../../../../lib/payment";

/**
 * One order, whole, for the shop's own detail page.
 *
 * The list endpoint next door answers "which orders are there". This one
 * answers "what happened to this one", which is a different question and a
 * heavier one: the lines with their pictures, the money broken into its
 * parts, every payment, every parcel, the address, and the till's own record
 * of who rang it up.
 *
 * It keeps both habits of the list, and for the same reasons:
 *
 *  - the base query asks only for the order's own columns, and every relation
 *    is fetched separately by id, so a relation that will not resolve costs a
 *    section of the page rather than the page;
 *
 *  - paid and shipped are read from payment_collections and fulfillments, via
 *    lib/payment, never from the computed status fields.
 *
 * Where a relation did not load, the key is null rather than empty. The page
 * reads that as "could not be read" and says so, instead of drawing an empty
 * box that looks like a settled fact — an order whose payments failed to load
 * must never be presented as an order nobody paid for.
 */

const str = (v: unknown) => String(v ?? "").trim();
const int = (v: unknown) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? n : 0;
};

type Ship = "pending" | "packed" | "shipped" | "delivered";

function shipState(fuls: any[]): Ship {
  const live = fuls.filter((f) => !f?.canceled_at);
  if (!live.length) return "pending";
  if (live.some((f) => f?.delivered_at)) return "delivered";
  if (live.some((f) => f?.shipped_at)) return "shipped";
  return "packed";
}

/** A line as the counter would read it aloud. */
function lineOf(it: any) {
  const variant = str(it?.variant_title);
  return {
    id: str(it?.id),
    title: str(it?.product_title) || str(it?.title) || "—",
    // Medusa repeats the product name in `title` when there are no options;
    // showing "Nike Air — Nike Air" helps nobody.
    variant: variant && variant.toLowerCase() !== "default variant" ? variant : "",
    sku: str(it?.variant_sku),
    thumbnail: str(it?.thumbnail),
    quantity: int(it?.quantity),
    unit_price: int(it?.unit_price),
    total: int(it?.total),
  };
}

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  const id = str(req.params.id);

  if (!id) {
    res.status(400).json({ message: "Захиалгын дугаар алга" });
    return;
  }

  const { data } = await query.graph({
    entity: "order",
    fields: [
      "id", "display_id", "created_at", "updated_at", "canceled_at",
      "email", "status", "currency_code", "metadata",
      "items.id", "items.title", "items.product_title", "items.variant_title",
      "items.variant_sku", "items.thumbnail", "items.quantity",
      "items.unit_price", "items.total",
    ],
    filters: { id } as any,
  });

  const base = (Array.isArray(data) ? data : [])[0];
  if (!base) {
    res.status(404).json({ message: "Ийм захиалга олдсонгүй" });
    return;
  }

  const [full] = await mergeOptional(req.scope, "order", [base] as any[], [
    {
      // The money. Without items.detail.quantity every figure computes to
      // zero — the trap the list fell into once and must never fall into
      // again, least of all on the page that shows one order's whole bill.
      fields: [
        "total", "subtotal", "item_total", "shipping_total", "discount_total",
        "tax_total", "refunded_total", "items.detail.quantity",
      ],
      keys: ["total", "subtotal", "item_total", "shipping_total", "discount_total", "tax_total", "refunded_total"],
    },
    {
      fields: [
        "shipping_address.first_name", "shipping_address.last_name",
        "shipping_address.phone", "shipping_address.address_1",
        "shipping_address.address_2", "shipping_address.city",
        "shipping_address.province", "shipping_address.postal_code",
        "shipping_address.country_code",
      ],
      keys: ["shipping_address"],
    },
    {
      fields: ["customer.id", "customer.first_name", "customer.last_name", "customer.email", "customer.phone"],
      keys: ["customer"],
    },
    {
      fields: [
        "payment_collections.id", "payment_collections.status",
        "payment_collections.amount", "payment_collections.captured_amount",
        "payment_collections.refunded_amount",
        "payment_collections.payments.id", "payment_collections.payments.amount",
        "payment_collections.payments.provider_id",
        "payment_collections.payments.captured_at",
      ],
      keys: ["payment_collections"],
    },
    {
      fields: [
        "fulfillments.id", "fulfillments.packed_at", "fulfillments.shipped_at",
        "fulfillments.delivered_at", "fulfillments.canceled_at",
        "fulfillments.labels.tracking_number", "fulfillments.labels.tracking_url",
      ],
      keys: ["fulfillments"],
    },
    { fields: ["shipping_methods.name", "shipping_methods.amount"], keys: ["shipping_methods"] },
  ]);

  const o: any = full;
  const meta = (o?.metadata || {}) as Record<string, any>;

  const payLoaded = Array.isArray(o?.payment_collections);
  const shipLoaded = Array.isArray(o?.fulfillments);
  const fuls: any[] = shipLoaded ? o.fulfillments : [];

  const a = o?.shipping_address || {};
  const c = o?.customer || {};

  const addressName = [str(a.first_name), str(a.last_name)].filter(Boolean).join(" ");
  const customerName = [str(c.first_name), str(c.last_name)].filter(Boolean).join(" ");

  const refunded = int(o?.refunded_total);
  const total = int(o?.total);

  res.json({
    order: {
      id: str(o.id),
      display_id: o.display_id,
      created_at: o.created_at,
      updated_at: o.updated_at,
      status: str(o.status),
      cancelled: str(o.status) === "canceled" || !!o.canceled_at,
      currency_code: str(o.currency_code) || "mnt",

      // The till's own record. A walk-in sale has no account and no address,
      // and saying so plainly is better than showing blank boxes.
      offline: !!meta.offline,
      till: meta.offline
        ? {
            payment_method: str(meta.payment_method) || "cash",
            customer_name: str(meta.customer_name),
            recorded_by: str(meta.recorded_by),
          }
        : null,

      pay: payLoaded ? payStateOf(o.payment_collections) : null,
      ship: shipLoaded ? shipState(fuls) : null,

      customer: {
        id: str(c.id),
        name: customerName || addressName || str(meta.customer_name),
        email: /^offline@/i.test(str(o.email)) ? "" : (str(o.email) || str(c.email)),
        phone: str(a.phone) || str(c.phone),
        guest: !str(c.id),
      },

      address: o?.shipping_address
        ? {
            name: addressName,
            phone: str(a.phone),
            line1: str(a.address_1),
            line2: str(a.address_2),
            city: str(a.city),
            province: str(a.province),
            postal_code: str(a.postal_code),
            country_code: str(a.country_code),
          }
        : null,

      items: (Array.isArray(o?.items) ? o.items : []).map(lineOf),

      totals: {
        items: int(o?.item_total) || int(o?.subtotal),
        shipping: int(o?.shipping_total),
        discount: int(o?.discount_total),
        tax: int(o?.tax_total),
        refunded,
        total,
        // What the shop actually keeps once refunds are taken off.
        net: Math.max(0, total - refunded),
      },

      payments: payLoaded
        ? o.payment_collections.map((pc: any) => ({
            id: str(pc?.id),
            status: str(pc?.status),
            amount: int(pc?.amount),
            captured: int(pc?.captured_amount),
            refunded: int(pc?.refunded_amount),
            entries: (Array.isArray(pc?.payments) ? pc.payments : []).map((p: any) => ({
              id: str(p?.id),
              amount: int(p?.amount),
              // The gateway's own name, e.g. pp_botxon_botxon. Shown so the
              // owner can tell a QPay payment from one rung up at the till.
              provider: str(p?.provider_id),
              captured_at: p?.captured_at || null,
            })),
          }))
        : null,

      parcels: shipLoaded
        ? fuls.map((f: any) => ({
            id: str(f?.id),
            packed_at: f?.packed_at || null,
            shipped_at: f?.shipped_at || null,
            delivered_at: f?.delivered_at || null,
            cancelled: !!f?.canceled_at,
            tracking: (Array.isArray(f?.labels) ? f.labels : [])
              .map((l: any) => ({ number: str(l?.tracking_number), url: str(l?.tracking_url) }))
              .filter((t: any) => t.number),
          }))
        : null,

      shipping_methods: Array.isArray(o?.shipping_methods)
        ? o.shipping_methods.map((m: any) => ({ name: str(m?.name), amount: int(m?.amount) }))
        : null,
    },
  });
}
