"use client";
import { LocaleLink as Link } from "@/components/LocaleLink";
import { usePathname } from "next/navigation";
import { HomeIcon, SearchIcon, BagIcon, UserIcon } from "./Icons";
import { useLang, useT } from "./LangProvider";

export function MobileTabBar() {
  const path = usePathname();
  const lang = useLang();
  const t = useT();

  // usePathname gives the real URL, which carries the locale ("/mn/shop"),
  // while these hrefs are locale-less because LocaleLink adds the prefix. The
  // two were compared directly, so nothing ever matched: no tab ever lit up,
  // Home looked dead, and the PDP's hide check — which compared the
  // locale-prefixed path against "/product/" — never fired either. Strip the
  // locale once, up front, and use that everywhere.
  const rel = path.replace(new RegExp(`^/${lang}(?=/|$)`), "") || "/";

  // Full-focus pages render their own bottom controls, or must not pull the
  // shopper away: the PDP has its sticky add-to-bag bar, and nothing should sit
  // under the QR while a payment is in progress.
  if (rel.startsWith("/product/") || rel.startsWith("/checkout/pay")) return null;

  const items = [
    { href: "/",         label: t("tab.home"), icon: HomeIcon },
    // Goes to the shop, like any other tab. It used to reach up and focus the
    // header's search box instead, which dropped that box's suggestion panel
    // over the hero and left the shopper on the page they were already on — a
    // tab that opens a menu on top of the page it sits under reads as a
    // misfire, not a destination. The shop page is the thing the shopper
    // wanted — the whole catalogue with its brand, type, price and sort
    // filters — and the header's magnifier is still there above it for a
    // typed search. The label stays Бараа хайх: it is what they go
    // there to do.
    { href: "/shop",     label: t("tab.shop"), icon: SearchIcon },
    { href: "/cart",     label: t("tab.cart"), icon: BagIcon },
    { href: "/account",  label: t("tab.me"),   icon: UserIcon },
  ];

  return (
    <nav className="lg:hidden fixed bottom-4 inset-x-4 z-40 bg-ink text-white rounded-pill p-2 flex justify-around items-center shadow-deep">
      {items.map(({ href, label, icon: Icon }) => {
        const active = href === "/" ? rel === "/" : rel === href || rel.startsWith(`${href}/`);
        return (
          <Link key={href} href={href} aria-label={label}
            aria-current={active ? "page" : undefined}
            // Tapping the tab you are already on should still do something —
            // take you back to the top rather than nothing at all.
            onClick={(e) => {
              if (!active) return;
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className={`flex items-center justify-center gap-2 h-11 rounded-pill text-[12px] font-semibold transition-all ${
              active ? "bg-accent text-ink px-5 flex-[1.4]" : "text-white/60 flex-1"
            }`}>
            <Icon width={19} height={19}/>
            {active && <span>{label}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
