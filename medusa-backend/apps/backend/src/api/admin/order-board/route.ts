import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { mergeOptional } from "../../../lib/graph";
import { orderRevenue } from "../../../lib/money";
import { payStateOf } from "../../../lib/payment";

/**
 * The orders list, shaped for the shop's own Захиалгууд page.
 *
 * Medusa has its own order list and its own endpoint. This one exists because
 * the page that reads it is ours: it answers in the words the owner uses, it
 * counts the things the owner counts, and it will not change shape under us
 * the next time Medusa redraws its dashboard.
 *
 * Two habits here are copied from the fulfillment queue, which has been
 * answering correctly about these same orders for a while, and neither is
 * decoration:
 *
 *  - The base query asks only for columns the order itself carries. Every
 *    relation — the address, the customer, the payments, the parcels, and the
 *    computed money — is fetched separately by id, so a relation that will not
 *    resolve returns a thinner row instead of failing the whole page.
 *
 *  - Paid and shipped are read from payment_collections and fulfillments, not
 *    from order.payment_status / order.fulfillment_status. Those are computed
 *    and nothing else in this codebase trusts them.
 *
 * The window is deliberate too: orders are read in one recent block and then
 * filtered and paged in memory, the way the day-close and the sales report do,
 * because the tabs ask questions no database filter here can answer. A shop
 * this size is nowhere near the ceiling; if it ever is, WINDOW is the one
 * number to raise, and the answer says plainly when the window was filled.
 */
const WINDOW = 1000;
const TABS = ["all", "unpaid", "unfulfilled", "delivered", "cancelled"] as const;
type Tab = (typeof TABS)[number];
type Ship = "pending" | "packed" | "shipped" | "delivered";

const str = (v: unknown) => String(v ?? "").trim();
const num = (v: unknown, fallback: number) => {
  const n = Math.round(Number(str(v)));
  return Number.isFinite(n) ? n : fallback;
};

/** Read from the payment collections themselves — lib/payment knows which
 *  status words Medusa actually uses, which is not the set this file first
 *  guessed at. */
const payState = (o: any) => payStateOf(o?.payment_collections);

function isCancelled(o: any): boolean {
  return str(o?.status) === "canceled" || !!o?.canceled_at;
}

/** Where the goods are, from the parcels. A cancelled parcel is not a parcel. */
function shipState(o: any): Ship {
  const fuls: any[] = (Array.isArray(o?.fulfillments) ? o.fulfillments : []).filter((f: any) => !f?.canceled_at);
  if (!fuls.length) return "pending";
  if (fuls.some((f) => f?.delivered_at)) return "delivered";
  if (fuls.some((f) => f?.shipped_at)) return "shipped";
  return "packed";
}

/** Did the payments actually load? A relation that would not resolve leaves
 *  the key absent; an order that genuinely has no payment leaves it an empty
 *  array. The difference matters: the first must not be reported as unpaid. */
const paidKnown = (o: any) => Array.isArray(o?.payment_collections);
const shipKnown = (o: any) => Array.isArray(o?.fulfillments);

function inTab(o: any, tab: Tab): boolean {
  if (tab === "all") return true;
  if (tab === "cancelled") return isCancelled(o);
  if (isCancelled(o)) return false;
  switch (tab) {
    // An order we cannot speak about is not counted into a tab that would be
    // a claim about it.
    // Not settled in full. An authorised or part-paid order belongs here too:
    // the shop is still owed something on it.
    case "unpaid": return paidKnown(o) && payState(o) !== "paid";
    case "unfulfilled": { if (!shipKnown(o)) return false; const s = shipState(o); return s === "pending" || s === "packed"; }
    case "delivered": return shipKnown(o) && shipState(o) === "delivered";
    default: return true;
  }
}

/** The customer as a person, not as an id. An order carries a name in more
 *  than one place: a till sale has no account, and a guest checkout often has
 *  a name only on the address. */
