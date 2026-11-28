"use client";
import { LocaleLink as Link } from "@/components/LocaleLink";
import { Photo } from "@/components/Photo";
import { useQuickView } from "@/lib/store";
import { money } from "@/lib/api";
import { useT } from "@/components/LangProvider";
import { pointsFor, type LoyaltyRules } from "@/lib/medusa";
import type { Product } from "@/lib/types";

/**
 * A shelf: a heading, a way through to the rest, and a row of pairs.
 *
 * A plain grid, deliberately. The page carried three sliding strips before
 * this, and a strip shows five pairs by hiding seven: the visitor waits for
 * the one they want to come round, or drags for it. Five cards standing still
 * are read in a glance and leave the page honest about how much is behind the
 * link.
 */

const nf = (n: number) => Math.round(n).toLocaleString("en-US");

export function ShelfGrid({
  title,
  href,
  products,
  rules,
  cta,
  linkStyle = "pill",
  swatch = false,
}: {
  title: string;
  href: string;
  products: Product[];
  /** The points rules, so each price can say what it earns. */
  rules: LoyaltyRules | null;
  cta: string;
  /** The Figma gives the first shelf a dark pill and the second a plain link. */
  linkStyle?: "pill" | "link";
  /** Show the product's colour as a dot in the corner of the tile. */
  swatch?: boolean;
}) {
  const t = useT();
  const openQuickView = useQuickView(s => s.open);
  if (!products.length) return null;

  return (
    <section className="py-12 sm:py-16">
      <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-[26px] font-bold tracking-tight text-ink sm:text-[32px]">{title}</h2>
          {linkStyle === "pill" ? (
            <Link
              href={href}
              className="rounded-pill bg-ink px-4 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-accent"
            >
              {cta} →
            </Link>
          ) : (
            <Link href={href} className="text-[12.5px] font-semibold text-accent hover:underline">
              {cta} →
            </Link>
          )}
        </div>

        <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
          {products.map(p => {
            const earned = pointsFor(p.price, rules);
            return (
              <div key={p.id} className="group flex flex-col">
                <Link
                  href={`/product/${p.slug}`}
                  className="relative block aspect-square overflow-hidden rounded-[1.1rem] bg-mist"
                >
                  <Photo
                    src={p.image}
                    alt={p.name}
                    sizes="(max-width:640px) 45vw, (max-width:1024px) 30vw, 240px"
                    imgClassName="object-contain p-3 transition-transform duration-500 group-hover:scale-[1.04]"
                  />
                  {swatch && p.accent && (
                    <span
                      aria-hidden
                      className="absolute right-3 top-3 h-3.5 w-3.5 rounded-full ring-1 ring-ink/10"
                      style={{ background: p.accent }}
                    />
                  )}
                </Link>

                <Link href={`/product/${p.slug}`} className="mt-3 block">
                  <div className="tiny">{p.category}</div>
                  <div className="mt-0.5 truncate text-[13.5px] font-semibold text-ink">{p.name}</div>
                  <div className="mt-1 num-tabular text-[15px] font-bold text-ink">{money(p.price)}</div>
                  {earned > 0 && (
                    <div className="num-tabular mt-0.5 text-[12px] font-semibold text-accent">
                      +{nf(earned)} {t("pts.unit")}
                    </div>
                  )}
                </Link>

                <button
                  type="button"
                  onClick={() => openQuickView(p)}
                  className="mt-3 w-full rounded-lg border border-ink/15 py-2 text-[12.5px] font-semibold text-ink transition-colors hover:border-ink hover:bg-ink hover:text-white"
                >
                  {t("common.addToBag")}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
