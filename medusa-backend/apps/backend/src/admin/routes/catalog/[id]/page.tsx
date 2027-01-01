import { Badge, Button, Input, Table, Text, Textarea, toast } from "@medusajs/ui";
import { useCallback, useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { usePermissions } from "../../../lib/perms";
import { AccessDenied } from "../../../lib/AccessDenied";
import { Field, Page, PageHeader, Panel, Skeleton } from "../../../lib/ui";
import { mnNum } from "../../../../lib/mn-format";

/**
 * One product, edited.
 *
 * Medusa's product page is the other half of what the owner kept pointing at:
 * tabs for sales channels, shipping profiles, option sets and metadata, almost
 * none of which this shop uses, and the two things it changes every week —
 * the price and whether the shoe is on the site — buried among them.
 *
 * So this page edits what a sneaker shop actually edits, and nothing else.
 *
 * The writes are split deliberately. The words go to /catalog/products/:id.
 * Price, old price, status and categories go to /catalog/bulk-edit with one
 * id — the endpoint that has been making exactly those four changes through
 * Medusa's workflows since the catalogue was imported. Writing a second price
 * path would be a duplicate that eventually disagrees with the first about
 * what a shoe costs.
 */

type Variant = { id: string; title: string; sku: string; price: number | null; tracked: boolean };

type Product = {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  handle: string;
  status: string;
  thumbnail: string;
  was_price: number | null;
  price: number | null;
  variants: Variant[];
  categories: { id: string; name: string }[];
  images: string[];
};

type Cat = { id: string; name: string; count: number };

const nf = (n: number) => mnNum(n || 0);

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

const ProductPage = () => {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { loading: permLoading, can } = usePermissions();
  const canWrite = can("catalog.write");

  const [p, setP] = useState<Product | null>(null);
  const [cats, setCats] = useState<Cat[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");

  // The words
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [description, setDescription] = useState("");
  const [handle, setHandle] = useState("");
  // The money
  const [price, setPrice] = useState("");
  const [was, setWas] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminFetch(`/catalog/products/${id}`);
      const prod = data.product as Product;
      setP(prod);
      setTitle(prod.title);
      setSubtitle(prod.subtitle);
      setDescription(prod.description);
      setHandle(prod.handle);
      setPrice(prod.price == null ? "" : String(prod.price));
      setWas(prod.was_price == null ? "" : String(prod.was_price));
    } catch (e: any) {
      toast.error(e?.message || "Барааг ачаалж чадсангүй");
      setP(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { if (id) load(); }, [id, load]);

  useEffect(() => {
    adminFetch("/catalog/stats")
      .then((j) => setCats((j.categories || []) as Cat[]))
      .catch(() => setCats([]));
  }, []);

  const saveWords = async () => {
    setBusy("words");
    try {
      await adminFetch(`/catalog/products/${id}`, {
        method: "POST",
        body: JSON.stringify({ title, subtitle, description, handle }),
      });
      toast.success("Хадгаллаа");
      await load();
    } catch (e: any) {
      toast.error(e?.message || "Хадгалж чадсангүй");
    } finally {
      setBusy("");
    }
  };

  /** Price, old price, status and categories all go the one proven way. */
  const applySet = async (set: Record<string, any>, what: string, label: string) => {
    setBusy(what);
    try {
      await adminFetch("/catalog/bulk-edit", {
        method: "POST",
        body: JSON.stringify({ product_ids: [id], set }),
      });
      toast.success(label);
      await load();
    } catch (e: any) {
      toast.error(e?.message || "Өөрчилж чадсангүй");
    } finally {
      setBusy("");
    }
  };

  const saveMoney = () => {
    const set: Record<string, any> = {};
    const n = Number(price);
    if (price.trim() && Number.isFinite(n) && n >= 0) set.price = n;
    // An empty old price means "stop the sale", which bulk-edit spells "".
    set.was_price = was.trim() ? Number(was) : "";
    if (set.was_price !== "" && !Number.isFinite(set.was_price)) {
      toast.error("Хуучин үнэ буруу байна");
      return;
    }
    if (set.price == null && set.was_price === "" && !p?.was_price) {
      toast.error("Өөрчлөх зүйл алга");
      return;
    }
    applySet(set, "money", "Үнэ шинэчлэгдлээ");
  };

  if (permLoading) return <Skeleton className="h-10 w-full" />;
  if (!can("catalog.read")) return <AccessDenied title="Бараа" perm="catalog.read" />;

  if (loading) {
    return (
      <Page>
        <PageHeader title="Бараа" description="Ачаалж байна…" />
        <Panel title="Бараа">
          <div className="flex flex-col gap-2">
            {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
          </div>
        </Panel>
      </Page>
    );
  }

  if (!p) {
    return (
      <Page>
        <PageHeader title="Бараа" description="Олдсонгүй" />
        <Panel title="Олдсонгүй">
          <Text size="small" className="text-ui-fg-subtle">Энэ бараа байхгүй эсвэл устсан байна.</Text>
          <div className="mt-3">
            <Button size="small" variant="secondary" onClick={() => navigate("/catalog")}>
              Бараа руу буцах
            </Button>
          </div>
        </Panel>
      </Page>
    );
  }

  const onSale = p.was_price != null && p.price != null && p.was_price > p.price;
  const inCat = (cid: string) => p.categories.some((c) => c.id === cid);

  return (
    <Page>
      <PageHeader
        title={p.title}
        description={p.subtitle || p.handle}
        back={{ to: "/app/catalog", label: "Бараа" }}
      />

      <div className="mb-1 flex flex-wrap items-center gap-2 px-6">
        {p.status === "published"
          ? <Badge color="green" size="2xsmall">Нийтэлсэн</Badge>
          : <Badge color="orange" size="2xsmall">Ноорог</Badge>}
        {onSale && <Badge color="red" size="2xsmall">Хямдралтай</Badge>}
        {canWrite && (
          <Button
            size="small"
            variant="secondary"
            isLoading={busy === "status"}
            onClick={() =>
              applySet(
                { status: p.status === "published" ? "draft" : "published" },
                "status",
                p.status === "published" ? "Сайтаас хаслаа" : "Сайтад нийтлэв",
              )
            }
          >
            {p.status === "published" ? "Сайтаас хасах" : "Сайтад нийтлэх"}
          </Button>
        )}
      </div>

      <Panel title="Нэр, тайлбар">
        <Field label="Нэр">
          <Input size="small" value={title} onChange={(e) => setTitle(e.target.value)} disabled={!canWrite} />
        </Field>
        <Field label="Товч тодорхойлолт" hint="Нэрийн доор гарах нэг мөр.">
          <Input size="small" value={subtitle} onChange={(e) => setSubtitle(e.target.value)} disabled={!canWrite} />
        </Field>
        <Field label="Тайлбар" wide>
          <Textarea rows={5} value={description} onChange={(e) => setDescription(e.target.value)} disabled={!canWrite} />
        </Field>
        <Field
          label="Сайтын хаяг"
          hint="Энэ бол барааны хаяг. Өөрчилбөл хуучин холбоос ажиллахаа болино."
        >
          <Input size="small" value={handle} onChange={(e) => setHandle(e.target.value)} disabled={!canWrite} />
        </Field>
        {canWrite && (
          <Button size="small" isLoading={busy === "words"} onClick={saveWords}>Хадгалах</Button>
        )}
      </Panel>

      <Panel title="Үнэ" description="Хуучин үнэ бичвэл сайт дээр дарагдсан үнэ болон хямдрал харагдана.">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <Text size="xsmall" weight="plus" className="mb-1">Зарах үнэ (₮)</Text>
            <Input size="small" value={price} onChange={(e) => setPrice(e.target.value)} disabled={!canWrite} />
          </div>
          <div>
            <Text size="xsmall" weight="plus" className="mb-1">Хуучин үнэ (₮)</Text>
            <Input
              size="small"
              value={was}
              onChange={(e) => setWas(e.target.value)}
              placeholder="хоосон = хямдралгүй"
              disabled={!canWrite}
            />
          </div>
          {canWrite && (
            <Button size="small" isLoading={busy === "money"} onClick={saveMoney}>Хадгалах</Button>
          )}
        </div>
        <Text size="xsmall" className="mt-2 text-ui-fg-muted">
          Зарах үнэ нь бүх хувилбарт хэрэгжинэ. Хувилбар тус бүрийн үнийг «Үнэ, нөөц» хуудсаар засна.
        </Text>
      </Panel>

      <Panel title="Ангилал">
        <div className="flex flex-wrap gap-2">
          {cats.map((c) => {
            const on = inCat(c.id);
            return (
              <Button
                key={c.id}
                size="small"
                variant={on ? "primary" : "secondary"}
                disabled={!canWrite || busy === "cat"}
                onClick={() =>
                  applySet(
                    on ? { category_remove: c.id } : { category_add: c.id },
                    "cat",
                    on ? `${c.name}-аас хаслаа` : `${c.name} руу нэмлээ`,
                  )
                }
              >
                {c.name}
              </Button>
            );
          })}
        </div>
        {!cats.length && <Text size="small" className="text-ui-fg-subtle">Ангилал алга.</Text>}
      </Panel>

      <Panel title="Хувилбарууд" description={`${nf(p.variants.length)} хувилбар`}>
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Хувилбар</Table.HeaderCell>
              <Table.HeaderCell>SKU</Table.HeaderCell>
              <Table.HeaderCell className="text-right">Үнэ</Table.HeaderCell>
              <Table.HeaderCell>Нөөц</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {p.variants.map((v) => (
              <Table.Row key={v.id}>
                <Table.Cell>{v.title || "—"}</Table.Cell>
                <Table.Cell><Text size="small" className="text-ui-fg-subtle">{v.sku || "—"}</Text></Table.Cell>
                <Table.Cell className="text-right">{v.price == null ? "—" : `₮${nf(v.price)}`}</Table.Cell>
                <Table.Cell>
                  {v.tracked
                    ? <Badge color="green" size="2xsmall">Тоологддог</Badge>
                    : <Text size="xsmall" className="text-ui-fg-muted">Тоологддоггүй</Text>}
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table>
      </Panel>

      <Panel title="Зураг" description={`${nf(p.images.length)} зураг`}>
        {p.images.length ? (
          <div className="flex flex-wrap gap-2">
            {p.images.map((url) => (
              <img key={url} src={url} alt="" className="h-24 w-24 rounded object-cover" />
            ))}
          </div>
        ) : (
          <Text size="small" className="text-ui-fg-subtle">Зураг алга.</Text>
        )}
        <div className="mt-3">
          <Button size="small" variant="secondary" onClick={() => { window.location.href = "/app/images"; }}>
            Зураг оруулах
          </Button>
        </div>
      </Panel>

      <Panel title="Бусад засвар">
        <Text size="small" className="text-ui-fg-subtle">
          Шинэ хувилбар нэмэх, хэмжээний сонголт өөрчлөх шиг ховор ажил Medusa-гийн хуудсан дээр
          хэвээр байна. Энэ хуудас долоо хоног бур засдаг зүйлсийг л барьдаг.
        </Text>
        <div className="mt-3">
          <Button
            size="small"
            variant="secondary"
            onClick={() => { window.location.href = `/app/products/${p.id}`; }}
          >
            Medusa-гийн барааны хуудас
          </Button>
        </div>
      </Panel>
    </Page>
  );
};

export default ProductPage;
