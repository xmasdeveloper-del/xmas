import { LocaleLink as Link } from "@/components/LocaleLink";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { ProductCard } from "@/components/ProductCard";
import { ArrowRight, SearchIcon } from "@/components/Icons";
import { api } from "@/lib/api";
import { medusa } from "@/lib/medusa";
import { tFor, type Lang } from "@/lib/i18n";
import type { Product } from "@/lib/types";
import { typeOf, isType } from "@/lib/taxonomy";
import { SortSelect, TypeSelect, ShopFilters } from "./_ShopControls";
import { ShopGrid } from "./_ShopGrid";
import { Reveal } from "@/app/[lang]/_components/Reveal";
import type { Metadata } from "next";

// Reads searchParams (filters) → dynamic; product data is still fetch-cached.
export const dynamic = "force-dynamic";

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://xmas.mn").replace(/\/$/, "");

export function generateMetadata(
  { params, searchParams }: { params: { lang: Lang }; searchParams: { type?: string } },
): Metadata {
  const t = tFor(params.lang);
  const type = isType(searchParams.type) ? searchParams.type : undefined;
  const title = `${type ? t(`type.${type}`) : t("shop.titleAll")} — X-MAS`;
  const description = params.lang === "mn"
    ? "X-MAS дэлгүүрийн бүх бараа — Converse, UGG, The North Face. Пүүз, гутал, куртик. 100% оригинал, QPay-ээр төлнө."
    : "Browse all X-MAS products — Converse, UGG & The North Face. Sneakers, boots & down jackets. 100% authentic, pay with QPay.";
  const url = `${SITE}/${params.lang}/shop`;
  return {
    title,
    description,
    alternates: { canonical: url, languages: { mn: `${SITE}/mn/shop`, en: `${SITE}/en/shop` } },
    openGraph: { title, description, url, type: "website", siteName: "X-MAS" },
  };
}

const cats = ["all", "Converse", "Nike", "New Balance", "UGG", "The North Face", "ASICS", "Salomon", "Christian Dior"];

