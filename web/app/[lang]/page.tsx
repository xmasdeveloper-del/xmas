import { LocaleLink as Link } from "@/components/LocaleLink";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { Photo } from "@/components/Photo";
import type { Product } from "@/lib/types";
import { backdropFor } from "@/lib/backdrops";
import { orDefault } from "@/lib/cms-text";
import { api } from "@/lib/api";
import { Reveal } from "./_components/Reveal";
import { Parallax } from "./_components/Parallax";
import { ScrollProgress } from "./_components/ScrollProgress";
import { BrandRow } from "./_components/BrandRow";
import { ShelfGrid } from "./_components/ShelfGrid";
import { SaleBand } from "./_components/SaleBand";
import { BonusBand } from "./_components/BonusBand";
import { HeroEditorial } from "./_components/HeroEditorial";
import { HeroRail } from "./_components/HeroRail";
import { PromoBanner } from "./_components/PromoBanner";
import { RAIL_SHOTS } from "@/lib/hero-side-shots";
import { tFor, type Lang } from "@/lib/i18n";
import { typeOf } from "@/lib/taxonomy";

export const revalidate = 300;

// The wall loops each column, so one or two reviews read as the same card
// repeated. Below this it stays hidden and the page simply has no wall.
const MIN_WALL = 3;
const wrap = "mx-auto max-w-[1280px] px-5 sm:px-8";

export default async function HomePage({ params }: { params: { lang: Lang } }) {
  const t = tFor(params.lang);
  const [res, testimonials, cms, rules] = await Promise.all([
    api.products.list({}).catch(() => ({ data: [] as Product[] })),
    api.reviews.latest(12),
    // Homepage copy and images the owner edits in the admin. Null when the CMS
    // is unreachable or untouched, which leaves the hero on its own wording.
    api.cms.homepage().catch(() => null),
    // The published points rules, so every price can say what it earns. A
    // shop that cannot read them simply shows no points.
    api.loyalty.settings().catch(() => null),
  ]);
  const all = res.data;

  // Every product is a transparent cutout, so the whole catalogue reads
  // cleanly on the white canvas; the landing page is still sneaker-led.
  const cutouts = all;
  const sneakers = cutouts.filter(p =>
    p.category === "Converse" || p.category === "New Balance" || p.shape === "sneaker");
  const pool = sneakers.length >= 4 ? sneakers : cutouts;

  const bySlug = (...slugs: string[]) => slugs.map(s => pool.find(p => p.slug === s)).find(Boolean);
  const nth = (i: number) => pool[i % Math.max(pool.length, 1)];

  // The hero tile is the tallest frame on the page, so it wants a shot that is
  // nearly as tall as it is wide — the flat side-profile cutouts letterbox there.
  // `lead` floats the chosen shot to the front of a row, leaving the rest intact.
  const HERO_MEN = "converse-chuck70-hi-black";
  const HERO_WOMEN = "converse-chuck-low-black-stars";
  const lead = (list: Product[], slug: string) => {
    const i = list.findIndex(p => p.slug === slug);
    return i < 1 ? list : [list[i], ...list.slice(0, i), ...list.slice(i + 1)];
  };

  const men = lead(pool.filter(p => p.gender === "Men" || p.gender === "Unisex"), HERO_MEN);
  const women = lead(pool.filter(p => p.gender === "Women" || p.gender === "Unisex"), HERO_WOMEN);

  // The hero rail is a clothing rail, so it hangs the outerwear — куртик and
  // парка, which are cut out standing upright and fill a hanger the way the
  // rail expects. Footwear is photographed lying on its side: hung from a rail
  // it reads as a shoe pinned to a wall, and leaves the rail standing in a
  // hole because a wide photo barely covers the top of its hanging box.
  //
  // Brand by brand rather than straight off the top, so the rail says what the
  // shop carries instead of showing six of the same parka.
  const railPicks = (() => {
    const coats = cutouts.filter(p => (p.shape === "jacket" || p.shape === "parka") && p.image);
    // A piece with a side photo hangs properly and turns to face you; one
    // without can only show its front shot edge-on, which is a sliver. Put the
    // photographed ones on the rail first and only pad with the rest if there
    // are too few to fill it.
    const withSide = coats.filter(p => RAIL_SHOTS.has(p.slug));
    const ordered = withSide.length >= 5 ? withSide : [...withSide, ...coats.filter(p => !RAIL_SHOTS.has(p.slug))];
    const byBrand = new Map<string, Product[]>();
    for (const p of ordered) {
      const list = byBrand.get(p.category) ?? [];
      list.push(p);
      byBrand.set(p.category, list);
    }
    const lanes = [...byBrand.values()];
    const out: Product[] = [];
    for (let round = 0; out.length < 9 && lanes.some(l => l[round]); round++) {
      for (const lane of lanes) {
        const pick = lane[round];
        if (pick && out.length < 9) out.push(pick);
      }
    }
    return out;
  })();

  // The homepage's own shelves, one per brand the shop leads with. Driven by
  // the live catalogue, so a brand that sells out simply stops having a shelf
  // instead of leaving an empty heading behind.
  const BRAND_ROWS = ["Nike", "Converse", "UGG"] as const;
  // Converse is shown on the warp ring instead of the coverflow strip — the
  // owner picked that treatment for it. One brand, deliberately: the effect
  // reads as a centrepiece and stops being one if every shelf does it.
  const WARP_BRAND = "Converse";
  const brandRows = BRAND_ROWS
    .map(name => ({ name, products: cutouts.filter(p => p.category === name).slice(0, 12) }))
    .filter(row => row.products.length > 0);

  const uggs = cutouts.filter(p => p.category === "UGG").slice(0, 15);

  // Where the hero's button goes: the pieces hanging on the rail, not the whole
  // shop. When the rail happens to carry one brand — as it does while the
  // outerwear is all The North Face — the link narrows to that brand too, so
  // what opens is what was just being looked at.
  // The two shelves. Footwear is the shop's bulk, so it leads; outerwear is
  // the winter half. Five each — the sixth would wrap to a second row and the
  // link under the heading is there for the rest.
  const footwear = cutouts.filter(p => typeOf(p) === "sneakers" || typeOf(p) === "boots").slice(0, 5);
  const outerwear = cutouts.filter(p => typeOf(p) === "jackets").slice(0, 5);

  const railBrands = new Set(railPicks.map(p => p.category));
  const railHref = `/shop?type=jackets${railBrands.size === 1 ? `&category=${encodeURIComponent([...railBrands][0])}` : ""}`;

  // A high-top reads as ankle support, which is what this band's copy claims;
  // the previous pick was an awkwardly angled pair.
  // What is actually reduced. A product is on sale when the admin has put an
  // old price on it (Бараа → Хуучин үнэ) and that price is above what it
  // sells for. The band used to pick a fixed pair and invent "−30%" by
  // dividing its price by 0.7 — a discount nobody had given, on a button that
  // led to an empty page. With nothing marked down, the shop says nothing.
  const onSale = all.filter(p => p.was != null && p.was > p.price);
  const saleShelf = onSale.slice(0, 5);
  const saleProduct = onSale[0];

  const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://xmas.mn").replace(/\/$/, "");
  const structuredData = [
    { "@context": "https://schema.org", "@type": "Organization", name: "X-MAS", url: SITE, logo: `${SITE}/icon.png` },
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
      <ScrollProgress />

      <div className="min-h-screen bg-white">
        <Nav />

        {/* ===================== HERO =====================
            The rail: the shop's own stock hanging in a row, one pair turned to
            the front at a time. Copy still comes from the Контент page.
            The editorial hero it replaced is still in _components/HeroEditorial
            — swap the two lines below to go back to it. */}
        <HeroRail products={railPicks} lang={params.lang} cms={cms} href={railHref} />
        {/* <HeroEditorial lang={params.lang} reviews={testimonials} cms={cms} /> */}

        {/* ===== PROMO BAND — only when the owner has switched one on ===== */}
        <PromoBanner promo={cms?.promo} lang={params.lang} />

        {/* The brands the shop carries, as links rather than a moving strip. */}
        <BrandRow />

        {/* ===================== SHELVES =====================
            Two grids, footwear then outerwear, each with the way through to
            the rest of it. They replace three sliding brand strips and the
            bento rows: a grid shows what it has instead of parading it. */}
        <ShelfGrid
          title={t("home.footwear")}
          cta={t("home.allFootwear")}
          href="/shop?type=sneakers"
          products={footwear}
          rules={rules}
        />
        {saleShelf.length > 0 && (
          <ShelfGrid
            title={t("home.saleShelf")}
            cta={t("home.allSale")}
            href="/shop?filter=sale"
            products={saleShelf}
            rules={rules}
          />
        )}
        <ShelfGrid
          title={t("home.outerwear")}
          cta={t("home.allOuterwear")}
          href="/shop?type=jackets"
          products={outerwear}
          rules={rules}
          swatch
        />

        {/* One band for what is reduced, with the price on it. */}
        <SaleBand
          product={saleProduct}
          image={cms?.bands?.[0]?.img}
          cta={t("home.allSale")}
          href="/shop?filter=sale"
          oldPrice={saleProduct?.was}
        />

        {/* The points scheme: a balance for a member, the rule for everyone else. */}
        <BonusBand rules={rules} />
      </div>

      <Footer />
    </>
  );
}

