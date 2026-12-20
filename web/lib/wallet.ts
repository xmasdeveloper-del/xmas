import type { LoyaltyAccount } from "./medusa";

/**
 * Everything a shopper can spend, counted once.
 *
 * Points live in two places and the checkout was reading one while labelling
 * it with the other. The ledger holds what has been earned and not yet turned
 * into anything; pressing "use points" converts the balance into a single-use
 * code, which leaves the ledger and sits in the wallet until it is spent. Earn
 * more after that and you hold both — a code worth ₮49,500 and a balance of
 * 5,000 — and the panel showed the balance beside the code's value: "5,000
 * points, worth ₮49,500".
 *
 * Both figures were true. Together they were a lie. This adds them, so one
 * number stands for everything the shopper owns, and a point is a tugrik
 * wherever it is shown.
 *
 * Only fixed-amount codes count. A percentage code's `value` is a percent, not
 * money, and adding it here would be the same mistake in a different hat.
 */
export type Wallet = {
  /** Codes already minted and still good. Spend these before minting more. */
  held: string[];
  /** What those codes take off an order, in togrog. */
  heldWorth: number;
  /** Points still in the ledger, not yet turned into a code. */
  loose: number;
  /** Everything spendable, in points. */
  points: number;
  /** The same thing, in togrog. */
  worth: number;
};

const EMPTY: Wallet = { held: [], heldWorth: 0, loose: 0, points: 0, worth: 0 };

export function walletOf(account: LoyaltyAccount | null | undefined): Wallet {
  if (!account) return EMPTY;
  const pointValue = Math.max(1, Math.round(account.pointValue) || 1);
  const usable = (account.coupons || []).filter(
    c => c.state === "usable" && c.type === "fixed" && Number(c.value) > 0,
  );
  const heldWorth = usable.reduce((sum, c) => sum + Math.round(Number(c.value)), 0);
  const loose = Math.max(0, Math.floor(Number(account.balance) || 0));
  const points = loose + Math.round(heldWorth / pointValue);
  return { held: usable.map(c => c.code), heldWorth, loose, points, worth: points * pointValue };
}
