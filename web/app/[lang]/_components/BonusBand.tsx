"use client";
import { useEffect, useState } from "react";
import { LocaleLink as Link } from "@/components/LocaleLink";
import { useAuth } from "@/lib/store";
import { useT } from "@/components/LangProvider";
import { api, money } from "@/lib/api";
import { POINTS_CHANGED } from "@/lib/points-events";
import type { LoyaltyAccount, LoyaltyRules } from "@/lib/medusa";

/**
 * The X BONUS band: the shop's own points scheme, stated once on the home
 * page. White, like the band and the shelves above it, so the foot of the page
 * reads as one surface; the dark pill is what the eye lands on.
 *
 * Signed in it shows the balance, which is the only number the holder cares
 * about. Signed out it shows the rule — what a purchase earns — because to
 * someone who has never collected a point, a balance of zero says nothing and
 * "3% back" says everything.
 */

const nf = (n: number) => Math.round(n || 0).toLocaleString("en-US");

export function BonusBand({ rules }: { rules: LoyaltyRules | null }) {
  const t = useT();
  const token = useAuth(s => s.token);
  const [data, setData] = useState<LoyaltyAccount | null>(null);

  useEffect(() => {
    if (!token) { setData(null); return; }
    let dropped = false;
    const load = () => {
      api.loyalty.get(token)
        .then(d => { if (!dropped) setData(d); })
        .catch(() => { if (!dropped) setData(null); });
    };
    load();
    window.addEventListener(POINTS_CHANGED, load);
    return () => { dropped = true; window.removeEventListener(POINTS_CHANGED, load); };
  }, [token]);

  if (rules && !rules.enabled) return null;

  const signedIn = !!token && !!data;

  return (
    <section className="pb-12 sm:pb-16">
      <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
        <div className="flex flex-col gap-5 rounded-[1.4rem] border border-line bg-white px-6 py-7 text-ink shadow-soft sm:flex-row sm:items-center sm:justify-between sm:px-9 sm:py-8">
          <div>
            <div className="font-strike text-[22px] italic tracking-tight sm:text-[26px]">X BONUS</div>
            {signedIn ? (
              <>
                <div className="mt-2 text-[12px] text-subtle">{t("bonus.myBalance")}</div>
                <div className="num-tabular text-[30px] font-bold leading-tight sm:text-[36px]">
                  {nf(data!.balance)} <span className="text-[16px] font-semibold text-subtle">{t("pts.unit")}</span>
                </div>
              </>
            ) : (
              <p className="mt-2 max-w-[460px] text-[13.5px] leading-relaxed text-muted">
                {rules
                  ? t("bonus.pitch")
                      .replace("{pct}", String(rules.earnPercent))
                      .replace("{value}", money(rules.pointValue))
                  : t("bonus.pitchPlain")}
              </p>
            )}
          </div>

          <Link
            href={signedIn ? "/account?tab=points" : "/auth"}
            className="inline-flex shrink-0 items-center justify-center rounded-pill bg-ink px-5 py-2.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-accent"
          >
            {signedIn ? t("bonus.history") : t("bonus.join")} →
          </Link>
        </div>
      </div>
    </section>
  );
}