/* ---------- helpers ---------- */

function FeatureBand({ product, title, desc, cta, href, reverse, image, imageAlt }: {
  product?: Product; title: string; desc: string; cta: string; href: string; reverse?: boolean;
  /** An owner-chosen photograph; falls back to the product's own shot. */
  image?: string; imageAlt?: string;
}) {
  // Stand the shot on the same generated studio plate the product cards use,
  // with a breath of the product's own accent over it and a hairline inner ring
  // — so this band reads as part of the same system instead of a flat grey tile.
  const accent = product?.accent ?? "#161515";
  return (
    <section className="border-t border-line">
      <div className={`${wrap} grid grid-cols-1 items-center gap-10 py-16 sm:py-20 lg:grid-cols-2 lg:gap-14`}>
        <Reveal blur className={reverse ? "lg:order-2" : ""}>
          <div
            className="relative aspect-[3/2] overflow-hidden rounded-[1.75rem] shadow-card ring-1 ring-ink/[.06]"
            style={{
              backgroundImage: `linear-gradient(160deg, ${accent}22 0%, ${accent}0A 55%, transparent 100%), url(${backdropFor(product?.category ?? "Converse")})`,
              backgroundSize: "cover, cover",
              backgroundPosition: "center, center",
            }}
          >
            <Parallax amount={16} className="relative block h-full w-full">
              <Photo src={image || product?.image} alt={imageAlt || title} sizes="(max-width:1024px) 92vw, 46vw"
                imgClassName={`${image ? "object-cover" : "object-contain p-6 drop-shadow-[0_30px_34px_rgba(22,21,21,.28)]"}`} />
            </Parallax>
          </div>
        </Reveal>
        <Reveal delay={0.08} className={reverse ? "lg:order-1" : ""}>
          <h2 className="h-strike-2 text-ink">{title}</h2>
          <p className="mt-4 max-w-[460px] text-[14px] leading-relaxed text-ink/65">{desc}</p>
          <Link href={href} className="pill-cta mt-8">{cta}</Link>
        </Reveal>
      </div>
    </section>
  );
}
