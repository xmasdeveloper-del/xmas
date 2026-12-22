import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import {
  createOrderWorkflow,
  createOrderPaymentCollectionWorkflow,
  markPaymentCollectionAsPaid,
} from "@medusajs/medusa/core-flows";
import { buildTicket, decrementStockForVariants, handlesForVariants, pricesForVariants, stockForVariants } from "../../../lib/catalog";
import { revalidateStorefront } from "../../../lib/revalidate";
import { posClaimInvoice, posReleaseInvoice } from "../../../lib/pos-payment";
import { reserveOrderItems, fulfillOrder, shipOrder, deliverOrder } from "../../../lib/fulfillment";
import { ubDayKey, ubDayStart, ubDayEnd, orderRevenue } from "../../../lib/money";
import { mergeOptional } from "../../../lib/graph";
import { awardForOrder, balanceOf, debitPointsForTill, loyaltySettings, undoLedgerEntry } from "../../../lib/loyalty";
import { mnNum } from "../../../lib/mn-format";

// A till number as a string: "1".."12", anything else falls back to the first
// till. Kept in one place because the day-close reads it and the sale writes
// it, and the two must agree.
const MAX_TILLS = 12;
function tillNo(v: unknown): string {
  const n = Math.round(Number(String(v ?? "").trim()));
  return Number.isFinite(n) && n >= 1 && n <= MAX_TILLS ? String(n) : "1";
}

const CURRENCY = "mnt";

// Product picker paging. DEFAULT_PAGE is what one screen of the POS grid shows
// before "load more". The AUDIENCE_SCAN_* pair bounds the fallback that filters
// product metadata in JS, used only if this Medusa version will not build the
// JSONB query itself.
const DEFAULT_PAGE = 60;
const AUDIENCE_SCAN_PAGE = 500;
const AUDIENCE_SCAN_MAX = 50_000;

const POS_FIELDS = [
  "id", "title", "subtitle", "thumbnail", "metadata",
  "categories.id", "categories.name", "categories.handle",
  "variants.id", "variants.title", "variants.sku", "variants.manage_inventory",
  "variants.prices.amount", "variants.prices.currency_code",
  "variants.inventory_items.inventory.location_levels.available_quantity",
];

// The storefront's audience filters, expressed as the product metadata they
// read. Keeping them here means the till and the website agree on what
// "Эрэгтэй" or "Шинэ ирсэн" means.
const AUDIENCE_META: Record<string, Record<string, string>> = {
  men: { gender: "Men" },
  women: { gender: "Women" },
  new: { badge: "New" },
  gift: { fragrance_type: "Set" },
};

// One product as the POS grid needs it: a card, its variants, their prices and
// what is left on the shelf.
function toPosProduct(p: any) {
  const meta = (p.metadata || {}) as Record<string, any>;
  return {
    id: p.id,
    title: p.title,
    thumbnail: p.thumbnail || "",
    brand: meta.brand || p.subtitle || "",
    gender: typeof meta.gender === "string" ? meta.gender : "",
    isNew: meta.badge === "New",
    isGift: meta.fragrance_type === "Set" || (p.categories || []).some((c: any) => c.handle === "gift"),
    categories: (p.categories || []).map((c: any) => ({ id: c.id, name: c.name, handle: c.handle })),
    variants: (p.variants || []).map((v: any) => {
      const mnt = (v.prices || []).find((pr: any) => pr.currency_code === CURRENCY);
      const levels = (v.inventory_items || []).flatMap((ii: any) => ii?.inventory?.location_levels || []);
      const available = levels.reduce((a: number, l: any) => a + Number(l?.available_quantity ?? 0), 0);
      return {
        id: v.id,
        title: v.title || p.title,
        sku: v.sku || "",
        price: mnt ? Number(mnt.amount) : 0,
        manage: v.manage_inventory !== false,
        stock: v.manage_inventory === false ? null : available,
      };
    }),
  };
}

