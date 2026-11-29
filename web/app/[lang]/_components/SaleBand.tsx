import { LocaleLink as Link } from "@/components/LocaleLink";
import { Photo } from "@/components/Photo";
import { money } from "@/lib/api";
import type { Product } from "@/lib/types";

/**
 * One band for whatever is reduced: the brand, the model, the new price
 * beside the old one, how much is off, and the way to the rest of the sale.
 *
 * White, like the shelves above it. The page is near-white, so the card is
 * held by a hairline and a soft shadow rather than by a block of ink; the
 * price, the cut and the button carry the accent instead.
 *
 * It replaces the pair of alternating editorial bands that used to sit here.
 * Those said things about the shop; this one has a price on it.
 */
export function SaleBand({
  product,
  image,
  cta,
  href,
  oldPrice,
}: {
  product?: Product;
  /** The owner's own photograph from the admin's Контент page, when set. */
  image?: string;
  cta: string;
  href: string;
  /** The price before the cut, when the shop is running one. */
  oldPrice?: number;
}) {
  if (!product) return null;
  const off = oldPrice && oldPrice > product.price
    ? Math.round(((oldPrice - product.price) / oldPrice) * 100)
    : 0;

  return (
    <section className="pb-12 sm:pb-16">
      <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
        <div className="relative overflow-hidden rounded-[1.4rem] border border-line bg-white text-ink shadow-soft">
          <div className="grid grid-cols-1 items-center gap-6 px-6 py-8 sm:px-9 sm:py-10 lg:grid-cols-[1fr_1.1fr]">
            <div className="relative z-10">
              <div className="text-[11px] font-semibold uppercase tracking-[.2em] text-subtle">
                {product.category}
              </div>
              <h2 className="mt-1 font-display text-[34px] font-bold leading-none tracking-tight sm:text-[46px]">
                {product.name}
              </h2>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <span className="num-tabular text-[20px] font-bold">{money(product.price)}</span>
                {off > 0 && (
                  <>
                    <span className="num-tabular text-[14px] text-subtle/80 line-through">{money(oldPrice!)}</span>
                    <span className="rounded-pill bg-accent px-2.5 py-1 text-[11.5px] font-bold">−{off}%</span>
                  </>
                )}
              </div>
              <Link href={href} className="mt-6 inline-flex rounded-pill bg-accent px-5 py-2.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-accent-deep">
                {cta}
              </Link>
            </div>

            <div className="relative h-[180px] sm:h-[220px] lg:h-[250px]">
              <Photo
                src={image || product.image}
                alt={product.name}
                sizes="(max-width:1024px) 90vw, 560px"
                imgClassName={image ? "object-cover rounded-[1rem]" : "object-contain drop-shadow-[0_22px_26px_rgba(0,0,0,.16)]"}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
