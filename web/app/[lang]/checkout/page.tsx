"use client";
import { LocaleLink as Link } from "@/components/LocaleLink";
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { Nav } from "@/components/Nav";
import { CheckIcon } from "@/components/Icons";
import { Photo } from "@/components/Photo";
import { useCart, useToast, useAuth } from "@/lib/store";
import { useT, useLang } from "@/components/LangProvider";
import { api, money } from "@/lib/api";
import { POINTS_CHANGED } from "@/lib/points-events";
import type { LoyaltyAccount } from "@/lib/medusa";
import { medusa } from "@/lib/medusa";
import { botxon } from "@/lib/botxon";

const EASE: [number, number, number, number] = [0.22, 0.61, 0.36, 1];

export default function CheckoutPage() {
  const router = useRouter();
  const t = useT();
  const lang = useLang();
  const items = useCart(s => s.items);
  const showToast = useToast(s => s.show);
  const user = useAuth(s => s.user);
  const token = useAuth(s => s.token);
  const [email, setEmail] = useState("");
  // One delivery, priced by Medusa. The shop has a single shipping option and
  // its fee is set in the admin, so there is nothing for the shopper to choose
  // — the page picks the option and only reports what it costs.
  const [shipOptions, setShipOptions] = useState<{ id: string; name: string; amount: number }[]>([]);
  const [shipOptionId, setShipOptionId] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [mounted, setMounted] = useState(false);
  // Bonus points. There is no discount-code box: points are the only thing a
  // shopper can take off an order, so the page spends them itself. The code
  // that carries the money is minted behind the scenes and never shown.
  const [bonusCode, setBonusCode] = useState<string | null>(null);
  const [bonus, setBonus] = useState<{ itemTotal: number; discountTotal: number; shippingTotal: number; total: number } | null>(null);
  const [bonusBusy, setBonusBusy] = useState(false);
  const bonusRef = useRef(false);
  const [bonusErr, setBonusErr] = useState("");
  const [points, setPoints] = useState<LoyaltyAccount | null>(null);
  const [quote, setQuote] = useState<{ itemTotal: number; shippingTotal: number; discountTotal: number; total: number } | null>(null);
  useEffect(() => { setMounted(true); if (user?.email) setEmail(e => e || user.email); }, [user]);

  const localSubtotal = items.reduce((a, b) => a + b.price * b.qty, 0);
  const lineItemsFor = () => items.filter(i => i.variantId).map(i => ({ variantId: i.variantId!, quantity: i.qty }));

  // Fetch the real, priced delivery option once the cart items are known.
  useEffect(() => {
    const li = lineItemsFor();
    if (!mounted || li.length === 0 || shipOptions.length) return;
    let cancelled = false;
    medusa.shippingQuote(li)
      .then(opts => { if (!cancelled && opts.length) { setShipOptions(opts); setShipOptionId(id => id || opts[0].id); } })
      .catch(() => {});
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted, items]);

  // The order priced WITHOUT the bonus. This is the baseline, and it is fetched
  // whether or not points are on the order, because the bonus line is the
  // difference between this total and the one with the bonus on it — not
  // anything Medusa reports as a discount. An emptied basket clears it, or the
  // summary would go on quoting a cart that is gone.
  useEffect(() => {
    if (!mounted) return;
    const li = lineItemsFor();
    if (!li.length) { setQuote(null); return; }
    let cancelled = false;
    medusa.quoteCart({ items: li, shippingOptionId: shipOptionId || undefined })
      .then(q => { if (!cancelled) setQuote(q); })
      .catch(() => {});
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted, items, shipOptionId]);

  const selectedShip = shipOptions.find(o => o.id === shipOptionId);

  // The summary, built so the four lines actually add up.
  //
  // It does NOT show Medusa's discount_total. That figure counts every
  // promotion the shop happens to be running — a free-delivery rule, say —
  // and those are already inside the item and delivery figures beside it, so
  // printing it as well subtracts the same money twice and leaves a total that
  // does not follow from the lines above it. Worse, labelled "Бонус оноо" it
  // told a shopper who had pressed nothing that their points had been spent.
  //
  // The bonus line is measured instead: what the order costs with the bonus
  // on it, against what it costs without. Nothing to show until the shopper
  // asks for it, and what is shown is exactly what the button saved them.
  const base = quote;
  const subtotal = base ? base.itemTotal : localSubtotal;
  const shipping = base ? base.shippingTotal : (selectedShip ? selectedShip.amount : 0);
  const total = bonus ? bonus.total : (base ? base.total : localSubtotal + shipping);
  const discount = bonus && base ? Math.max(0, base.total - bonus.total) : 0;

  // The signed-in customer's points. Nothing is taken off the order here:
  // points only come off when the shopper presses the button, because money
  // leaving their account without them asking is not a kindness.
  useEffect(() => {
    if (!token) { setPoints(null); setBonusCode(null); setBonus(null); return; }
    let dropped = false;
    api.loyalty.get(token)
      .then(d => { if (!dropped) setPoints(d); })
      // Points are a bonus on this page; a failure here must not disturb a
      // checkout in progress.
      .catch(() => { if (!dropped) setPoints(null); });
    return () => { dropped = true; };
  }, [token]);

  // A bonus they already hold from an earlier redemption — points that have
  // left the balance and are waiting to be spent.
  const held = points?.coupons.find(c => c.state === "usable") ?? null;

  // Put the bonus on this order. If they are holding one it is used; otherwise
  // the balance is turned into one first. Either way it is minted and kept, so
  // a failure to put it on the order costs nothing — it is still there next
  // time.
  async function useBonus() {
    // A ref, not the busy flag: state read from a stale closure would let a
    // second press through and mint a second bonus out of the same balance.
    if (!token || !points || bonusRef.current) return;
    bonusRef.current = true;
    setBonusBusy(true);
    setBonusErr("");
    try {
      const code = held ? held.code : (await api.loyalty.redeem(token, points.balance)).code;
      await applyBonus(code);
      if (!held) {
        const fresh = await api.loyalty.get(token).catch(() => null);
        if (fresh) setPoints(fresh);
        // The header carries the same balance.
        window.dispatchEvent(new Event(POINTS_CHANGED));
      }
    } catch (e: any) {
      setBonusErr(e?.message || t("pts.redeemError"));
    } finally {
      bonusRef.current = false;
      setBonusBusy(false);
    }
  }

  // Price the order with the bonus on it. Note it does not touch bonusBusy:
  // that flag belongs to the button that spends the points, and releasing it
  // here would re-enable the button while the spend was still in flight.
  async function applyBonus(code: string) {
    const c = code.trim();
    if (!c) return;
    const li = lineItemsFor();
    // Nothing left to price: drop the figures rather than keep quoting a
    // basket that no longer exists.
    if (li.length === 0) { setBonus(null); return; }
    setBonusErr("");
    try {
      const res = await medusa.previewPromo({ items: li, shippingOptionId: shipOptionId || undefined, promoCode: c });
      if (!res.valid) { setBonus(null); setBonusCode(null); setBonusErr(t("pts.redeemError")); return; }
      setBonus({ itemTotal: res.itemTotal, discountTotal: res.discountTotal, shippingTotal: res.shippingTotal, total: res.total });
      setBonusCode(res.code);
    } catch { /* leave the order at full price rather than guess */ }
  }

  // Changing the basket — or the delivery landing after the bonus went on —
  // re-prices the bonus too. Without the delivery in these dependencies a
  // bonus pressed before the shipping quote arrived would keep showing a total
  // with no delivery in it, and the invoice would come to more than the page
  // said.
  useEffect(() => {
    if (!bonusCode) return;
    void applyBonus(bonusCode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, shipOptionId]);

  // Take the bonus back off this order. The points are already spent, so the
  // bonus stays in the customer's account and is offered again next time.
  function clearBonus() { setBonus(null); setBonusCode(null); setBonusErr(""); }

  // Inline validation — custom messages (consistent with the design) instead of
  // the browser's native popups. Returns true when the form is good to submit.
  function validate(fd: FormData): boolean {
    const er: Record<string, string> = {};
    // Only the four fields the shop actually needs to deliver: name, address,
    // city and phone. No email (synthesised from the phone below), no surname
    // or postcode.
    for (const f of ["first_name", "address_1", "city"]) {
      if (!String(fd.get(f) || "").trim()) er[f] = t("common.required");
    }
    const phone = String(fd.get("phone") || "").trim();
    if (!phone) er.phone = t("common.required");
    else if (!/^[0-9+()\-\s]{6,}$/.test(phone)) er.phone = t("co.phoneInvalid");
    setErrors(er);
    return Object.keys(er).length === 0;
  }

  async function place(e: React.FormEvent) {
    e.preventDefault();
    if (items.length === 0) return showToast(t("toast.cartEmpty"));
    const lineItems = items.filter(i => i.variantId).map(i => ({ variantId: i.variantId!, quantity: i.qty }));
    if (lineItems.length === 0) return showToast(t("toast.readd"));

    const fd = new FormData(e.target as HTMLFormElement);
    if (!validate(fd)) {
      setFormError(t("co.checkFields"));
      // Bring the first invalid field into view for the user.
      (e.target as HTMLFormElement).querySelector<HTMLElement>("[aria-invalid='true']")?.scrollIntoView({ block: "center" });
      return;
    }
    setFormError("");
    const phoneVal = String(fd.get("phone") || "").trim();
    const address = {
      first_name: String(fd.get("first_name") || "Customer"),
      last_name: "",
      address_1: String(fd.get("address_1") || ""),
      city: String(fd.get("city") || ""),
      postal_code: "",
      country_code: "mn",
      phone: phoneVal,
    };
    // Medusa needs an email to open a cart, but the shop doesn't collect one —
    // so derive a stable address from the phone. A logged-in customer's real
    // email still wins when we have it.
    const orderEmail =
      email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        ? email
        : `${phoneVal.replace(/\D/g, "") || "guest"}@xmas.mn`;

    setBusy(true);
    try {
      // 1. Build the Medusa cart (not completed yet)
      const { cartId, total: cartTotal } = await medusa.prepareCart({ email: orderEmail, items: lineItems, shippingOptionId: shipOptionId || undefined, address, token: token ?? undefined, promoCode: bonusCode ?? undefined });
      // 2. Create a Botxon invoice (QPay / bank apps) — money to the merchant's QPay.
      const invoice = await botxon.createInvoice({ cartId, amount: cartTotal, email: orderEmail, shippingMethod: "standard", description: "X-MAS" });
      // 3. Stash QR + deeplinks for the pay page, then show the QR and poll status.
      try { sessionStorage.setItem(`botxon_inv_${invoice.invoiceId}`, JSON.stringify({ ...invoice, amount: cartTotal })); } catch { /* private mode */ }
      router.push(`/${lang}/checkout/pay?inv=${encodeURIComponent(invoice.invoiceId)}`);
    } catch (err: any) {
      const msg = err.message || t("toast.payFailed");
      showToast(msg);
      setFormError(msg);
      setBusy(false);
    }
  }

  // The points panel is shown to every signed-in shopper while the scheme is
  // running — not only to those who can spend today. Hiding it from someone on
  // nought points tells them nothing; showing it with the button asleep and
  // the shortfall spelled out tells them what the scheme is and how close they
  // are to it. Spending is the stricter question: a bonus already in hand, or
  // a balance that has reached the minimum.
  const bonusWorth = held?.value ?? (points ? points.balance * points.pointValue : 0);
  const showBonus = !!points && points.enabled;
  const canUse = showBonus && !bonusCode && (!!held || points!.balance >= points!.minRedeem);
  const shortBy = points ? Math.max(0, points.minRedeem - points.balance) : 0;

  return (
    <>
      <div className="px-3 pt-3 sm:px-4 sm:pt-4 lg:px-5 lg:pt-5 pb-2 mesh-light min-h-screen">
        <div className="max-w-[1100px] mx-auto">
          <Nav />

        <div className="text-[11px] font-mono tracking-wider text-subtle flex items-center gap-2 mt-6">
          <Link href="/cart" className="hover:text-ink uppercase">{t("bc.cart")}</Link><span className="opacity-40">/</span><span className="text-ink uppercase">{t("bc.checkout")}</span>
        </div>

        <h1 className="h-strike-2 mt-3 mb-6 text-ink">{t("co.titlePre")}<span className="text-accent">{t("co.titleAccent")}</span></h1>

        <div className="no-scrollbar mb-8 flex items-center gap-2 overflow-x-auto rounded-2xl border border-line bg-white px-4 py-3 sm:gap-3 sm:px-6">
          <Step n={1} label={t("co.cart")} done/>
          <Sep done/>
          <Step n={2} label={t("co.information")} active/>
          <Sep/>
          <Step n={3} label={t("co.payment")}/>
          <Sep/>
          <Step n={4} label={t("co.confirm")}/>
        </div>

        <form onSubmit={place} noValidate aria-busy={busy}
          onInput={(e) => { const el = e.target as HTMLInputElement; if (el.name && errors[el.name]) setErrors(prev => ({ ...prev, [el.name]: "" })); }}
          className="grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-5 lg:gap-8 pb-10">
          <div>
            <FormCard title={t("co.shippingAddress")} i={0}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <Field label={t("co.name")} required error={errors.first_name}><input name="first_name" placeholder="Бат" aria-invalid={!!errors.first_name}/></Field>
                <Field label={t("co.phone")} required error={errors.phone}><input name="phone" type="tel" inputMode="tel" placeholder="+976 …" aria-invalid={!!errors.phone}/></Field>
                <Field label={t("co.city")} required error={errors.city}><input name="city" placeholder="Улаанбаатар" aria-invalid={!!errors.city}/></Field>
                <Field label={t("co.addressDetail")} full required error={errors.address_1}><input name="address_1" placeholder={t("co.addressPh")} aria-invalid={!!errors.address_1}/></Field>
              </div>
            </FormCard>

            {/* No delivery-method card: the shop runs one delivery, and its fee
                is set in the admin. A one-choice radio list is only friction,
                and the fee is already on the summary beside the total.
                No payment card either: QPay is the only method and its QR is
                the next page. */}

            {formError && (
              <div role="alert" className="mb-3 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-700">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" className="mt-0.5 shrink-0" aria-hidden><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg>
                <span>{formError}</span>
              </div>
            )}
            <button disabled={busy} type="submit" className="btn btn-primary w-full justify-center h-[60px] text-base disabled:opacity-60">
              {busy ? (
                <><span className="w-5 h-5 rounded-full border-2 border-ink/25 border-t-ink animate-spin"/> {t("co.starting")}</>
              ) : (
                <>{t("co.payWire")} <span className="arrow-cap"><CheckIcon width={14} height={14}/></span></>
              )}
            </button>
            <p className="tiny text-center mt-3.5">
              {t("co.termsPre")}{" "}
              <Link href="/terms" className="underline hover:text-ink">{t("foot.terms")}</Link>,{" "}
              <Link href="/privacy" className="underline hover:text-ink">{t("foot.privacy")}</Link>{t("co.termsPost")}
            </p>
          </div>

          <aside className="card p-7 h-fit lg:sticky lg:top-6">
            <h3 className="hd-3">{t("co.order")}</h3>
            <div className="my-3.5 py-3.5 border-t border-b border-border">
              {mounted && items.map(it => (
                <div key={it.id} className="flex items-center gap-3 py-2.5">
                  <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-line bg-white">
                    <Photo src={it.image} alt="" sizes="64px" imgClassName="object-contain p-1.5" />
                    <span className="absolute -right-1 -top-1 grid h-5 min-w-[20px] place-items-center rounded-full bg-ink px-1 text-[10px] font-bold text-white num-tabular">{it.qty}</span>
                  </div>
                  <span className="min-w-0 flex-1 text-[13px] leading-snug text-ink/80">{it.name}</span>
                  <span className="shrink-0 text-[13px] font-semibold num-tabular">{money(it.price * it.qty)}</span>
                </div>
              ))}
            </div>

            {/* Bonus points — the one thing that comes off an order here. */}
            {mounted && (showBonus || bonusCode) && (
              <div className="mb-3.5">
                {bonusCode ? (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-green-200 bg-green-50 p-2.5">
                    <span className="flex items-center gap-1.5 text-[13px] font-semibold text-green-700">
                      <CheckIcon width={13} height={13}/> {t("co.bonusOn")}
                    </span>
                    <button type="button" onClick={clearBonus} className="text-[12px] text-muted underline hover:text-ink">{t("co.bonusOff")}</button>
                  </div>
                ) : (
                  <div className="rounded-xl border border-line bg-surface-2 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-[13px] font-semibold num-tabular">
                          {t("co.pointsHave").replace("{n}", Math.round(points!.balance).toLocaleString("en-US"))}
                        </div>
                        <div className="tiny num-tabular">
                          {canUse
                            ? t("co.pointsWorth").replace("{amount}", money(bonusWorth))
                            : t("pts.toGo")
                                .replace("{n}", Math.round(shortBy).toLocaleString("en-US"))
                                .replace("{min}", Math.round(points!.minRedeem).toLocaleString("en-US"))}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={useBonus}
                        disabled={bonusBusy || !canUse}
                        className="btn btn-primary px-4 whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {bonusBusy ? "…" : t("co.pointsUse")}
                      </button>
                    </div>
                    {bonusErr && <div className="mt-1.5 text-[12px] text-red-600">{bonusErr}</div>}
                  </div>
                )}
              </div>
            )}

            <Row k={t("cart.subtotal")} v={money(subtotal)}/>
            {discount > 0 && <Row k={t("co.bonusRow")} v={`− ${money(discount)}`}/>}
            <Row k={t("cart.shipping")} v={money(shipping)}/>
            <div className="mt-3 flex items-baseline justify-between border-t border-border pt-4 text-[17px] font-semibold">
              <span>{t("cart.total")}</span>
              <span className="num-tabular overflow-hidden text-[22px] text-accent">
                <motion.span key={total} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: EASE }} className="inline-block">
                  {money(total)}
                </motion.span>
              </span>
            </div>
          </aside>
        </form>
        </div>
      </div>
    </>
  );
}

