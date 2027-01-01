import { defineRouteConfig } from "@medusajs/admin-sdk";
import { HandTruck } from "@medusajs/icons";
import { Text, Button, Input, Badge, toast } from "@medusajs/ui";
import { useEffect, useState } from "react";
import { usePermissions } from "../../lib/perms";
import { AccessDenied } from "../../lib/AccessDenied";
import { Page, PageHeader, Panel } from "../../lib/ui";
import { mnNum } from "../../../lib/mn-format";

/**
 * Хүргэлт — the one delivery fee the shop charges.
 *
 * The shop runs a single delivery, so the storefront no longer asks the shopper
 * to pick a method: it prices the delivery and adds it to the total. The figure
 * typed here is the one Medusa charges, because it is written onto the shipping
 * option itself rather than kept beside it — a second copy of a price is a
 * second answer to "what did we charge?", and the invoice would disagree with
 * the page.
 *
 * It is applied to every delivery option the shop has. If more than one still
 * exists from an earlier setup they all cost the same, so whichever one a cart
 * lands on, the shopper pays what is set here.
 */

type Price = { id: string; currency_code: string; amount: number };
type Option = { id: string; name: string; price_type: string; prices: Price[] };
/** A discount that applies without anyone typing a code. */
type SilentPromo = { id: string; code: string; automatic: boolean; status: string; shipping: boolean };

const nf = (n: number) => mnNum(n || 0);

