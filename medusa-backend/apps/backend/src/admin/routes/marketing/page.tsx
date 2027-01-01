import { ReceiptPercent } from "@medusajs/icons";
import { Text, Table, Badge, Button, toast } from "@medusajs/ui";
import { useEffect, useState } from "react";
import { usePermissions } from "../../lib/perms";
import { AccessDenied } from "../../lib/AccessDenied";
import { Page, PageHeader, Panel } from "../../lib/ui";
import { mnNum } from "../../../lib/mn-format";

type Cart = { id: string; email: string; updated_at: string; value: number; items: { title: string; quantity: number }[] };

async function getJson(path: string) {
  const res = await fetch(`/admin${path}`, { credentials: "include", headers: { "content-type": "application/json" } });
  if (!res.ok) throw new Error(`(${res.status})`);
  return res.json();
}

const nf = (n: number) => mnNum(n || 0);

const MarketingPage = () => {
  const { loading: permLoading, can } = usePermissions();
  const [carts, setCarts] = useState<Cart[]>([]);
  const [cartTotal, setCartTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const c = await getJson("/marketing/abandoned-carts?hours=1");
      setCarts(c.carts || []);
      setCartTotal(c.totalValue || 0);
    } catch (e: any) {
      toast.error("Маркетингийн мэдээлэл ачаалж чадсангүй " + (e.message || ""));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  if (!permLoading && !can("promotions.write")) {
    return <AccessDenied title="Орхисон сагс" perm="promotions.write" />;
  }

  return (
    <Page>
      <PageHeader
        title="Орхисон сагс"
        description="Төлбөрөө дуусгаагүй сагснууд. Эзэнтэй нь холбогдвол зарим нь захиалга болдог."
        actions={<Button variant="secondary" size="small" onClick={load} disabled={loading}>Сэргээх</Button>}
      />

      {/* Abandoned carts */}
      <Panel
        title={`Орхисон сагс (${carts.length})`}
        actions={carts.length > 0 ? <Badge size="2xsmall" color="orange">₮{nf(cartTotal)} боломжит</Badge> : undefined}
        bodyClassName="p-4"
      >
        <Text className="text-ui-fg-subtle mb-3" size="xsmall">1 цагаас дээш идэвхгүй, имэйлтэй, дуусаагүй сагснууд — эргэн холбогдож сэргээх боломжтой.</Text>
        {carts.length === 0 ? (
          <Text className="text-ui-fg-subtle" size="small">Орхисон сагс алга. 🎉</Text>
        ) : (
          <Table>
            <Table.Header><Table.Row>
              <Table.HeaderCell>Имэйл</Table.HeaderCell>
              <Table.HeaderCell>Бараа</Table.HeaderCell>
              <Table.HeaderCell>Сүүлд</Table.HeaderCell>
              <Table.HeaderCell className="text-right">Дүн</Table.HeaderCell>
            </Table.Row></Table.Header>
            <Table.Body>
              {carts.map((c) => (
                <Table.Row key={c.id}>
                  <Table.Cell>{c.email}</Table.Cell>
                  <Table.Cell className="text-xs text-ui-fg-subtle">{c.items.slice(0, 2).map((i) => `${i.title}×${i.quantity}`).join(", ")}{c.items.length > 2 ? "…" : ""}</Table.Cell>
                  <Table.Cell className="text-xs text-ui-fg-subtle">{c.updated_at?.slice(0, 10)}</Table.Cell>
                  <Table.Cell className="text-right font-medium">₮{nf(c.value)}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        )}
      </Panel>
    </Page>
  );
};

// No sidebar entry: a route without a config is reachable at its address but
// stays out of the menu. This page is listed on Бусад (/app/other) instead,
// which is where the pages that are not part of a normal day now live.

export default MarketingPage;
