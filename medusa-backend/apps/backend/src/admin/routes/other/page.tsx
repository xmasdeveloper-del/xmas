import { defineRouteConfig } from "@medusajs/admin-sdk";
import { EllipsisHorizontal } from "@medusajs/icons";
import { Text } from "@medusajs/ui";
import { usePermissions } from "../../lib/perms";
import type { Permission } from "../../../lib/rbac";
import { NavCard, Page, PageHeader } from "../../lib/ui";

/**
 * "Бусад" — the pages that are not part of a normal day.
 *
 * The sidebar had grown to twenty entries, and the five below were sitting
 * between the ones used every morning: an audit log, two mailing pages, a
 * second set of charts. Each is worth keeping and none is worth passing on the
 * way to the till, so they live here instead, one click further away.
 *
 * Nothing was deleted. Every page still answers at its own address; taking a
 * route's sidebar entry away only takes it out of the list.
 */
type Entry = { href: string; label: string; what: string; perm?: Permission };

const ENTRIES: Entry[] = [
  {
    href: "/app/analytics",
    label: "Шинжилгээ",
    what: "Аль бараа хамгийн сайн зарагдсан, ангилал хоорондоо яаж хуваагдаж байгаа вэ.",
    perm: "analytics.read",
  },
  {
    href: "/app/newsletter",
    label: "Мэдээллийн захидал",
    what: "Шинэ барааны мэдээ авахыг хүссэн хүмүүсийн и-мэйл. CSV-ээр татна.",
    perm: "customers.read",
  },
  {
    href: "/app/marketing",
    label: "Орхисон сагс",
    what: "Сагсандаа бараа хийгээд төлбөрөө дуусгаагүй хүмүүс.",
    perm: "orders.read",
  },
  {
    href: "/app/variant-images",
    label: "Хэмжээний зураг",
    what: "40, 41, 42 тус бүрт өөр зураг тавьдаг. Ихэнхдээ «Зураг» хуудас хангалттай.",
    perm: "catalog.write",
  },
  {
    href: "/app/audit",
    label: "Үйлдлийн түүх",
    what: "Ажилтан бүр юу өөрчилсний бүртгэл.",
    perm: "team.manage",
  },
];

const OtherPage = () => {
  const { can } = usePermissions();
  const visible = ENTRIES.filter(e => !e.perm || can(e.perm));

  return (
    <Page>
      <PageHeader
        title="Нэмэлт"
        description="Өдөр бүр хэрэггүй ч хэрэгтэй үедээ байх ёстой хуудсууд."
      />
      <div className="grid grid-cols-1 gap-4 px-6 pb-6 pt-1 md:grid-cols-2">
        {/* A plain href, not a router <Link>. The router is mounted with
            /app as its basename, so a <Link to="/app/analytics"> resolves
            against it and asks for /app/app/analytics — these five cards
            were the only way into those pages. */}
        {visible.map(e => (
          <NavCard key={e.href} href={e.href} label={e.label} what={e.what} />
        ))}
        {visible.length === 0 && (
          <Text size="small" className="text-ui-fg-subtle">
            Эдгээр хуудас таны эрхэд нээлттэй биш байна.
          </Text>
        )}
      </div>
    </Page>
  );
};

export const config = defineRouteConfig({ label: "Нэмэлт", icon: EllipsisHorizontal });
export default OtherPage;
