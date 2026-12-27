import { Badge, Button, Input, Table, Text, toast } from "@medusajs/ui";
import { useCallback, useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { usePermissions } from "../../../lib/perms";
import { AccessDenied } from "../../../lib/AccessDenied";
import { Page, PageHeader, Panel, Skeleton } from "../../../lib/ui";
import { mnDateTime, mnNum } from "../../../../lib/mn-format";

/**
 * One order, in full — the page a row of Захиалгууд opens.
 *
 * Medusa's own order page is where this used to go. It is a capable page and
 * it is not ours: it speaks a different language in places, it is laid out for
 * a warehouse rather than a shop, and half of what it shows is machinery the
 * owner has no business touching. This is the same order in the shop's words.
 *
 * What the page will not do is pretend. Where a relation did not load, the
 * endpoint sends null and the section says it could not be read, because the
 * alternative — an empty Төлбөр box on an order that was in fact paid — is the
 * kind of quiet wrong answer that sends somebody chasing money twice.
 *
 * Refunds and returns are still Medusa's. They move money and restock goods,
 * and a half-built version of either would be worse than a link. The link is
 * at the bottom and says what it is for.
 */

type Line = {
  id: string;
  title: string;
  variant: string;
  sku: string;
  thumbnail: string;
  quantity: number;
  unit_price: number;
  total: number;
};

type Parcel = {
  id: string;
  packed_at: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
  cancelled: boolean;
  tracking: { number: string; url: string }[];
};

type Order = {
  id: string;
  display_id: number;
  created_at: string;
  status: string;
  cancelled: boolean;
  currency_code: string;
  offline: boolean;
  till: { payment_method: string; customer_name: string; recorded_by: string } | null;
  pay: "paid" | "partial" | "authorized" | "unpaid" | "failed" | "cancelled" | null;
  ship: "pending" | "packed" | "shipped" | "delivered" | null;
  customer: { id: string; name: string; email: string; phone: string; guest: boolean };
  address: {
    name: string; phone: string; line1: string; line2: string;
    city: string; province: string; postal_code: string; country_code: string;
  } | null;
  items: Line[];
  totals: {
    items: number; shipping: number; discount: number;
    tax: number; refunded: number; total: number; net: number;
  };
  payments:
    | {
        id: string; status: string; amount: number; captured: number; refunded: number;
        entries: { id: string; amount: number; provider: string; captured_at: string | null }[];
      }[]
    | null;
  parcels: Parcel[] | null;
  shipping_methods: { name: string; amount: number }[] | null;
};

const nf = (n: number) => mnNum(n || 0);
const tug = (n: number) => `₮${nf(n)}`;

const PAY: Record<string, { label: string; color: "grey" | "red" | "orange" | "blue" | "green" }> = {
  paid: { label: "Төлөгдсөн", color: "green" },
  partial: { label: "Хэсэгчилсэн", color: "orange" },
  authorized: { label: "Баталгаажсан", color: "blue" },
  unpaid: { label: "Төлөгдөөгүй", color: "red" },
  failed: { label: "Амжилтгүй", color: "red" },
  cancelled: { label: "Цуцлагдсан", color: "grey" },
};

const SHIP: Record<string, { label: string; color: "grey" | "orange" | "blue" | "green" }> = {
  pending: { label: "Хүлээгдэж буй", color: "grey" },
  packed: { label: "Бэлэн", color: "orange" },
  shipped: { label: "Замдаа", color: "blue" },
  delivered: { label: "Хүргэгдсэн", color: "green" },
};

/** The gateway's own id, in words the owner uses. */
function providerName(id: string): string {
  const s = (id || "").toLowerCase();
  if (s.includes("botxon") || s.includes("qpay")) return "QPay";
  if (s.includes("manual") || s.includes("system")) return "Касс / гар";
  return id || "—";
}

async function adminFetch(path: string, init?: RequestInit) {
  const res = await fetch(`/admin${path}`, {
    credentials: "include",
    headers: { "content-type": "application/json" },
    ...init,
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error((data as any)?.message || `Хүсэлт амжилтгүй (${res.status})`);
  }
  return res.json();
}

/** A box that says it could not read something, rather than showing nothing
 *  and letting the blank be mistaken for an answer. */
const Unreadable = ({ what }: { what: string }) => (
  <Text size="small" className="text-ui-fg-muted">
    {what} уншигдсангүй. Хуудсыг сэргээж үзнэ үү — энэ нь «байхгүй» гэсэн үг биш.
  </Text>
);

const Row = ({ label, value, strong }: { label: string; value: string; strong?: boolean }) => (
  <div className="flex items-center justify-between py-1.5">
    <Text size="small" className="text-ui-fg-subtle">{label}</Text>
    <Text size="small" weight={strong ? "plus" : "regular"}>{value}</Text>
  </div>
);

const OrderDetailPage = () => {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { loading: permLoading, can } = usePermissions();
  const canWrite = can("orders.write");

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [tracking, setTracking] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminFetch(`/order-board/${id}`);
      setOrder(data.order as Order);
    } catch (e: any) {
      toast.error(e?.message || "Захиалгыг ачаалж чадсангүй");
      setOrder(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { if (id) load(); }, [id, load]);

  /** Every action goes through an endpoint the picking screen has been using
   *  for a while — none of this is a second implementation of fulfilment. */
  const act = async (what: "pack" | "ship" | "deliver") => {
    setBusy(what);
    try {
      if (what === "pack") {
        await adminFetch("/fulfillment/batch", {
          method: "POST",
          body: JSON.stringify({ order_ids: [id] }),
        });
        toast.success("Савлалаа");
      } else if (what === "ship") {
        await adminFetch(`/fulfillment/${id}/ship`, {
          method: "POST",
          body: JSON.stringify(tracking.trim() ? { tracking_number: tracking.trim() } : {}),
        });
        toast.success("Илгээснээр тэмдэглэлээ");
        setTracking("");
      } else {
        await adminFetch(`/fulfillment/${id}/deliver`, { method: "POST" });
        toast.success("Хүргэгдсэнээр тэмдэглэлээ");
      }
      await load();
    } catch (e: any) {
      toast.error(e?.message || "Үйлдэл амжилтгүй");
    } finally {
      setBusy("");
    }
  };

  if (permLoading) return <Skeleton className="h-10 w-full" />;
  if (!can("orders.read")) return <AccessDenied title="Захиалга" perm="orders.read" />;

  if (loading) {
    return (
      <Page>
        <PageHeader title="Захиалга" description="Ачаалж байна…" />
        <Panel title="Захиалга">
          <div className="flex flex-col gap-2">
            {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
          </div>
        </Panel>
      </Page>
    );
  }

  if (!order) {
    return (
      <Page>
        <PageHeader title="Захиалга" description="Олдсонгүй" />
        <Panel title="Олдсонгүй">
          <Text size="small" className="text-ui-fg-subtle">
            Энэ захиалга байхгүй эсвэл устсан байна.
          </Text>
          <div className="mt-3">
            <Button size="small" variant="secondary" onClick={() => navigate("/sales")}>
              Захиалгууд руу буцах
            </Button>
          </div>
        </Panel>
      </Page>
    );
  }

  const o = order;
  const pay = o.pay ? PAY[o.pay] : null;
  const ship = o.ship ? SHIP[o.ship] : null;

  return (
    <Page>
      <PageHeader
        title={`Захиалга #${o.display_id}`}
        description={mnDateTime(o.created_at)}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button size="small" variant="secondary" onClick={() => navigate("/sales")}>
          ← Захиалгууд
        </Button>
        {o.cancelled && <Badge color="red" size="2xsmall">Цуцлагдсан</Badge>}
        {o.offline && <Badge color="purple" size="2xsmall">Касс</Badge>}
        {pay && <Badge color={pay.color} size="2xsmall">{pay.label}</Badge>}
        {ship && <Badge color={ship.color} size="2xsmall">{ship.label}</Badge>}
        {o.pay == null && <Badge color="grey" size="2xsmall">Төлбөр уншигдсангүй</Badge>}
      </div>

      {/* Actions. A till sale is already paid for and already in the buyer's
          hands, so the shipping buttons would be nonsense on one. */}
      {canWrite && !o.cancelled && !o.offline && o.ship && o.ship !== "delivered" && (
        <Panel title="Үйлдэл">
          <div className="flex flex-wrap items-end gap-2">
            {o.ship === "pending" && (
              <Button size="small" isLoading={busy === "pack"} onClick={() => act("pack")}>
                Савлах
              </Button>
            )}
            {o.ship === "packed" && (
              <>
                <div>
                  <Text size="xsmall" className="mb-1 text-ui-fg-subtle">Хүргэлтийн дугаар (заавал биш)</Text>
                  <Input
                    size="small"
                    value={tracking}
                    onChange={(e) => setTracking(e.target.value)}
                    placeholder="Жишээ: MN123456"
                  />
                </div>
                <Button size="small" isLoading={busy === "ship"} onClick={() => act("ship")}>
                  Илгээх
                </Button>
              </>
            )}
            {o.ship === "shipped" && (
              <Button size="small" isLoading={busy === "deliver"} onClick={() => act("deliver")}>
                Хүргэгдсэн болгох
              </Button>
            )}
          </div>
        </Panel>
      )}

      <Panel title="Бараа">
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Бараа</Table.HeaderCell>
              <Table.HeaderCell className="text-right">Тоо</Table.HeaderCell>
              <Table.HeaderCell className="text-right">Нэгж үнэ</Table.HeaderCell>
              <Table.HeaderCell className="text-right">Дүн</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {o.items.map((it) => (
              <Table.Row key={it.id}>
                <Table.Cell>
                  <div className="flex items-center gap-3">
                    {it.thumbnail ? (
                      <img
                        src={it.thumbnail}
                        alt=""
                        className="h-10 w-10 shrink-0 rounded object-cover"
                      />
                    ) : (
                      <div className="h-10 w-10 shrink-0 rounded bg-ui-bg-subtle" />
                    )}
                    <div className="min-w-0">
                      <Text size="small" weight="plus" className="truncate">{it.title}</Text>
                      <Text size="xsmall" className="truncate text-ui-fg-subtle">
                        {[it.variant, it.sku].filter(Boolean).join(" · ") || "—"}
                      </Text>
                    </div>
                  </div>
                </Table.Cell>
                <Table.Cell className="text-right">{nf(it.quantity)}</Table.Cell>
                <Table.Cell className="text-right">{tug(it.unit_price)}</Table.Cell>
                <Table.Cell className="text-right">{tug(it.total)}</Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table>

        <div className="mt-4 border-t border-ui-border-base pt-3">
          <Row label="Барааны дүн" value={tug(o.totals.items)} />
          {o.totals.discount > 0 && <Row label="Хөнгөлөлт" value={`−${tug(o.totals.discount)}`} />}
          <Row label="Хүргэлт" value={o.totals.shipping > 0 ? tug(o.totals.shipping) : "Үнэгүй"} />
          {o.totals.refunded > 0 && <Row label="Буцаасан" value={`−${tug(o.totals.refunded)}`} />}
          <div className="mt-1 border-t border-ui-border-base pt-2">
            <Row label="Нийт" value={tug(o.totals.net)} strong />
          </div>
        </div>
      </Panel>

      <Panel title="Худалдан авагч">
        {o.offline && o.till ? (
          <div>
            <Text size="small">
              Кассын борлуулалт{o.till.customer_name ? ` — ${o.till.customer_name}` : ""}
            </Text>
            <Text size="xsmall" className="mt-1 text-ui-fg-subtle">
              Төлбөр: {o.till.payment_method === "cash" ? "Бэлнээр" : o.till.payment_method}
            </Text>
          </div>
        ) : (
          <div>
            <Row label="Нэр" value={o.customer.name || "—"} />
            <Row label="Утас" value={o.customer.phone || "—"} />
            <Row label="Имэйл" value={o.customer.email || "—"} />
            <Row label="Бүртгэл" value={o.customer.guest ? "Зочин" : "Бүртгэлтэй"} />
          </div>
        )}
      </Panel>

      <Panel title="Хүргэх хаяг">
        {o.address ? (
          <div>
            <Text size="small" weight="plus">{o.address.name || o.customer.name || "—"}</Text>
            <Text size="small" className="mt-1 text-ui-fg-subtle">
              {[o.address.line1, o.address.line2].filter(Boolean).join(", ") || "—"}
            </Text>
            <Text size="small" className="text-ui-fg-subtle">
              {[o.address.city, o.address.province].filter(Boolean).join(", ") || "—"}
            </Text>
            {o.address.phone && (
              <Text size="small" className="mt-1">{o.address.phone}</Text>
            )}
          </div>
        ) : o.offline ? (
          <Text size="small" className="text-ui-fg-subtle">
            Кассын борлуулалт — хаяг байхгүй.
          </Text>
        ) : (
          <Unreadable what="Хаяг" />
        )}
      </Panel>

      <Panel title="Төлбөр">
        {o.payments == null ? (
          <Unreadable what="Төлбөрийн мэдээлэл" />
        ) : o.payments.length === 0 ? (
          <Text size="small" className="text-ui-fg-subtle">Төлбөрийн бичлэг алга.</Text>
        ) : (
          <div className="flex flex-col gap-3">
            {o.payments.map((pc) => (
              <div key={pc.id} className="rounded-lg border border-ui-border-base p-3">
                <Row label="Дүн" value={tug(pc.amount)} strong />
                {pc.captured > 0 && <Row label="Авсан" value={tug(pc.captured)} />}
                {pc.refunded > 0 && <Row label="Буцаасан" value={tug(pc.refunded)} />}
                {pc.entries.map((p) => (
                  <div key={p.id} className="mt-2 border-t border-ui-border-base pt-2">
                    <Row label={providerName(p.provider)} value={tug(p.amount)} />
                    {p.captured_at && (
                      <Text size="xsmall" className="text-ui-fg-muted">
                        {mnDateTime(p.captured_at)}
                      </Text>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Panel title="Хүргэлт">
        {o.parcels == null ? (
          <Unreadable what="Хүргэлтийн мэдээлэл" />
        ) : o.parcels.length === 0 ? (
          <Text size="small" className="text-ui-fg-subtle">
            {o.offline ? "Кассын борлуулалт — хүргэлтгүй." : "Хараахан савлаагүй байна."}
          </Text>
        ) : (
          <div className="flex flex-col gap-3">
            {o.parcels.map((p, i) => (
              <div key={p.id} className="rounded-lg border border-ui-border-base p-3">
                <div className="mb-1 flex items-center gap-2">
                  <Text size="small" weight="plus">{o.parcels!.length > 1 ? `${i + 1}-р илгээмж` : "Илгээмж"}</Text>
                  {p.cancelled && <Badge color="red" size="2xsmall">Цуцлагдсан</Badge>}
                </div>
                {p.packed_at && <Row label="Савласан" value={mnDateTime(p.packed_at)} />}
                {p.shipped_at && <Row label="Илгээсэн" value={mnDateTime(p.shipped_at)} />}
                {p.delivered_at && <Row label="Хүргэсэн" value={mnDateTime(p.delivered_at)} />}
                {p.tracking.map((t) => (
                  <Row key={t.number} label="Хүргэлтийн дугаар" value={t.number} />
                ))}
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Panel title="Буцаалт, нөхөн төлбөр">
        <Text size="small" className="text-ui-fg-subtle">
          Мөнгө буцаах, бараа солих ажил Medusa-гийн хуудсан дээр хэвээр байна. Тэр хоёр нь
          мөнгө хөдөлгөж, нөөц өөрчилдөг тул хагас хийсэн хувилбар нь дэлгүүрт хохиролтой.
        </Text>
        <div className="mt-3">
          <Button
            size="small"
            variant="secondary"
            onClick={() => { window.location.href = `/app/orders/${o.id}`; }}
          >
            Medusa-гийн захиалгын хуудас
          </Button>
        </div>
      </Panel>
    </Page>
  );
};

export default OrderDetailPage;
