"use client";
import { useEffect, useState } from "react";
import { medusa, type LoyaltyRules } from "./medusa";

/**
 * The shop's earning rule, on the client, fetched once per page.
 *
 * Several places want it — the chip in the bar, the quick-view panel — and
 * each fetching for itself meant the same answer pulled down two or three
 * times on one page. The promise is kept at module scope, so the second
 * caller joins the first one's request instead of starting another.
 */
let pending: Promise<LoyaltyRules | null> | null = null;

function load(): Promise<LoyaltyRules | null> {
  if (!pending) pending = medusa.loyalty.settings().catch(() => null);
  return pending;
}

export function useLoyaltyRules(): LoyaltyRules | null {
  const [rules, setRules] = useState<LoyaltyRules | null>(null);
  useEffect(() => {
    let dropped = false;
    load().then(r => { if (!dropped) setRules(r); });
    return () => { dropped = true; };
  }, []);
  return rules;
}