// GET /admin/offline-sale?q=  — product + variant picker (id, title, sku, MNT
// price) for the in-person sale form. Published products only.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);

  // ?summary=1 → today's in-store sales (count + total), for the POS header.
  //
  // "Today" is an Ulaanbaatar day, not the server's. The container runs UTC, so
  // setHours(0,0,0,0) here meant the till counted from 08:00 Ulaanbaatar time
  // while the sales report counted from midnight — the two disagreed about
  // every sale rung up before 8am, and the till's own day-close disagreed with
  // both. Everything is on the same boundary now (see lib/money).
  if (req.query.summary) {
    const start = ubDayStart(ubDayKey(new Date()));
    const { data } = await query.graph({
      entity: "order",
      fields: [
        "id", "created_at", "metadata",
        "items.quantity", "items.unit_price", "items.total",
      ],
      filters: { created_at: { $gte: (start as Date).toISOString() } } as any,
      pagination: { take: 500, skip: 0, order: { created_at: "DESC" } },
    });
    const today = (data || []).filter((o: any) => o?.metadata?.offline);
    // An order's money is computed from each line's `detail` quantity. Asked
    // for without it, every figure comes back zero — the till's own header
    // announced "₮0" after a day of selling. See lib/order-scan.
    const withTotals = await mergeOptional(req.scope, "order", today as any[], [
      {
        fields: ["total", "refunded_total", "shipping_total", "items.detail.quantity"],
        keys: ["total", "refunded_total", "shipping_total"],
      },
    ]);
    res.json({
      summary: {
        count: withTotals.length,
        total: withTotals.reduce((a: number, o: any) => a + orderRevenue(o), 0),
      },
    });
    return;
  }

  // ?report=YYYY-MM-DD (or "today") → day-close / Z-report of in-store sales.
  if (req.query.report) {
    // The chosen day as the shop keeps it, bounded by the UTC instants that
    // hold it — the same boundary the sales report and the notifications use.
    const asked = String(req.query.report);
    const ymd = asked === "today" ? ubDayKey(new Date()) : (/^\d{4}-\d{2}-\d{2}$/.test(asked) ? asked : ubDayKey(new Date(asked)));
    const start = ubDayStart(ymd);
    const end = ubDayEnd(ymd);
    if (!start || !end) {
      res.status(400).json({ message: "Огноо буруу байна." });
      return;
    }
    const { data } = await query.graph({
      entity: "order",
      fields: [
        "id", "display_id", "created_at", "metadata",
        "items.title", "items.quantity", "items.unit_price", "items.total",
      ],
      filters: { created_at: { $gte: start.toISOString(), $lte: end.toISOString() } } as any,
      pagination: { take: 1000, skip: 0, order: { created_at: "DESC" } },
    });
    const sold = (data || []).filter((o: any) => o?.metadata?.offline);
    // Every line of the day-close used to read ₮0 while the sales report, which
    // rebuilds from the basket, showed the real money. `total` is computed and
    // needs each line's `detail` quantity to compute with; asked for on its own
    // it answers zero (lib/order-scan). A cashier balances the drawer against
    // this screen, so it must never disagree with the report.
    const offline = await mergeOptional(req.scope, "order", sold as any[], [
      {
        fields: ["total", "refunded_total", "shipping_total", "items.detail.quantity"],
        keys: ["total", "refunded_total", "shipping_total"],
      },
    ]);
    // Who rang each sale up. The ids on the orders are resolved to names in one
    // lookup so the Z-report reads as staff names, not actor ids.
    const names = new Map<string, string>();
    const ids = [...new Set(offline.map((o: any) => String(o.metadata?.recorded_by || "")).filter(Boolean))];
    if (ids.length) {
      try {
        const users: any[] = await req.scope.resolve(Modules.USER).listUsers({ id: ids } as any, { take: ids.length });
        for (const u of users || []) {
          names.set(u.id, [u.first_name, u.last_name].filter(Boolean).join(" ").trim() || u.email || u.id);
        }
      } catch { /* fall back to ids */ }
    }
    const sales = offline.map((o: any) => {
      const by = String(o.metadata?.recorded_by || "");
      return {
        no: o.display_id ? `#${o.display_id}` : o.id,
        at: o.created_at,
        payment: String(o.metadata?.payment_method || "cash"),
        customerName: o.metadata?.customer_name || null,
        discount: Number(o.metadata?.discount || 0),
        total: orderRevenue(o),
        cashierId: by || null,
        cashier: by ? names.get(by) || by : "Тодорхойгүй",
        // Any till number the shop has configured, not just 1 or 2: this used
        // to collapse every other till onto Касс 1.
        register: tillNo(o.metadata?.register),
        items: (o.items || []).map((it: any) => ({
          title: it.title, quantity: it.quantity,
          unit_price: Number(it.unit_price || 0), amount: Number((it.total ?? it.unit_price * it.quantity) || 0),
        })),
      };
    });
    const byMethod: Record<string, { count: number; total: number }> = {};
    const byStaff: Record<string, { count: number; total: number }> = {};
    // Per-register tally, so a two-till shop closes each drawer separately.
    const byRegister: Record<string, { count: number; total: number }> = {};
    for (const sale of sales) {
      const m = byMethod[sale.payment] || { count: 0, total: 0 };
      m.count++; m.total += sale.total; byMethod[sale.payment] = m;
      const s = byStaff[sale.cashier] || { count: 0, total: 0 };
      s.count++; s.total += sale.total; byStaff[sale.cashier] = s;
      const rk = `Касс ${sale.register}`;
      const r = byRegister[rk] || { count: 0, total: 0 };
      r.count++; r.total += sale.total; byRegister[rk] = r;
    }
    res.json({
      report: {
        // The shop's own day, not the UTC instant that opens it — Ulaanbaatar
        // midnight falls on the previous UTC date, so reading the date off
        // `start` would label a Z-report with yesterday.
        date: ymd,
        count: sales.length,
        total: sales.reduce((a: number, s2: any) => a + s2.total, 0),
        byMethod, byStaff, byRegister, sales,
      },
    });
    return;
  }

  // --- Product picker ------------------------------------------------------
  //
  // The grid used to pull the whole catalogue once (capped at 300) and filter
  // it in the browser. That does not survive a 10,000-product shop: payload,
  // memory and render time all grow with the catalogue. Search, category and
  // paging now happen in the database, so the till behaves the same whether the
  // shop carries 75 products or 50,000.
  const q = String(req.query.q ?? "").trim();
  const cat = String(req.query.cat ?? "").trim();
  const aud = String(req.query.aud ?? "").trim();
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || DEFAULT_PAGE));
  const offset = Math.max(0, Number(req.query.offset) || 0);

  const base: any = { status: "published" };
  if (cat) base.categories = { handle: cat };
  if (q) base.title = { $ilike: `%${q}%` };

  const page = (filters: any, take: number, skip: number) =>
    query.graph({
      entity: "product",
      fields: POS_FIELDS,
      filters,
      pagination: { take, skip, order: { title: "ASC" } },
    });

  const audMeta = AUDIENCE_META[aud];
  let rows: any[] = [];
  let count = 0;

  if (audMeta) {
    // The audience chips key off product metadata (JSONB). Postgres can filter
    // that, but rather than bet the till on this Medusa version building the
    // query, a failure falls back to filtering a bounded page in JS.
    let filtered = false;
    try {
      const r: any = await page({ ...base, metadata: audMeta }, limit, offset);
      rows = r.data || [];
      count = r.metadata?.count ?? rows.length;
      filtered = true;
    } catch {
      filtered = false;
    }
    if (!filtered) {
      // Page the whole catalogue rather than sampling the first N: a cap here
      // would silently hide products from the till, which is worse than being
      // slow on a path that should never run.
      const [k, v] = Object.entries(audMeta)[0];
      const all: any[] = [];
      for (let skip = 0; skip < AUDIENCE_SCAN_MAX; skip += AUDIENCE_SCAN_PAGE) {
        const r: any = await page(base, AUDIENCE_SCAN_PAGE, skip);
        const batch: any[] = r.data || [];
        for (const p of batch) if ((p.metadata || {})[k] === v) all.push(p);
        if (batch.length < AUDIENCE_SCAN_PAGE) break;
      }
      count = all.length;
      rows = all.slice(offset, offset + limit);
    }
  } else {
    const r: any = await page(base, limit, offset);
    rows = r.data || [];
    count = r.metadata?.count ?? rows.length;
  }

  // A scanned barcode is an exact SKU, not a title fragment — look it up too so
  // scanning finds the product even when its name shares nothing with the code.
  if (q && offset === 0) {
    try {
      const r: any = await page({ status: "published", variants: { sku: q } }, 5, 0);
      const have = new Set(rows.map((p: any) => p.id));
      const extra = (r.data || []).filter((p: any) => !have.has(p.id));
      if (extra.length) {
        // Do NOT trim back to `limit`. The next page continues from the title
        // query's own offset, so anything trimmed off the end here would fall
        // between the two pages and never be shown at all.
        rows = [...extra, ...rows];
        count += extra.length;
      }
    } catch { /* SKU lookup is a bonus; the title search already answered */ }
  }

  const products = rows.map(toPosProduct);

  // The category row. Sent only when asked (once, on load): a count per
  // category is one cheap COUNT each, and the cashier does not need them again
  // on every keystroke. A cashier cannot call /admin/product-categories — the
  // POS lock blocks it — so the list comes from here.
  let categories: { handle: string; name: string; count: number }[] | undefined;
  let allCount: number | undefined;
  if (req.query.facets) {
    try {
      const productModule = req.scope.resolve(Modules.PRODUCT);
      const [, total] = await productModule.listAndCountProducts(
        { status: "published" } as any,
        { take: 1, select: ["id"] as any },
      );
      allCount = total;
    } catch { /* the "Бүгд" card simply shows nothing */ }
  }
  if (req.query.facets) {
    const { data: cats } = await query.graph({
      entity: "product_category",
      fields: ["id", "name", "handle"],
      pagination: { take: 100, skip: 0, order: { name: "ASC" } },
    });
    const productModule = req.scope.resolve(Modules.PRODUCT);
    categories = await Promise.all(
      (cats || []).map(async (c: any) => {
        let n = 0;
        try {
          const [, total] = await productModule.listAndCountProducts(
            { status: "published", categories: { id: c.id } } as any,
            { take: 1, select: ["id"] as any },
          );
          n = total;
        } catch { /* a count we cannot get is shown as zero, not an error */ }
        return { handle: c.handle, name: c.name, count: n };
      }),
    );
    categories = categories.filter(c => c.count > 0).sort((a, b) => b.count - a.count);
  }

  res.json({
    products, count, limit, offset,
    // Where the next page starts. The client must use this rather than
    // counting the cards it holds: a scanned-SKU hit prepends a row that does
    // not belong to the paged query, so the two numbers are not the same.
    nextOffset: offset + limit,
    ...(categories ? { categories } : {}),
    ...(allCount !== undefined ? { allCount } : {}),
  });
}

