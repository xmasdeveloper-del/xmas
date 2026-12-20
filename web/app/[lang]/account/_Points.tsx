"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { api, money } from "@/lib/api";
import { useT } from "@/components/LangProvider";
import { useAuth, useToast } from "@/lib/store";
import { Skeleton } from "@/components/Skeleton";
import { CountUp } from "@/components/CountUp";
import type { LoyaltyAccount } from "@/lib/medusa";
import { POINTS_CHANGED } from "@/lib/points-events";
import { walletOf } from "@/lib/wallet";

/**
 * Оноо — the points tab.
 *
 * Spending points does not discount the cart. It mints a single-use code worth
 * `points × pointValue`, which is why this panel is built around one action:
 * turn a balance into a code you can read out at the till or paste at
 * checkout. Showing the code immediately, with a copy button, is the whole
 * point — a number that cannot be turned into anything is just a score.
 */

const EASE: [number, number, number, number] = [0.22, 0.61, 0.36, 1];
const nf = (n: number) => Math.round(n || 0).toLocaleString("en-US");

export function PointsPanel() {
  const t = useT();
  const token = useAuth(s => s.token);
  const showToast = useToast(s => s.show);

  const [data, setData] = useState<LoyaltyAccount | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState<string | null>(null);
  const liveRef = useRef<HTMLDivElement>(null);

  const load = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const d = await api.loyalty.get(token);
      setData(d);
      setFailed(null);
    } catch (e: any) {
      setFailed(e?.message || t("pts.loadError"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, [token]);


  const copy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      showToast(t("pts.copied").replace("{code}", code));
    } catch {
      // Clipboard blocked (http, or permission denied): the code is on screen,
      // so say so rather than failing silently.
      showToast(code);
    }
  };

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-[168px] rounded-[1.4rem]" />
        <Skeleton className="h-[120px] rounded-[1.4rem]" />
      </div>
    );
  }

  if (failed) {
    return (
      <div className="rounded-[1.4rem] border border-line bg-white p-6 text-center">
        <p className="text-sm text-muted">{failed}</p>
        <button onClick={() => void load()} className="mt-3 text-sm font-semibold underline">
          {t("pts.retry")}
        </button>
      </div>
    );
  }

  if (!data) return null;

  // What the checkout will actually spend: the ledger plus anything already
  // minted from it and not yet used.
  const wallet = walletOf(data);


  return (
    <div className="space-y-4">
      {/* The balance */}
      <motion.div
        initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: EASE }}
        className="relative overflow-hidden rounded-[1.4rem] p-6 text-white"
        style={{ background: "linear-gradient(135deg,#C8102E 0%,#7A0A1C 100%)" }}
      >
        {/* A soft disc behind the number — decoration only. */}
        <div aria-hidden className="pointer-events-none absolute -right-10 -top-16 h-56 w-56 rounded-full bg-white/10 blur-xl" />
        <div className="relative">
          <div className="text-[11px] font-semibold uppercase tracking-[.18em] text-white/70">{t("pts.balance")}</div>
          <div className="mt-1 flex items-end gap-2">
            <div className="font-display text-[44px] leading-none tracking-tight num-tabular">
              <CountUp value={wallet.points} format={nf} />
            </div>
            <div className="pb-1.5 text-sm font-semibold text-white/80">{t("pts.unit")}</div>
          </div>
          <div className="mt-1 text-sm text-white/80 num-tabular">≈ {money(wallet.worth)}</div>

          <div className="mt-4 text-xs text-white/80 num-tabular" ref={liveRef} aria-live="polite">
            {wallet.points > 0
              ? t("pts.spendable").replace("{amount}", money(wallet.worth))
              : t("co.pointsEarn")}
          </div>
        </div>
      </motion.div>

      {/* How it works, in the shop's own numbers */}
      <div className="rounded-[1.4rem] border border-line bg-white p-5">
        <h3 className="font-display text-[17px] tracking-tight">{t("pts.howTitle")}</h3>
        <ul className="mt-2 space-y-1.5 text-sm text-muted">
          <li className="num-tabular">
            {t("pts.how1").replace("{pct}", String(data.earnPercent)).replace("{points}", nf((100000 * data.earnPercent) / 100 / Math.max(1, data.pointValue)))}
          </li>
          <li className="num-tabular">{t("pts.how2").replace("{value}", money(data.pointValue))}</li>
        </ul>
        {!data.enabled && (
          <p className="mt-3 rounded-xl bg-surface-2 p-3 text-sm text-muted">{t("pts.paused")}</p>
        )}
      </div>

      {/* No code to make and none to keep.
          Turning points into a code by hand, copying it, and carrying it to
          the checkout was the shop's plumbing showing through: a code is how
          the cart applies a discount, not something anyone asked for. The
          checkout spends the balance on its own now, so this page is the
          balance, how it is earned, and where it went. */}

      {/* The ledger */}
      <div className="rounded-[1.4rem] border border-line bg-white p-5">
        <h3 className="font-display text-[17px] tracking-tight">{t("pts.historyTitle")}</h3>
        {data.entries.length === 0 ? (
          <p className="mt-2 text-sm text-muted">{t("pts.historyEmpty")}</p>
        ) : (
          <div className="mt-3 divide-y divide-line">
            {data.entries.map(e => (
              <div key={e.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold">
                    {e.kind === "earn" ? t("pts.kindEarn")
                      : e.kind === "redeem" ? t("pts.kindRedeem")
                      : e.kind === "revert" ? t("pts.kindRevert")
                      : t("pts.kindAdjust")}
                  </div>
                  <div className="tiny truncate">
                    {new Date(e.created_at).toLocaleDateString()}
                    {e.code ? ` · ${e.code}` : ""}
                    {e.note ? ` · ${e.note}` : ""}
                  </div>
                </div>
                <div className={`shrink-0 text-sm font-bold num-tabular ${e.points > 0 ? "text-green-700" : "text-muted"}`}>
                  {e.points > 0 ? "+" : ""}{nf(e.points)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
