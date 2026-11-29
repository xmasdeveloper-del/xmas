"use client";
import { CheckIcon } from "@/components/Icons";
import { useT } from "@/components/LangProvider";
import { money } from "@/lib/api";

/**
 * The bonus-points panel on the checkout summary.
 *
 * Three states, and only one of them offers a button worth pressing.
 *
 *   collecting — the balance, a bar toward the minimum and how far short it
 *                is. A number on its own does not tell someone whether they
 *                are nearly there; a bar does, at a glance.
 *   ready      — what the points are worth against this order, and the accent
 *                button that spends them.
 *   applied    — a quiet confirmation and the way back out.
 *
 * The button stays on the card while it sleeps. The panel's job is to show
 * that the scheme exists, and a shopper on nought points who is shown nothing
 * learns nothing. It is plainly dead, though — outlined and grey, not a faded
 * orange that reads as a button having a bad day.
 *
 * It lives in its own file so it can be looked at: the checkout needs a cart,
 * a session and a priced order before it will draw anything, which is a lot to
 * assemble before you can tell whether a panel looks right.
 */
export function BonusPanel({
  balance,
  minRedeem,
  worth,
  canUse,
  busy,
  error,
  appliedCode,
  onUse,
  onClear,
}: {
  balance: number;
  minRedeem: number;
  /** What the points come to in money, for the ready state. */
  worth: number;
  canUse: boolean;
  busy: boolean;
  error?: string;
  /** Set once a bonus is on the order. */
  appliedCode?: string | null;
  onUse: () => void;
  onClear: () => void;
}) {
  const t = useT();
  const shortBy = Math.max(0, minRedeem - balance);

  if (appliedCode) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200/70 bg-emerald-50/70 px-3.5 py-3">
        <span className="flex items-center gap-2 text-[13px] font-semibold text-emerald-800">
          <span className="grid h-5 w-5 place-items-center rounded-full bg-emerald-600 text-white">
            <CheckIcon width={11} height={11}/>
          </span>
          {t("co.bonusOn")}
        </span>
        <button
          type="button"
          onClick={onClear}
          className="shrink-0 text-[12px] font-medium text-emerald-800/70 underline underline-offset-2 transition-colors hover:text-emerald-900"
        >
          {t("co.bonusOff")}
        </button>
      </div>
    );
  }

  return (
    <div className={`rounded-xl border p-3.5 transition-colors ${canUse ? "border-accent/30 bg-accent-soft/40" : "border-line bg-surface-2/60"}`}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="whitespace-nowrap text-[10.5px] font-semibold uppercase tracking-[.14em] text-subtle">
          {t("co.pointsTitle")}
        </span>
        <span className="num-tabular shrink-0 text-[17px] font-bold leading-none text-ink">
          {Math.round(balance).toLocaleString("en-US")}
          <span className="ml-1 text-[11px] font-semibold text-subtle">{t("pts.unit")}</span>
        </span>
      </div>

      {canUse ? (
        <div className="num-tabular mt-1.5 text-[12.5px] font-medium text-ink/70">
          {t("co.pointsWorth").replace("{amount}", money(worth))}
        </div>
      ) : (
        <>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-mist" aria-hidden>
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-500 ease-elegant"
              // An empty bar is empty. A floor under the fill turned nought
              // points into a stray orange speck that read as a rendering
              // fault; it only applies once there is something to show.
              style={{ width: balance <= 0 ? "0%" : `${Math.min(100, Math.max(5, (balance / Math.max(1, minRedeem)) * 100))}%` }}
            />
          </div>
          <div className="num-tabular mt-2 text-[12px] text-subtle">
            {t("co.pointsNeed").replace("{n}", Math.round(shortBy).toLocaleString("en-US"))}
          </div>
        </>
      )}

      <button
        type="button"
        onClick={onUse}
        disabled={busy || !canUse}
        className={`mt-3 w-full rounded-lg py-2.5 text-[12.5px] font-semibold uppercase tracking-[.06em] transition-all duration-200 ease-elegant ${
          canUse
            ? "bg-accent text-white hover:bg-accent-deep active:scale-[.99]"
            : "cursor-not-allowed bg-white text-ink/30 ring-1 ring-inset ring-line"
        }`}
      >
        {busy ? "…" : t("co.pointsUse")}
      </button>

      {error && <div className="mt-2 text-[12px] text-red-600">{error}</div>}
    </div>
  );
}