function Step({ n, label, active, done }: { n: number; label: string; active?: boolean; done?: boolean }) {
  return (
    <div className={`flex shrink-0 items-center gap-2.5 ${active || done ? "text-ink" : "text-subtle"}`}>
      <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[11px] font-bold transition-colors ${
        done ? "bg-accent text-white" : active ? "bg-ink text-white ring-4 ring-ink/10" : "bg-surface-2 text-ink/40"
      }`}>{done ? "✓" : n}</span>
      {/* Four labelled steps do not fit a phone, and the row only scrolled —
          so the last one sat half off the screen with the scrollbar hidden.
          On a small screen only the step you are on is spelled out. */}
      <span className={`whitespace-nowrap text-[11.5px] uppercase tracking-[.1em] ${active ? "font-bold" : "font-medium hidden sm:inline"}`}>{label}</span>
    </div>
  );
}
function Sep({ done }: { done?: boolean }) {
  return <span className={`h-px w-5 shrink-0 self-center rounded-full sm:w-10 ${done ? "bg-accent" : "bg-border"}`}/>;
}
function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between py-2 text-muted"><span>{k}</span><span>{v}</span></div>;
}
function FormCard({ title, children, i = 0 }: { title: string; children: React.ReactNode; i?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: i * 0.07, ease: EASE }}
      className="card p-6 sm:p-7 mb-4"
    >
      <div className="mb-5 flex items-center gap-3">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ink text-[11px] font-bold text-white">{i + 1}</span>
        <h3 className="hd-3">{title}</h3>
      </div>
      {children}
    </motion.div>
  );
}
function Field({ label, full, children, required, error }: { label: string; full?: boolean; children: React.ReactNode; required?: boolean; error?: string }) {
  return (
    <label className={`field group flex flex-col gap-1.5 ${full ? "md:col-span-2" : ""} ${error ? "[&_input]:border-red-400 [&_select]:border-red-400 [&_input:focus]:border-red-400" : ""}`}>
      <span className="text-xs font-medium text-muted transition-colors group-focus-within:text-accent-deep">{label}{required && " *"}</span>
      {children}
      {error && <span role="alert" className="text-[11px] text-red-500">{error}</span>}
    </label>
  );
}
