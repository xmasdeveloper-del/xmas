"use client";
import { useEffect, useState } from "react";
import { LocaleLink as Link } from "@/components/LocaleLink";
import { Photo } from "@/components/Photo";
import { BagIcon, HeartIcon } from "@/components/Icons";
import { useQuickView, useWish } from "@/lib/store";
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
  const toggleWish = useWish(s => s.toggle);
  const hasWish = useWish(s => s.has);
  // The wishlist lives in localStorage, so it is only knowable after mount;
  // reading it during render would hydrate a filled heart onto a server-drawn
  // empty one.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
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
            const soldOut = p.stock === 0;
            const wished = mounted && hasWish(p.id);
            return (
              <div key={p.id} className="group flex flex-col">
                <div className="relative">
                  <Link
                    href={`/product/${p.slug}`}
                    className="relative block aspect-square overflow-hidden rounded-[1.1rem] bg-mist"
                  >
                    <Photo
                      src={p.image}
                      alt={p.name}
                      sizes="(max-width:640px) 45vw, (max-width:1024px) 30vw, 240px"
                      imgClassName={`object-contain p-3 transition-transform duration-500 group-hover:scale-[1.04] ${soldOut ? "opacity-45 grayscale" : ""}`}
                    />
                    {soldOut && (
                      <span className="absolute left-3 top-3 grid h-6 place-items-center rounded-pill bg-ink px-2.5 text-[10px] font-semibold uppercase tracking-[.14em] text-white">
                        {t("common.soldOut")}
                      </span>
                    )}
                    {swatch && p.accent && !soldOut && (
                      <span
                        aria-hidden
                        className="absolute left-3 top-3 h-3.5 w-3.5 rounded-full ring-1 ring-ink/10"
                        style={{ background: p.accent }}
                      />
                    )}
                  </Link>

                  {/* Saved for later. Outside the link, or tapping the heart
                      would open the product instead of keeping it. */}
                  <button
                    type="button"
                    onClick={() => toggleWish(p.id)}
                    aria-label={`${t("nav.wishlist")}: ${p.name}`}
                    aria-pressed={wished}
                    className={`absolute right-2.5 top-2.5 grid h-9 w-9 place-items-center rounded-full border shadow-soft transition-all duration-200 ease-elegant active:scale-90 ${
                      wished
                        ? "scale-105 border-red-200 bg-white text-red-500"
                        : "border-line bg-white text-ink/70 hover:scale-105 hover:border-accent/40 hover:text-accent"
                    }`}
                  >
                    <HeartIcon width={16} height={16} filled={wished}/>
                  </button>

                  {/* Into the bag. The same round button the shop grid uses,
                      in the same corner: the shelf used to carry a full-width
                      bar under every card, so the one row a visitor reads
                      across — name, price, what it earns — was cut apart by
                      five orange slabs. It sits on the picture now and the
                      card is a card. */}
                  <button
                    type="button"
                    disabled={soldOut}
                    onClick={() => { if (!soldOut) openQuickView(p); }}
                    aria-label={`${soldOut ? t("common.soldOut") : t("common.addToBag")}: ${p.name}`}
                    className={`absolute bottom-2.5 right-2.5 grid h-10 w-10 place-items-center rounded-full transition-all duration-200 ease-elegant ${
                      soldOut
                        ? "cursor-not-allowed bg-white/50 text-ink/35"
                        : "bg-accent text-white shadow-[0_8px_20px_-6px_rgba(241,89,43,.6)] hover:scale-110 hover:bg-accent-deep active:scale-95"
                    }`}
                  >
                    <BagIcon width={16} height={16}/>
                  </button>
                </div>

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
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
