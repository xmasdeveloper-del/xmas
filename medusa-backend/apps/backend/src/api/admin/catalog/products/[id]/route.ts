import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows";
import { mergeOptional } from "../../../../../lib/graph";
import { audit } from "../../../../../lib/audit";

/**
 * One product, for the shop's own product page.
 *
 * GET returns everything the page draws. POST writes only the words — the
 * name, the short line under it, the description and the handle. Price,
 * status, old price and categories are **not** written here: /catalog/bulk-edit
 * already does all four through Medusa's own workflows, it has been doing them
 * correctly since the catalogue was imported, and a second implementation of a
 * price write is exactly the kind of duplicate that drifts apart and then
 * disagrees about what a shoe costs.
 *
 * The handle is the product's address on the storefront. Changing it breaks
 * every link anyone has to that product, so it is accepted but normalised, and
 * the audit log records the change.
 */

const CURRENCY = "mnt";

const str = (v: unknown) => String(v ?? "").trim();

/** A handle the storefront can carry: lowercase, no spaces, no surprises. */
function cleanHandle(v: string): string {
  return v
    .toLowerCase()
    .replace(/[^a-z0-9\u0400-\u04ff]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  const id = str(req.params.id);
  if (!id) {
    res.status(400).json({ message: "Барааны дугаар алга" });
    return;
  }

  const { data } = await query.graph({
    entity: "product",
    fields: ["id", "title", "subtitle", "description", "handle", "status", "thumbnail", "metadata", "created_at"],
    filters: { id } as any,
  });

  const base = (Array.isArray(data) ? data : [])[0];
  if (!base) {
    res.status(404).json({ message: "Ийм бараа олдсонгүй" });
    return;
  }

  const [p] = await mergeOptional(req.scope, "product", [base] as any[], [
    {
      fields: [
        "variants.id", "variants.title", "variants.sku",
        "variants.manage_inventory",
        "variants.prices.amount", "variants.prices.currency_code",
      ],
      keys: ["variants"],
    },
    { fields: ["categories.id", "categories.name"], keys: ["categories"] },
    { fields: ["images.url", "images.rank"], keys: ["images"] },
  ]);

  const prod: any = p;
  const variants: any[] = Array.isArray(prod?.variants) ? prod.variants : [];

  const priceOf = (v: any): number | null => {
    const mnt = (Array.isArray(v?.prices) ? v.prices : []).find(
      (pr: any) => str(pr?.currency_code).toLowerCase() === CURRENCY,
    );
    return mnt ? Math.round(Number(mnt.amount)) : null;
  };

  const meta = (prod?.metadata || {}) as Record<string, any>;
  const was = Number(meta.was_price);

  res.json({
    product: {
      id: str(prod.id),
      title: str(prod.title),
      subtitle: str(prod.subtitle),
      description: str(prod.description),
      handle: str(prod.handle),
      status: str(prod.status),
      thumbnail: str(prod.thumbnail),
      created_at: prod.created_at,
      // The marked-down-from figure the storefront prints struck through.
      was_price: Number.isFinite(was) && was > 0 ? Math.round(was) : null,
      // One price for the product, taken from the first variant that carries
      // one — the same rule the list uses, so the two never disagree.
      price: variants.map(priceOf).find((n) => n !== null) ?? null,
      variants: variants.map((v) => ({
        id: str(v?.id),
        title: str(v?.title),
        sku: str(v?.sku),
        price: priceOf(v),
        // Almost every variant here was imported with this off, so the stock
        // column is blank for most of the shop. Saying which are tracked is
        // more honest than printing 0.
        tracked: !!v?.manage_inventory,
      })),
      categories: (Array.isArray(prod?.categories) ? prod.categories : []).map((c: any) => ({
        id: str(c?.id),
        name: str(c?.name),
      })),
      images: (Array.isArray(prod?.images) ? prod.images : [])
        .map((im: any) => str(im?.url))
        .filter(Boolean),
    },
  });
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const id = str(req.params.id);
  const body = (req.body as any) || {};
  if (!id) {
    res.status(400).json({ message: "Барааны дугаар алга" });
    return;
  }

  const update: Record<string, any> = {};

  if (body.title !== undefined) {
    const title = str(body.title);
    if (!title) {
      res.status(400).json({ message: "Нэр хоосон байж болохгүй" });
      return;
    }
    update.title = title;
  }
  if (body.subtitle !== undefined) update.subtitle = str(body.subtitle);
  if (body.description !== undefined) update.description = str(body.description);

  if (body.handle !== undefined) {
    const handle = cleanHandle(str(body.handle));
    if (!handle) {
      res.status(400).json({ message: "Хаяг буруу байна" });
      return;
    }
    update.handle = handle;
  }

  if (!Object.keys(update).length) {
    res.status(400).json({ message: "Өөрчлөх зүйл алга" });
    return;
  }

  try {
    await updateProductsWorkflow(req.scope).run({
      input: { selector: { id: [id] }, update } as any,
    });
  } catch (e: any) {
    // A duplicate handle is the one failure a shopkeeper will actually hit,
    // and Medusa reports it in English about a column.
    const msg = str(e?.message);
    res.status(400).json({
      message: /handle/i.test(msg) && /uniq|duplicate/i.test(msg)
        ? "Энэ хаяг өөр бараан дээр бүртгэлтэй байна"
        : msg || "Хадгалж чадсангүй",
    });
    return;
  }

  await audit(req.scope, {
    actor_id: (req as any).auth_context?.actor_id || null,
    action: "catalog.product.update",
    target: id,
    meta: { fields: Object.keys(update) },
  }, Date.now());

  res.json({ ok: true, updated: Object.keys(update) });
}
