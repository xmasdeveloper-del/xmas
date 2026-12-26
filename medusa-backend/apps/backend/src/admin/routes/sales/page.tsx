import { defineRouteConfig } from "@medusajs/admin-sdk";
import { ShoppingCart } from "@medusajs/icons";
import { Badge, Button, Input, Table, Text, toast } from "@medusajs/ui";
import { useCallback, useEffect, useMemo, useState } from "react";
import { usePermissions } from "../../lib/perms";
import { AccessDenied } from "../../lib/AccessDenied";
import { Page, PageHeader, Panel, EmptyState, Skeleton } from "../../lib/ui";
import { mnDateTime, mnNum } from "../../../lib/mn-format";

/**
 * Захиалгууд — the shop's own order list.
 *
 * Medusa ships one of these, and it was the page the owner kept pointing at:
 * it looks like a different program from the rest of this admin, and it says
 * things like "Awaiting" at a shop that has never used the word. So this is
 * ours — same cards, same type, same words as every other page here, reading
 * from /admin/order-board.
 *
 * A row still opens Medusa's order page, because that page is where fulfilling,
 * returning and refunding actually happen, and a half-built replacement for it
 * would cost the shop real work. That page is next.
 */

type Row = {
  id: string;
  display_id: number;
  created_at: string;
  customer: string;
  phone: string;
  email: string;
  city: string;
  items: number;
  total: number;
  pay: "paid" | "partial" | "authorized" | "unpaid" | "failed" | "cancelled" | null;
  ship: "pending" | "packed" | "shipped" | "delivered" | "unknown";
  cancelled: boolean;
  offline: boolean;
};

type Answer = {
  rows: Row[];
  total: number;
  counts: Record<string, number>;
  truncated: boolean;
};

const TABS: { key: string; label: string }[] = [
  { key: "all", label: "Бүгд" },
  { key: "unpaid", label: "Төлөгдөөгүй" },
  { key: "unfulfilled", label: "Илгээгээгүй" },
  { key: "delivered", label: "Хүргэгдсэн" },
  { key: "cancelled", label: "Цуцлагдсан" },
];

const PER_PAGE = 20;

const nf = (n: number) => mnNum(n || 0);
const tug = (n: number) => `₮${nf(n)}`;