function personOf(o: any): { name: string; phone: string; email: string } {
  const c = o?.customer || {};
  const a = o?.shipping_address || {};
  const name =
    [str(c.first_name), str(c.last_name)].filter(Boolean).join(" ") ||
    [str(a.first_name), str(a.last_name)].filter(Boolean).join(" ") ||
    str(c.company_name) || "";
  return {
    name,
    phone: str(a.phone) || str(c.phone) || "",
    // The till stamps a placeholder address on every walk-in sale. Printing
    // it as the shopper's contact is noise on every row of the list.
    email: /^offline@/i.test(str(o?.email)) ? "" : (str(o?.email) || str(c.email) || ""),
  };
}

function itemCount(o: any): number {
  const items: any[] = Array.isArray(o?.items) ? o.items : [];
  return items.reduce((n, it) => n + Math.max(0, Math.round(Number(it?.quantity) || 0)), 0);
}

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);

  const tab: Tab = (TABS as readonly string[]).includes(str(req.query.tab))
    ? (str(req.query.tab) as Tab)
    : "all";
  const q = str(req.query.q).toLowerCase();
  const limit = Math.min(100, Math.max(5, num(req.query.limit, 20)));
  const offset = Math.max(0, num(req.query.offset, 0));

  const { data } = await query.graph({
    entity: "order",
    fields: [
      "id", "display_id", "created_at", "canceled_at", "email", "status",
      "currency_code", "metadata",
      "items.quantity", "items.unit_price", "items.total",
    ],
    pagination: { take: WINDOW, skip: 0, order: { created_at: "DESC" } },
  });

  const window: any[] = Array.isArray(data) ? data : [];

  // Everything the row needs beyond the order's own columns, fetched by id so
  // that a relation which will not resolve costs one column, not the page.
  //
  // The money is the delicate one: an order's total is computed from each
  // line's `detail` quantity, and asked for without it every figure comes back
  // zero. A list of orders all worth ₮0 is worse than no list at all.
  const rowsFull = await mergeOptional(req.scope, "order", window as any[], [
    {
      fields: ["total", "refunded_total", "shipping_total", "items.detail.quantity"],
      keys: ["total", "refunded_total", "shipping_total"],
    },
    {
      fields: [
        "shipping_address.first_name", "shipping_address.last_name",
        "shipping_address.phone", "shipping_address.city",
      ],
      keys: ["shipping_address"],
    },
    {
      fields: ["customer.first_name", "customer.last_name", "customer.email", "customer.phone"],
      keys: ["customer"],
    },
    { fields: ["payment_collections.status"], keys: ["payment_collections"] },
    {
      fields: ["fulfillments.shipped_at", "fulfillments.delivered_at", "fulfillments.canceled_at"],
      keys: ["fulfillments"],
    },
  ]);

  const counts: Record<Tab, number> = { all: 0, unpaid: 0, unfulfilled: 0, delivered: 0, cancelled: 0 };
  for (const o of rowsFull) for (const t of TABS) if (inTab(o, t)) counts[t]++;

  let rows = rowsFull.filter((o: any) => inTab(o, tab));

  if (q) {
    rows = rows.filter((o: any) => {
      const p = personOf(o);
      return (
        String(o?.display_id ?? "").includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        p.phone.toLowerCase().includes(q)
      );
    });
  }

  const total = rows.length;
  const page = rows.slice(offset, offset + limit).map((o: any) => {
    const p = personOf(o);
    return {
      id: o.id,
      display_id: o.display_id,
      created_at: o.created_at,
      customer: p.name,
      phone: p.phone,
      email: p.email,
      city: str(o?.shipping_address?.city),
      items: itemCount(o),
      total: orderRevenue(o),
      currency_code: str(o.currency_code) || "mnt",
      pay: paidKnown(o) ? payState(o) : null,
      ship: shipKnown(o) ? shipState(o) : "unknown",
      cancelled: isCancelled(o),
      offline: !!o?.metadata?.offline,
    };
  });

  res.json({
    rows: page,
    total,
    counts,
    // True when the shop has outgrown the window and the oldest orders are no
    // longer being considered. The page says so rather than quietly showing
    // less than it claims.
    truncated: window.length >= WINDOW,
  });
}
