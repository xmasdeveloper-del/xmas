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
    // The magnifier says search, so the tab says search and does it: it puts
    // the cursor in the bar’s own box on the way to the shop. Calling it
    // Дэлгүүр next to a magnifier, on a bar whose first tab is already the
    // shop’s front door, named the same place twice and offered no way in to
    // the one thing the icon promised.
    { href: "/shop",     label: t("tab.shop"), icon: SearchIcon, search: true },
    { href: "/cart",     label: t("tab.cart"), icon: BagIcon },
    { href: "/account",  label: t("tab.me"),   icon: UserIcon },
  ];

  // The box is already at the top of this page — the bar carries it at every
  // width below lg — so the tab goes to it rather than to another page first.
  //
  // That is not only shorter: a phone raises its keyboard for focus() only
  // while it is still handling the tap that asked for it. Navigating first and
  // focusing afterwards unmounts the box and spends the gesture, which is why
  // the first attempt landed on the shop with the cursor nowhere. Returns
  // false when there is no box, and then the tab behaves as a plain link.
  const focusSearch = () => {
    const el = document.querySelector<HTMLInputElement>("[data-search-input]");
    if (!el) return false;
    window.scrollTo({ top: 0, behavior: "smooth" });
    el.focus();
    el.select();
    return true;
  };

  return (
    <nav className="lg:hidden fixed bottom-4 inset-x-4 z-40 bg-ink text-white rounded-pill p-2 flex justify-around items-center shadow-deep">
      {items.map(({ href, label, icon: Icon, search }) => {
        const active = href === "/" ? rel === "/" : rel === href || rel.startsWith(`${href}/`);
        return (
          <Link key={href} href={href} aria-label={label}
            aria-current={active ? "page" : undefined}
            // Tapping the tab you are already on should still do something —
            // take you back to the top rather than nothing at all.
            onClick={(e) => {
              if (search) { if (focusSearch()) e.preventDefault(); return; }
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
