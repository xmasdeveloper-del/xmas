import { defineRouteConfig } from "@medusajs/admin-sdk";
import { BellAlert } from "@medusajs/icons";
import { Badge, Button, Table, toast } from "@medusajs/ui";
import { useEffect, useState } from "react";
import { usePermissions } from "../../lib/perms";
import { AccessDenied } from "../../lib/AccessDenied";
import { Page, PageHeader, Panel, StatGrid, StatCard } from "../../lib/ui";
import { mnNum } from "../../../lib/mn-format";

type Item = { key: string; label: string; count: number; tone: string; href: string };
type LowStock = { sku: string; variant: string; product: string; stock: number };

const nf = (n: number) => mnNum(n || 0);

const NotificationsPage = () => {
  const { loading: permLoading, can } = usePermissions();
  const [items, setItems] = useState<Item[]>([]);
  const [lowStock, setLowStock] = useState<LowStock[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/admin/notifications", { credentials: "include", headers: { "content-type": "application/json" } });
      if (!res.ok) throw new Error(`(${res.status})`);
      const j = await res.json();
      setItems(j.items || []);
      setLowStock(j.lowStockSample || []);
    } catch (e: any) {
      toast.error("Мэдэгдэл ачаалж чадсангүй " + (e.message || ""));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  if (!permLoading && !can("orders.read")) {
    return <AccessDenied title="Өнөөдөр" perm="orders.read" />;
  }

  const toneColor = (tone: string, count: number): "red" | "orange" | "blue" | "green" =>
    tone === "warning" ? (count ? "orange" : "green") : tone === "info" ? "blue" : "green";

  return (
    <Page>
      <PageHeader
        title="Өнөөдөр"
        description="Анхаарал шаардсан зүйлс: нөөц, буцаалт, шинэ захиалга."
        actions={<Button variant="secondary" size="small" onClick={load} disabled={loading}>Сэргээх</Button>}
      />

      {/* One card per thing that might need attention. The count used to be
          printed twice — once in a badge and once as the figure under it — so
          the badge is now a dot that only carries the colour: orange while
          something is waiting, green once nothing is. */}
      <StatGrid cols={3}>
        {items.map((it) => (
          <a key={it.key} href={it.href} className="block transition-transform hover:-translate-y-0.5">
            <StatCard
              tone={toneColor(it.tone, it.count)}
              icon={<span className="block h-2.5 w-2.5 rounded-full bg-current" />}
              label={it.label}
              value={nf(it.count)}
            />
          </a>
        ))}
      </StatGrid>

      {lowStock.length > 0 && (
        <Panel title="Бага нөөцтэй бараа">
          <Table>
            <Table.Header><Table.Row>
              <Table.HeaderCell>Бараа</Table.HeaderCell>
              <Table.HeaderCell>SKU</Table.HeaderCell>
              <Table.HeaderCell className="text-right">Нөөц</Table.HeaderCell>
            </Table.Row></Table.Header>
            <Table.Body>
              {lowStock.map((v) => (
                <Table.Row key={v.sku}>
                  <Table.Cell>{v.product} <span className="text-ui-fg-subtle">· {v.variant}</span></Table.Cell>
                  <Table.Cell className="font-mono text-xs text-ui-fg-subtle">{v.sku}</Table.Cell>
                  <Table.Cell className="text-right"><Badge color={v.stock === 0 ? "red" : "orange"} size="2xsmall">{v.stock}</Badge></Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </Panel>
      )}
    </Page>
  );
};

export const config = defineRouteConfig({
  label: "Өнөөдөр",
  icon: BellAlert,
});

export default NotificationsPage;