async function adminFetch(path: string, init?: RequestInit) {
  const res = await fetch(`/admin${path}`, {
    credentials: "include",
    headers: { "content-type": "application/json" },
    ...init,
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error((data as any)?.message || `Request failed (${res.status})`);
  }
  return res.status === 204 ? null : res.json();
}

const DeliveryPage = () => {
  const { loading: permLoading, can } = usePermissions();
  // What the delivery costs is a pricing decision, not a counter one: this page
  // also deletes promotions, and orders.write is held by the till. The same
  // permission the loyalty settings use keeps it with the owner and marketing.
  const allowed = can("promotions.write");

  const [options, setOptions] = useState<Option[]>([]);
  const [promos, setPromos] = useState<SilentPromo[]>([]);
  const [fee, setFee] = useState("");
  // null from the server means the prices did not load — not that delivery is
  // free. The box stays empty and says so rather than showing a confident 0.
  const [feeUnknown, setFeeUnknown] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      // /admin/delivery, not Medusa's /admin/shipping-options. That endpoint
      // hands the remote query fifteen default fields, seven of them
      // relations, to serve a page that reads three — and answered this shop
      // with a 500 and the English words "An unknown error occurred". Ours
      // asks for what the page uses.
      const d = await adminFetch("/delivery");
      setOptions((d.options || []) as Option[]);
      setFeeUnknown(d.fee == null);
      setFee(d.fee == null ? "" : String(d.fee));

      // Anything that comes off an order without the shopper typing a code: a
      // rule that discounts the delivery and undoes the fee above, and any
      // automatic promotion at all, which cuts prices shop-wide and shows up
      // at the checkout as money off that nobody asked for. Both are listed
      // here because this is the only page that lists them — the bonus coupons
      // the loyalty module mints carry a code and are not automatic, so they
      // stay out of it.
      try {
        const pr = await adminFetch("/promotions?limit=100&fields=id,code,status,is_automatic,*application_method");
        setPromos(
          (pr.promotions || [])
            .filter((p: any) => p?.is_automatic || p?.application_method?.target_type === "shipping_methods")
            .map((p: any) => ({
              id: p.id,
              code: p.code,
              automatic: !!p.is_automatic,
              status: p.status,
              shipping: p?.application_method?.target_type === "shipping_methods",
            })),
        );
      } catch { setPromos([]); }
    } catch (e: any) {
      toast.error(e?.message || "Хүргэлтийн тохиргоог ачаалж чадсангүй");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { if (allowed) void load(); /* eslint-disable-next-line */ }, [allowed]);

  if (!permLoading && !allowed) {
    return <AccessDenied title="Хүргэлтийн төлбөр" perm="promotions.write" />;
  }

  const feeNum = Math.max(0, Math.round(Number(String(fee).replace(/[^0-9]/g, "")) || 0));

  const save = async () => {
    if (!options.length) { toast.error("Хүргэлтийн хувилбар байхгүй байна."); return; }
    setSaving(true);
    try {
      // One call. Medusa's own write route re-reads with the same fifteen
      // fields afterwards, so a save that worked could still come back an
      // error; ours reads back the way it wrote.
      await adminFetch("/delivery", { method: "POST", body: JSON.stringify({ fee: feeNum }) });
      toast.success(`Хүргэлтийн төлбөр ₮${nf(feeNum)} болж хадгалагдлаа.`);
      await load();
    } catch (e: any) {
      toast.error(e?.message || "Хадгалж чадсангүй");
    } finally {
      setSaving(false);
    }
  };

  const dropPromo = async (id: string, code: string) => {
    try {
      await adminFetch(`/promotions/${id}`, { method: "DELETE" });
      toast.success(`${code} устгагдлаа.`);
      await load();
    } catch (e: any) {
      toast.error(e?.message || "Устгаж чадсангүй");
    }
  };

  return (
    <Page>
      <PageHeader
        title="Хүргэлтийн төлбөр"
        description="Дэлгүүр нэг хүргэлттэй. Энд бичсэн төлбөр захиалгын дүн дээр нэмэгдэнэ."
        actions={<Button size="small" variant="secondary" onClick={() => void load()} disabled={loading}>Шинэчлэх</Button>}
      />

      <Panel title="Төлбөрийн дүн" bodyClassName="p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-48">
            <Text size="xsmall" className="text-ui-fg-subtle">Төлбөр (₮)</Text>
            <Input
              className="mt-1 tabular-nums"
              inputMode="numeric"
              value={fee}
              onChange={e => setFee(e.target.value.replace(/[^0-9]/g, ""))}
              disabled={loading}
            />
          </div>
          <Button variant="primary" onClick={() => void save()} disabled={saving || loading}>
            {saving ? "Хадгалж байна…" : "Хадгалах"}
          </Button>
        </div>
        {feeUnknown ? (
          <Text size="small" className="mt-3 text-ui-tag-orange-text">
            Одоогийн төлбөр уншигдсангүй. Дээрээс «Шинэчлэх» дарж үзнэ үү — энэ нь хүргэлт
            үнэгүй гэсэн үг БИШ. Шинэ дүн бичиж хадгалвал түүнийг бичнэ.
          </Text>
        ) : (
          <Text size="small" className="mt-3 text-ui-fg-subtle">
            Худалдан авагч төлбөрийн хуудсанд «Хүргэлт ₮{nf(feeNum)}» гэж харна. 0 бичвэл хүргэлт үнэгүй болно.
          </Text>
        )}
        {!loading && options.length > 0 && (
          <Text size="small" className="mt-2 text-ui-fg-muted">
            Хамаарах хувилбар: {options.map(o => o.name).join(", ")}
          </Text>
        )}
      </Panel>

      {promos.length > 0 && (
        <Panel title="Автомат хямдрал" bodyClassName="p-4">
          <Text size="small" className="text-ui-fg-subtle">
            Эдгээр нь хэрэглэгч юу ч дарахгүйгээр захиалгаас хасагдана. Хүргэлтийг хасдаг нь дээрх
            дүнг хүчингүй болгох бол үнийг хасдаг нь бүх бараанаас чимээгүй хямдруулна.
            Бүрэн үнээр зарах бол устгана уу.
          </Text>
          <div className="mt-3 flex flex-col gap-2">
            {promos.map(p => (
              <div key={p.id} className="flex items-center justify-between gap-3 rounded-lg border border-ui-border-base px-3 py-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-ui-fg-base">{p.code}</span>
                  {p.automatic && <Badge size="2xsmall">Автомат</Badge>}
                  {p.shipping && <Badge size="2xsmall" color="orange">Хүргэлт</Badge>}
                  <Badge size="2xsmall" color={p.status === "active" ? "green" : "grey"}>{p.status}</Badge>
                </div>
                <Button size="small" variant="danger" onClick={() => void dropPromo(p.id, p.code)}>Устгах</Button>
              </div>
            ))}
          </div>
        </Panel>
      )}
    </Page>
  );
};

export const config = defineRouteConfig({ label: "Хүргэлтийн төлбөр", icon: HandTruck });
export default DeliveryPage;
