"use client";
import { useEffect, useState } from "react";
import { LocaleLink as Link } from "@/components/LocaleLink";
import { useAuth } from "@/lib/store";
import { useT } from "@/components/LangProvider";
import { api } from "@/lib/api";
import { POINTS_CHANGED } from "@/lib/points-events";
import { useLoyaltyRules } from "@/lib/useLoyaltyRules";
import { walletOf } from "@/lib/wallet";
import type { LoyaltyAccount } from "@/lib/medusa";

/**
 * Бонус — the points balance, in the bar, next to the account button.
 *
 * Points nobody can see are points nobody collects, so the balance sits in the
 * header rather than three clicks inside the account page. It is a link, not a
 * menu: a panel here only repeated what the points page already says in full,
 * and put a dropdown between the owner and the page they wanted.
 *
 * Signed out it still shows, at nought, and leads to the sign-in. A visitor
 * who has never collected a point is exactly the person the scheme is for, and
 * hiding it from them until they already had an account meant the one place it
 * could be noticed was the one place it never appeared.
 */

const nf = (n: number) => Math.round(n || 0).toLocaleString("en-US");

export function BonusMenu({ compact = false }: { compact?: boolean } = {}) {
  const t = useT();
  const token = useAuth(s => s.token);
  const user = useAuth(s => s.user);
  const [data, setData] = useState<LoyaltyAccount | null>(null);
  // Whether the shop is running the scheme at all. A signed-out visitor has no
  // account to read it from, and a chip for a scheme that is switched off would
  // promise something the shop no longer gives. On unless the shop says
  // otherwise: the scheme ships switched on, and a settings call that has not
  // answered yet is not a reason to take the chip off the bar.
  const rules = useLoyaltyRules();
  const enabled = rules?.enabled !== false;

  useEffect(() => {
    if (!token) { setData(null); return; }
    let dropped = false;
    const load = () => {
      api.loyalty.get(token)
        .then(d => { if (!dropped) setData(d); })
        // The bar must never break over points: no balance simply means no chip.
        .catch(() => { if (!dropped) setData(null); });
    };
    load();
    // Spending points on the account page changes this number too.
    window.addEventListener(POINTS_CHANGED, load);
    return () => { dropped = true; window.removeEventListener(POINTS_CHANGED, load); };
  }, [token]);

  const signedIn = !!user && !!token && !!data;
  if (!signedIn && !enabled) return null;
  // The same figure the checkout will spend — the ledger plus anything already
  // minted from it. The bar used to show only the ledger, so a shopper holding
  // a minted bonus saw a smaller number here than the checkout took off.
  const balance = signedIn ? walletOf(data).points : 0;

  return (
    <Link
      href={signedIn ? "/account?tab=points" : "/auth"}
      aria-label={`${t("bonus.title")}: ${nf(balance)}`}
      className={`flex shrink-0 items-center gap-1.5 rounded-pill border border-line bg-white/70 font-semibold uppercase tracking-[.1em] text-ink transition-all duration-200 ease-elegant hover:-translate-y-px hover:border-ink/30 ${
        compact ? "h-11 px-3 text-[12.5px]" : "px-3 py-2 text-[12px]"
      }`}
    >
      <SparkIcon />
      {!compact && <span className="hidden sm:inline">{t("bonus.title")}</span>}
      <span className="num-tabular">{nf(balance)}</span>
    </Link>
  );
}

function SparkIcon() {
  return (
    <svg width={13} height={13} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 2.6l2.4 5.9 5.9 2.4-5.9 2.4-2.4 5.9-2.4-5.9L3.7 10.9l5.9-2.4L12 2.6z"
        fill="currentColor" />
    </svg>
  );
}
