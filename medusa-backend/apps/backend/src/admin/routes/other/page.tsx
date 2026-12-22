import { defineRouteConfig } from "@medusajs/admin-sdk";
import { EllipsisHorizontal } from "@medusajs/icons";
import { Heading, Text } from "@medusajs/ui";
import { Link } from "react-router-dom";
import { usePermissions } from "../../lib/perms";
import type { Permission } from "../../../lib/rbac";
import { Page, PageHeader } from "../../lib/ui";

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
    label: "Аналитик",
    what: "Тэргүүлэх бараа, ангиллын харьцаа, өсөлтийн график.",
    perm: "analytics.read",
  },
  {
    href: "/app/newsletter",
    label: "Мэдээллийн захидал",
    what: "Сайт дээр бүртгүүлсэн и-мэйлүүд. CSV-ээр татна.",
    perm: "customers.read",
  },
  {
    href: "/app/marketing",
    label: "Маркетинг",
    what: "Орхисон сагс — дуусгаагүй захиалгууд.",
    perm: "orders.read",
  },
  {
    href: "/app/variant-images",
    label: "Хувилбарын зураг",
    what: "Размер бүрт тусдаа зураг. Ихэвчлэн «Зураг» хуудас хангалттай.",
    perm: "catalog.write",
  },
  {
    href: "/app/audit",
    label: "Аудит лог",
    what: "Хэн юу өөрчилсний бүртгэл.",
    perm: "team.manage",
  },
];

const OtherPage = () => {
  const { can } = usePermissions();
  const visible = ENTRIES.filter(e => !e.perm || can(e.perm));

  return (
    <Page>
      <PageHeader
        title="Бусад"
        description="Өдөр бүр хэрэггүй, гэхдээ байх ёстой хуудсууд."
      />
      <div className="grid grid-cols-1 gap-4 px-6 pb-6 pt-1 md:grid-cols-2">
        {visible.map(e => (
          <Link
            key={e.href}
            to={e.href}
            className="rounded-[16px] border border-ui-border-base bg-ui-bg-base p-5 shadow-elevation-card-rest transition-colors hover:bg-ui-bg-base-hover"
          >
            <Heading level="h3" className="mb-1">{e.label}</Heading>
            <Text size="small" className="text-ui-fg-subtle">{e.what}</Text>
          </Link>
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

export const config = defineRouteConfig({ label: "Бусад", icon: EllipsisHorizontal });
export default OtherPage;