async function adminFetch(path: string) {
  const res = await fetch(`/admin${path}`, {
    credentials: "include",
    headers: { "content-type": "application/json" },
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error((data as any)?.message || `Хүсэлт амжилтгүй (${res.status})`);
  }
  return res.json();
}

/** What the shop has done about the money, in one word. */
/** The money, in the state Medusa actually recorded. Баталгаажсан is money
 *  reserved on a card but not yet taken — it is not Төлөгдсөн and the owner
 *  should be able to tell the two apart at a glance. */
const PAY: Record<Exclude<Row["pay"], null>, { label: string; color: "grey" | "red" | "orange" | "blue" | "green" }> = {
  paid: { label: "Төлөгдсөн", color: "green" },
  partial: { label: "Хэсэгчилсэн", color: "orange" },
  authorized: { label: "Баталгаажсан", color: "blue" },
  unpaid: { label: "Төлөгдөөгүй", color: "red" },
  failed: { label: "Амжилтгүй", color: "red" },
  cancelled: { label: "Цуцлагдсан", color: "grey" },
};

function payBadge(r: Row) {
  if (r.cancelled) return null;
  // null means the payments did not load — not that nobody paid. Saying
  // "Төлөгдөөгүй" about a paid order would send the owner chasing money
  // that is already in the bank.
  if (r.pay == null) return <span className="text-ui-fg-muted">—</span>;
  const p = PAY[r.pay];
  if (!p) return <span className="text-ui-fg-muted">—</span>;
  return <Badge color={p.color} size="2xsmall">{p.label}</Badge>;
}

/** Where the goods are, in the shop's own words. "Бэлэн" is a parcel that
 *  exists but has not left — the picker is done, the courier is not. */
const SHIP: Record<Exclude<Row["ship"], "unknown">, { label: string; color: "grey" | "orange" | "blue" | "green" }> = {
  pending: { label: "Хүлээгдэж буй", color: "grey" },
  packed: { label: "Бэлэн", color: "orange" },
  shipped: { label: "Замдаа", color: "blue" },
  delivered: { label: "Хүргэгдсэн", color: "green" },
};

function shipBadge(r: Row) {
  if (r.cancelled) return <Badge color="red" size="2xsmall">Цуцлагдсан</Badge>;
  const s = SHIP[r.ship as keyof typeof SHIP];
  if (!s) return <span className="text-ui-fg-muted">—</span>;
  return <Badge color={s.color} size="2xsmall">{s.label}</Badge>;
}

const SalesPage = () => {
  const { loading: permLoading, can } = usePermissions();

  const [tab, setTab] = useState("all");
  const [q, setQ] = useState("");
  const [typed, setTyped] = useState("");
  const [page, setPage] = useState(0);
  const [data, setData] = useState<Answer | null>(null);
  const [loading, setLoading] = useState(true);

  // The search waits for the typing to stop. A list this size reloads fast
  // enough that firing on every keystroke only makes the table flicker.
  useEffect(() => {
    const t = setTimeout(() => { setQ(typed); setPage(0); }, 250);
    return () => clearTimeout(t);
  }, [typed]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        tab,
        q,
        limit: String(PER_PAGE),
        offset: String(page * PER_PAGE),
      });
      setData(await adminFetch(`/order-board?${params.toString()}`));
    } catch (e: any) {
      toast.error(e?.message || "Захиалгуудыг уншиж чадсангүй.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [tab, q, page]);

  useEffect(() => { if (!permLoading && can("orders.read")) load(); }, [permLoading, can, load]);

  const rows = data?.rows || [];
  const total = data?.total || 0;
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const open = (id: string) => { window.location.href = `/app/orders/${id}`; };

  const summary = useMemo(() => {
    if (!data) return "";
    if (!total) return "Захиалга алга";
    const from = page * PER_PAGE + 1;
    const to = Math.min(total, (page + 1) * PER_PAGE);
    return `${nf(total)} захиалгын ${nf(from)}–${nf(to)}`;
  }, [data, total, page]);

  if (!permLoading && !can("orders.read")) {
    return <AccessDenied title="Захиалгууд" perm="orders.read" />;
  }

  return (
    <Page>
      <PageHeader
        title="Захиалгууд"
        description="Дэлгүүрийн бүх захиалга — онлайн ба кассын."
        actions={
          <div className="flex items-center gap-2">
            <Input
              size="small"
              placeholder="Дугаар, нэр, утас, имэйл"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              className="w-[240px]"
            />
            <Button size="small" variant="secondary" onClick={load} disabled={loading}>
              Сэргээх
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-2 px-6 pb-4">
        {TABS.map((t) => {
          const active = t.key === tab;
          const n = data?.counts?.[t.key];
          return (
            <button
              key={t.key}
              onClick={() => { setTab(t.key); setPage(0); }}
              className={
                "txt-compact-small-plus rounded-full border px-3 py-1.5 transition-colors " +
                (active
                  ? "border-transparent bg-ui-fg-base text-ui-bg-base"
                  : "border-ui-border-base bg-ui-bg-base text-ui-fg-subtle hover:bg-ui-bg-base-hover")
              }
            >
              {t.label}
              {typeof n === "number" && (
                <span className={active ? "ml-2 opacity-70" : "ml-2 text-ui-fg-muted"}>{nf(n)}</span>
              )}
            </button>
          );
        })}
      </div>

      <Panel title="Жагсаалт" description={summary}>
        {loading && !data ? (
          <div className="flex flex-col gap-3 p-6">
            {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
          </div>
        ) : !rows.length ? (
          <EmptyState
            title={q ? "Хайлтад тохирох захиалга алга" : "Энд захиалга алга"}
            hint={q ? "Өөр үг, эсвэл захиалгын дугаараар хайж үзээрэй." : "Шинэ захиалга ороход энд шууд харагдана."}
          />
        ) : (
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell>Дугаар</Table.HeaderCell>
                <Table.HeaderCell>Огноо</Table.HeaderCell>
                <Table.HeaderCell>Худалдан авагч</Table.HeaderCell>
                <Table.HeaderCell className="text-right">Бараа</Table.HeaderCell>
                <Table.HeaderCell className="text-right">Дүн</Table.HeaderCell>
                <Table.HeaderCell>Төлбөр</Table.HeaderCell>
                <Table.HeaderCell>Хүргэлт</Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {rows.map((r) => (
                <Table.Row
                  key={r.id}
                  onClick={() => open(r.id)}
                  className="cursor-pointer"
                >
                  <Table.Cell>
                    <span className="txt-compact-small-plus tabular-nums">#{r.display_id}</span>
                    {r.offline && <Badge className="ml-2" color="purple" size="2xsmall">Касс</Badge>}
                  </Table.Cell>
                  <Table.Cell className="text-ui-fg-subtle whitespace-nowrap">{mnDateTime(r.created_at)}</Table.Cell>
                  <Table.Cell>
                    <div className="max-w-[260px] truncate">{r.customer || "—"}</div>
                    <div className="text-ui-fg-muted txt-compact-xsmall max-w-[260px] truncate">
                      {r.phone || r.email || ""}
                    </div>
                  </Table.Cell>
                  <Table.Cell className="text-right tabular-nums">{nf(r.items)}</Table.Cell>
                  <Table.Cell className="text-right tabular-nums whitespace-nowrap">{tug(r.total)}</Table.Cell>
                  <Table.Cell>{payBadge(r)}</Table.Cell>
                  <Table.Cell>{shipBadge(r)}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        )}
      </Panel>

      {pages > 1 && (
        <div className="flex items-center justify-between gap-3 px-6 pb-2">
          <Text size="small" className="text-ui-fg-subtle">{nf(page + 1)} / {nf(pages)} хуудас</Text>
          <div className="flex items-center gap-2">
            <Button size="small" variant="secondary" disabled={page === 0 || loading} onClick={() => setPage((p) => p - 1)}>
              Өмнөх
            </Button>
            <Button size="small" variant="secondary" disabled={page + 1 >= pages || loading} onClick={() => setPage((p) => p + 1)}>
              Дараах
            </Button>
          </div>
        </div>
      )}

      {data?.truncated && (
        <div className="px-6 pb-4">
          <Text size="small" className="text-ui-fg-muted">
            Хамгийн сүүлийн 1000 захиалгыг харуулж байна.
          </Text>
        </div>
      )}
    </Page>
  );
};

export const config = defineRouteConfig({
  label: "Захиалгууд",
  icon: ShoppingCart,
});

export default SalesPage;