export default async function ShopPage({
  params,
  searchParams,
}: { params: { lang: Lang }; searchParams: { category?: string; sort?: string; q?: string; gender?: string; filter?: string; size?: string; color?: string; tech?: string; minPrice?: string; maxPrice?: string; type?: string } }) {
  const t = tFor(params.lang);
  // One request, not two. The page used to fetch the whole catalogue a second
  // time just to know which colour families existed — a second full load on
  // every filter click, for a rail nobody browsed by. Size replaced it, and
  // size comes out of the products already in hand.
  //
  // Resilient: a catalog outage degrades to the empty state, never a 500.
  const { data: all, total: allTotal } = await api.products.list({
    category: searchParams.category,
    sort: searchParams.sort,
    q: searchParams.q,
    gender: searchParams.gender,
    filter: searchParams.filter,
    // The colour rail is gone, but links people saved while it was there
    // carry ?color= — honour it rather than quietly showing them everything.
    color: searchParams.color,
    tech: searchParams.tech,
    minPrice: searchParams.minPrice,
    maxPrice: searchParams.maxPrice,
  }).catch(() => ({ data: [] as Product[], total: 0 }));

  // The earning rule, so every price can say what it is worth in points.
  const rules = await medusa.loyalty.settings().catch(() => null);

  // The type axis is applied here rather than in the API layer: it is derived
  // from each product's shape, which both backends already return.
  const activeType = isType(searchParams.type) ? searchParams.type : undefined;
  const activeSize = (searchParams.size || "").trim() || undefined;
  // In stock in that size, not merely listed in it: a filter that returns pairs
  // you cannot buy is worse than no filter.
  const hasSize = (p: Product, sz: string) =>
    (p.variants ?? []).some(v => v.size === sz && v.stock > 0)
    || (!p.variants?.length && (p.sizes ?? []).includes(sz));
  let products = activeType ? all.filter(p => typeOf(p) === activeType) : all;
  if (activeSize) products = products.filter(p => hasSize(p, activeSize));
  const total = activeType || activeSize ? products.length : allTotal;

  // Every size the catalogue actually carries, smallest first. Read off the
  // unsized list so choosing 42 never empties the row of sizes beside it.
  const sizePool = activeType ? all.filter(p => typeOf(p) === activeType) : all;
  const availableSizes = [...new Set(
    sizePool.flatMap(p => (p.variants?.length ? p.variants.filter(v => v.stock > 0).map(v => v.size) : p.sizes ?? [])),
  )].filter(Boolean).sort((x, y) => {
    const nx = Number(x), ny = Number(y);
    return Number.isFinite(nx) && Number.isFinite(ny) ? nx - ny : String(x).localeCompare(String(y));
  });

  // Every page of the shop is a flat grid. Arriving at Дэлгүүр used to hand
  // back three headed sections of eight with a "see more" under each, so the
  // one thing a visitor asked for — the shop — was the one thing they could
  // not see; the category had been chosen for them before they chose one. The
  // narrowing belongs in the controls, where it can be undone.
  const activeCategory = searchParams.category && searchParams.category !== "all"
    ? searchParams.category : undefined;

  return (
    <>
      <div className="px-3 pt-3 sm:px-4 sm:pt-4 lg:px-5 lg:pt-5 pb-2 mesh-light min-h-screen">
        <div className="max-w-[1280px] mx-auto">
          {/* Tell the nav which of its links this page is, so a brand page
              lights that brand instead of the generic Дэлгүүр. */}
          {/* The nav reads this rather than the query string, which would opt
              every page carrying it out of static rendering. Хямдрал lives in
              the query, so without it here the sale page was the one page in
              the shop whose own menu item never lit up. */}
          <Nav activeHref={`/${params.lang}/shop${
            searchParams.filter === "sale" ? "?filter=sale" : activeCategory ? `?category=${encodeURIComponent(activeCategory)}` : ""
          }`} />

          {/* Title */}
          <header className="mt-6 sm:mt-8">
            <Reveal>
              <div className="text-[11px] font-mono tracking-wider text-subtle flex items-center gap-2">
                <Link href="/" className="hover:text-ink uppercase">{t("bc.home")}</Link><span className="opacity-40">/</span>
                <span className="text-ink uppercase">{t("bc.shop")}</span><span className="opacity-40 mx-1">·</span><span>{total} {t("shop.items")}</span>
              </div>
              <h1 className="font-display text-[34px] sm:text-[52px] tracking-tight leading-[.95] uppercase mt-3">
                {activeCategory ? activeCategory : t("shop.titlePre")}{" "}
                <span className="text-accent">
                  {activeType ? t(`type.${activeType}`) : t("shop.titleAll")}
                </span>
              </h1>
            </Reveal>
          </header>

          {/* The filters stand beside the results rather than on top of them:
              a rail down the left on a desktop, a sheet behind one button on a
              phone. The brand row used to be a scrolling strip of pills above
              the grid, which left no room to say what else was being filtered. */}
          <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-7">
            <ShopFilters sizes={availableSizes} cats={cats} />

            <div className="min-w-0 flex-1">
              {/* What is on screen, and the order it is in. */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[13px] text-muted">
                  <span className="num-tabular font-semibold text-ink">{total}</span> {t("shop.items")}
                </p>
                <div className="flex items-center gap-2">
                  <TypeSelect/>
                  <SortSelect/>
                </div>
              </div>

              {products.length === 0 ? (
                <Reveal className="mt-6 bg-white border border-line rounded-2xl p-12 text-center">
                  <span className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-full bg-surface-2 text-ink/40">
                    <SearchIcon width={26} height={26}/>
                  </span>
                  <h3 className="font-display text-[22px]">{t("shop.emptyTitle")}</h3>
                  <p className="text-muted mt-2 text-sm max-w-[320px] mx-auto">{t("shop.emptyDesc")}</p>
                  <Link href="/shop" className="btn btn-primary mt-6 inline-flex">{t("shop.reset")} <ArrowRight width={14} height={14}/></Link>
                </Reveal>
              ) : (
                <ShopGrid products={products} rules={rules} />
              )}
            </div>
          </div>
        </div>
      </div>

      <Footer />
    </>
  );
}
