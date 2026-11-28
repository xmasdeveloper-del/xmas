import { LocaleLink as Link } from "@/components/LocaleLink";

/**
 * The brands the shop carries, in one still row.
 *
 * It used to be a marquee that slid past on a loop. A logo that is moving is a
 * logo nobody can aim at, and the row is a set of links — eight names, read at
 * a glance, each one a way into that brand.
 */
const BRANDS = [
  { name: "Converse", href: "/shop?category=Converse", logo: "/brands/converse.svg" },
  { name: "Nike", href: "/shop?category=Nike", logo: "/brands/nike.svg" },
  { name: "New Balance", href: "/shop?category=New%20Balance", logo: "/brands/new-balance.svg" },
  { name: "UGG", href: "/shop?category=UGG", logo: "/brands/ugg.svg" },
  { name: "The North Face", href: "/shop?category=The%20North%20Face", logo: "/brands/the-north-face.svg" },
  { name: "Salomon", href: "/shop?category=Salomon", logo: "/brands/salomon.svg" },
  { name: "ASICS", href: "/shop?category=ASICS", logo: "/brands/asics.svg" },
];

export function BrandRow() {
  return (
    <section className="border-y border-line bg-white">
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-center gap-x-10 gap-y-6 px-5 py-7 sm:justify-between sm:gap-x-6 sm:px-8">
        {BRANDS.map(b => (
          <Link key={b.name} href={b.href} aria-label={b.name} className="group">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={b.logo}
              alt={b.name}
              draggable={false}
              className="h-7 w-auto max-w-[120px] select-none object-contain opacity-45 grayscale transition duration-300 group-hover:opacity-100 group-hover:grayscale-0 sm:h-8"
            />
          </Link>
        ))}
      </div>
    </section>
  );
}
