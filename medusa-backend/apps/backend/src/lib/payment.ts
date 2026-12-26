/**
 * What an order's payment collections actually say.
 *
 * Medusa's PaymentCollectionStatus is, in full:
 *
 *   not_paid · awaiting · authorized · partially_authorized ·
 *   partially_captured · canceled · failed · completed
 *
 * There is no "captured". A collection that has been paid in full reads
 * **completed** — that is what markPaymentCollectionAsPaid leaves behind, and
 * it is what every till sale in this shop carries. Two places in this codebase
 * were checking for "captured", a value that never occurs, and so read a shelf
 * full of paid orders as unpaid. The orders list said Төлөгдөөгүй against five
 * till sales that had been paid in cash at the counter.
 *
 * So the statuses live here, spelled once, with the names the shop uses.
 */

export type PayState =
  | "paid"        // the money is in
  | "partial"     // some of it is
  | "authorized"  // reserved, not taken
  | "unpaid"      // nothing yet
  | "failed"
  | "cancelled";

const str = (v: unknown) => String(v ?? "").trim();

/**
 * The strongest thing the collections say. An order can carry more than one —
 * a till sale that was partly refunded and re-rung carries two — and the
 * owner's question is "is this one settled?", so the best answer wins.
 */
export function payStateOf(collections: unknown): PayState {
  const cols: any[] = Array.isArray(collections) ? collections : [];
  if (!cols.length) return "unpaid";

  const seen = new Set(cols.map((c) => str(c?.status)));

  if (seen.has("completed")) return "paid";
  if (seen.has("partially_captured") || seen.has("partially_authorized")) return "partial";
  if (seen.has("authorized")) return "authorized";
  if (seen.has("failed")) return "failed";
  if (seen.has("not_paid") || seen.has("awaiting")) return "unpaid";
  if (seen.has("canceled")) return "cancelled";
  return "unpaid";
}

/** Settled in full. The only state that may be shown as Төлөгдсөн. */
export function isSettled(collections: unknown): boolean {
  return payStateOf(collections) === "paid";
}

/**
 * Enough for the goods to leave the shop.
 *
 * Authorized counts: the money is reserved against the card and capture
 * follows. Partial counts because the shop has historically shipped on a
 * deposit. This is the question the picking queue asks — a different question
 * from "is it settled", which is what the orders list prints.
 */
export function safeToShip(collections: unknown): boolean {
  const s = payStateOf(collections);
  return s === "paid" || s === "partial" || s === "authorized";
}