// POST /admin/offline-sale — record an in-person / offline sale as a Medusa
// order so it shows up alongside online sales in Orders, Analytics and Reports.
// Body: { items:[{variant_id, quantity, title, unit_price}], email?, customerId?, customerName?,
//         phone?, paymentMethod?, note? }
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = req.body as any;
  const rawItems = Array.isArray(body?.items) ? body.items : [];
  // `unit_price` from the body is deliberately ignored — see pricesForVariants.
  const items = rawItems
    .map((i: any) => ({
      variant_id: String(i.variant_id || ""),
      quantity: Math.max(1, Math.floor(Number(i.quantity) || 1)),
      title: String(i.title || "Бараа").slice(0, 200),
    }))
    .filter((i: any) => i.variant_id);

  if (!items.length) {
    res.status(400).json({ message: "Дор хаяж нэг бараа сонгоно уу." });
    return;
  }

  // Refuse to oversell: managed variants can't go below zero.
  const stock = await stockForVariants(req.scope, items.map((i: any) => i.variant_id));
  const short = items
    .map((i: any) => ({ i, s: stock.get(i.variant_id) }))
    .filter((x: any) => x.s?.manage && x.i.quantity > x.s.available)
    .map((x: any) => `${x.i.title} (үлд: ${x.s.available})`);
  if (short.length) {
    res.status(409).json({ message: `Үлдэгдэл хүрэлцэхгүй: ${short.join(", ")}` });
    return;
  }

  // Prices come from the catalogue, never the request body, and the discount is
  // applied by scaling line prices so the order total equals what was paid.
  const prices = await pricesForVariants(req.scope, items.map((i: any) => i.variant_id));
  const unpriced = items.filter((i: any) => !prices.has(i.variant_id));
  if (unpriced.length) {
    res.status(409).json({ message: `Үнэгүй бараа байна: ${unpriced.map((m: any) => m.title).join(", ")}` });
    return;
  }
  // The person standing at the till, if the cashier looked them up. Attaching
  // the order to a real customer is what lets an in-store purchase earn points
  // — an order with only a typed name belongs to nobody. Resolved before the
  // ticket is priced because the points they spend come off that price.
  let customerId: string | null = String(body?.customerId || "").trim() || null;
  let customerEmail: string | null = null;
  if (customerId) {
    try {
      const customerModule = req.scope.resolve(Modules.CUSTOMER);
      const found = await customerModule.retrieveCustomer(customerId);
      customerEmail = found?.email || null;
    } catch {
      // A stale id from a till left open: sell anyway, unattached, rather than
      // refusing money at the counter.
      customerId = null;
    }
  }

  // Bonus points spent at the till. The till sends how many; what they are
  // worth is decided here from the shop's own settings and the customer's own
  // balance, never from the request — otherwise a hand-edited request could
  // discount a ticket for free.
  const manualDiscount = Math.max(0, Math.round(Number(body?.discount) || 0));
  const wantedPoints = Math.max(0, Math.floor(Number(body?.pointsToUse) || 0));
  const ticketTotal = items.reduce((a: number, i: any) => a + (prices.get(i.variant_id) ?? 0) * i.quantity, 0);
  let pointsToSpend = 0;
  let pointsDiscount = 0;
  if (wantedPoints > 0 && customerId) {
    const s = await loyaltySettings(req.scope);
    if (s.enabled) {
      const balance = await balanceOf(req.scope, customerId);
      // Never more than the ticket is worth: points that would overshoot stay
      // in the account rather than being burnt on nothing.
      const room = Math.max(0, ticketTotal - manualDiscount);
      pointsToSpend = Math.min(wantedPoints, balance, Math.floor(room / Math.max(1, s.pointValue)));
      pointsDiscount = Math.max(0, pointsToSpend) * s.pointValue;
      if (pointsToSpend <= 0) { pointsToSpend = 0; pointsDiscount = 0; }
    }
  }

  const { priced, rawTotal, orderItems, scaledTotal, effectiveDiscount } =
    buildTicket(items, prices, manualDiscount + pointsDiscount);

  // QPay: the sale is only booked once the gateway confirms THIS invoice is paid
  // AND the paid amount matches the ticket — so a till can never record an order
  // against an unpaid, cancelled or cheaper invoice.
  const qpayInvoiceId = String(body?.qpayInvoiceId || "").trim();
  // Set once the gateway hands us the one-shot claim, so a later failure can
  // release it (see the outer catch).
  let claimedInvoiceId: string | null = null;
  if (String(body?.paymentMethod || "") === "qpay") {
    if (!qpayInvoiceId) {
      res.status(400).json({ message: "QPay нэхэмжлэх олдсонгүй." });
      return;
    }
    // Refuse a payment that already produced an order — belt and braces on top
    // of the gateway's one-shot claim.
    const { data: dupes } = await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({
      entity: "order",
      fields: ["id", "metadata"],
      pagination: { take: 200, skip: 0, order: { created_at: "DESC" } },
    });
    if ((dupes || []).some((o: any) => o?.metadata?.qpay_invoice_id === qpayInvoiceId)) {
      res.status(409).json({ message: "Энэ төлбөрөөр аль хэдийн борлуулалт бүртгэгдсэн байна." });
      return;
    }
    try {
      // Atomic: only the first caller is allowed to book this payment.
      await posClaimInvoice(qpayInvoiceId, scaledTotal);
      claimedInvoiceId = qpayInvoiceId;
    } catch (e: any) {
      const status = Number(e?.status) || 502;
      res.status(status === 404 ? 409 : status).json({ message: e?.message || "Төлбөр шалгаж чадсангүй" });
      return;
    }
  }

  const regionModule = req.scope.resolve(Modules.REGION);
  const regions = await regionModule.listRegions({});
  const region = regions.find((r: any) => r.currency_code === CURRENCY) || regions[0];
  if (!region) {
    res.status(400).json({ message: "Бүс (region) тохируулаагүй байна." });
    return;
  }

  let salesChannelId: string | undefined;
  try {
    const scModule = req.scope.resolve(Modules.SALES_CHANNEL);
    const channels = await scModule.listSalesChannels({});
    salesChannelId = channels[0]?.id;
  } catch { /* optional */ }

  const email = customerEmail || String(body?.email || "").trim() || "offline@xmas.mn";

  // Take the points off the ledger before the order is written, so a till can
  // never hand out a discount it did not debit. If the order then fails to
  // record, the outer catch gives them back.
  let pointsEntryId: string | null = null;
  if (pointsToSpend > 0 && customerId) {
    try {
      const r = await debitPointsForTill(req.scope, customerId, pointsToSpend, `Касс — ${mnNum(pointsDiscount)}₮`);
      pointsEntryId = r.entryId;
      pointsToSpend = r.points;
    } catch (err: any) {
      if (claimedInvoiceId) await posReleaseInvoice(claimedInvoiceId);
      res.status(409).json({ message: err?.message || "Оноо хасаж чадсангүй" });
      return;
    }
  }

  try {
    const { result } = await createOrderWorkflow(req.scope).run({
      input: {
        region_id: region.id,
        currency_code: region.currency_code,
        email,
        ...(customerId ? { customer_id: customerId } : {}),
        sales_channel_id: salesChannelId,
        items: orderItems,
        metadata: {
          offline: true,
          payment_method: String(body?.paymentMethod || "cash").slice(0, 40),
          customer_name: String(body?.customerName || "").slice(0, 120) || null,
          phone: String(body?.phone || "").slice(0, 40) || null,
          note: String(body?.note || "").slice(0, 500) || null,
          discount: effectiveDiscount || null,
          // How much of that discount was paid for with bonus points, so the
          // day report and the order page can tell the two apart.
          points_spent: pointsToSpend || null,
          points_discount: pointsDiscount || null,
          qpay_invoice_id: qpayInvoiceId || null,
          recorded_by: (req as any).auth_context?.actor_id || null,
          // Which till rang this up. Fixed per computer (sent from the POS),
          // so the day-close splits by register and e-Barimt files under the
          // register's own posNo. Defaults to Касс 1.
          register: tillNo(body?.register),
        },
      } as any,
    });
    const orderId = (result as any)?.id as string | undefined;
    const orderTotal = Number((result as any)?.total) || scaledTotal;

    // Mark the sale as paid: an offline sale is money already collected. Create a
    // payment collection for the order then mark it captured. Best-effort — a
    // payment hiccup must not undo the recorded order.
    let paid = false;
    try {
      if (orderId) {
        const { result: pcs } = await createOrderPaymentCollectionWorkflow(req.scope).run({
          input: { order_id: orderId, amount: orderTotal },
        });
        const pcId = Array.isArray(pcs) ? (pcs[0] as any)?.id : (pcs as any)?.id;
        if (pcId) {
          await markPaymentCollectionAsPaid(req.scope).run({
            input: {
              payment_collection_id: pcId,
              order_id: orderId,
              captured_by: (req as any).auth_context?.actor_id || undefined,
            },
          });
          paid = true;
        }
      }
    } catch { /* order recorded; payment status left as-is */ }

    // An in-person sale is handed over on the spot — reserve stock, then fulfill,
    // ship and deliver so it ends as Delivered rather than "awaiting fulfillment".
    // Direct orders have no reservations, so we create them first (fulfillment
    // consumes the reservation, which is what decrements managed stock).
    // Best-effort/idempotent.
    let fulfilled = false;
    let reserved = false;
    try {
      if (orderId) {
        // reserveOrderItems legitimately reserves NOTHING (no stock location, or
        // a managed variant with no inventory link). Treating that as "reserved"
        // skipped the manual decrement below, so stock was never reduced and the
        // sale silently oversold. Only a real reservation counts.
        const r = await reserveOrderItems(req.scope, orderId);
        reserved = Number((r as any)?.reserved ?? 0) > 0;
        const f = await fulfillOrder(req.scope, orderId);
        if (f.fulfilled) {
          await shipOrder(req.scope, orderId);
          await deliverOrder(req.scope, orderId);
          fulfilled = true;
        }
      }
    } catch { /* order recorded + paid; fulfillment left as-is */ }

    // Stock: when fulfillment completed it already decremented managed items via
    // the reservation. If the items were reserved but fulfillment failed, the
    // reservation already holds the stock (staff can finish fulfilling in the
    // admin) — decrementing too would count the sale twice. Only when nothing
    // was reserved do we fall back to a manual decrement.
    let stockAdjusted = 0;
    if (!fulfilled && !reserved) {
      try {
        const r = await decrementStockForVariants(req.scope, items.map((i) => ({ variant_id: i.variant_id, quantity: i.quantity })));
        stockAdjusted = r.adjusted;
      } catch { /* leave stock untouched; sale still recorded */ }
    }

    // The shop's pages are cached, so a sale at the till would otherwise take
    // the ISR window to show the stock it just moved — long enough to sell the
    // same last pair twice. Push the pages it touched now.
    //
    // After the response, never awaited, and every failure swallowed: the sale
    // is recorded and paid by this point, and a storefront that refuses to
    // refresh must not turn that into an error at the till. Worst case the
    // pages fall back to expiring on their own.
    const freshen = async () => {
      try {
        const handles = await handlesForVariants(req.scope, items.map((i) => i.variant_id));
        await revalidateStorefront([
          "/", "/mn", "/en", "/mn/shop", "/en/shop",
          ...handles.flatMap((h) => [`/mn/product/${h}`, `/en/product/${h}`]),
        ]);
      } catch { /* the pages will expire on their own */ }
    };

    // Points for an over-the-counter sale. createOrderWorkflow does not emit
    // `order.placed` (only the online checkout's complete-cart does), so the
    // award happens here rather than in the subscriber. awardForOrder is
    // idempotent, so a retried request cannot pay twice.
    let pointsEarned = 0;
    let pointsBalance: number | null = null;
    if (customerId && orderId) {
      try {
        pointsEarned = await awardForOrder(req.scope, { orderId, customerId, total: orderTotal });
        pointsBalance = await balanceOf(req.scope, customerId);
      } catch (err: any) {
        // The sale is recorded and paid; points are a loyalty nicety.
        req.scope.resolve(ContainerRegistrationKeys.LOGGER)
          .warn(`POS loyalty award failed for order ${orderId}: ${err?.message}`);
      }
    }

    res.json({
      id: orderId,
      display_id: (result as any)?.display_id ?? null,
      total: orderTotal,
      paid, fulfilled, stockAdjusted,
      points: customerId ? { earned: pointsEarned, balance: pointsBalance, spent: pointsToSpend } : null,
      // For the printable receipt (server is the source of truth on totals).
      receipt: {
        items: priced.map((i: any) => ({ title: i.title, quantity: i.quantity, unit_price: i.unit_price, amount: i.unit_price * i.quantity })),
        subtotal: rawTotal,
        discount: effectiveDiscount || 0,
        total: orderTotal,
        paymentMethod: String(body?.paymentMethod || "cash"),
        customerName: String(body?.customerName || "").slice(0, 120) || null,
        points: customerId ? { earned: pointsEarned, balance: pointsBalance, spent: pointsToSpend } : null,
        at: new Date().toISOString(),
      },
    });

    // Fired after the receipt has gone back to the till, so the cashier never
    // waits on the shop's website to answer.
    void freshen();
  } catch (e: any) {
    // The payment was claimed but the sale didn't record — hand the claim back
    // so the cashier can retry against the SAME invoice instead of charging the
    // customer a second time.
    if (claimedInvoiceId) await posReleaseInvoice(claimedInvoiceId);
    // The points were debited for a sale that never recorded — give them back.
    await undoLedgerEntry(req.scope, pointsEntryId);
    res.status(500).json({ message: e?.message || "Борлуулалт бүртгэхэд алдаа гарлаа" });
  }
}
