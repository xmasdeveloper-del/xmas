import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { mergeOptional } from "../../../../lib/graph";

// GET /admin/catalog/products?q=&category_id=&status=&limit=&offset=
// The catalogue, listed. This began as the picker behind Үнэ нөөц and is now
// also what Барааны жагсаалт reads — a page which, until now, listed
// statistics and categories but not one product, which is not what its name
// says. Returns MNT price, status, thumbnail and category names.
//
// Fields are only ever added here. Two other screens read this endpoint and a
// removed key would break them silently.
const CURRENCY = "mnt";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  const q = (req.query.q as string) || "";
  const categoryId = (req.query.category_id as string) || "";
  const limit = Math.min(Number(req.query.limit) || 50, 200);
  const offset = Number(req.query.offset) || 0;

  const filters: any = {};
  if (q) filters.title = { $ilike: `%${q}%` };
  if (categoryId) filters.categories = { id: categoryId };
  const status = String(req.query.status || "").trim();
  if (status === "published" || status === "draft") filters.status = status;

  // The list itself from plain columns; the price and the categories are
  // looked up separately. A product with neither must still be listed — it is
  // exactly the product someone opened this page to fix.
  const { data, metadata } = await query.graph({
    entity: "product",
    fields: ["id", "title", "subtitle", "handle", "status", "thumbnail", "metadata"],
    filters,
    pagination: { take: limit, skip: offset, order: { title: "ASC" } },
  });

  const rows = await mergeOptional(req.scope, "product", (data || []) as any[], [
    { fields: ["variants.prices.amount", "variants.prices.currency_code"], keys: ["variants"] },
    { fields: ["categories.id", "categories.name"], keys: ["categories"] },
  ]);

  const products = rows.map((p: any) => {
    // Representative price = first variant's MNT price.
    let price: number | null = null;
    for (const v of p.variants || []) {
      const mnt = (v.prices || []).find((pr: any) => pr.currency_code === CURRENCY);
      if (mnt) { price = Number(mnt.amount); break; }
    }
    return {
      id: p.id,
      title: p.title,
      subtitle: p.subtitle || "",
      handle: p.handle || "",
      status: p.status,
      thumbnail: p.thumbnail || "",
      // How many sizes it comes in. A sneaker with one variant is usually a
      // product somebody forgot to finish.
      variant_count: Array.isArray(p.variants) ? p.variants.length : 0,
      price,
      // What it is marked down from, so the list shows which products are on
      // sale instead of leaving the owner to remember.
      was: Number.isFinite(Number(p?.metadata?.was_price)) ? Math.round(Number(p.metadata.was_price)) : null,
      categories: (p.categories || []).map((c: any) => ({ id: c.id, name: c.name })),
    };
  });

  res.json({ products, count: metadata?.count ?? products.length, limit, offset });
}
