import { Text } from "@medusajs/ui";
import { useEffect, type CSSProperties, type ReactNode } from "react";
import { ensureBrandTheme } from "./theme";
import { ensureSidebarOrder } from "./sidebar-order";

/**
 * Shared admin UI kit — one visual language for every custom route.
 *
 * The shape of a page here: a <Page> column on the admin's sheet, opened by a
 * <PageHeader>, then a stack of cards. A card is a <StatCard> (one figure) or
 * a <Panel> (a table or a block of controls). Nothing draws its own frame
 * outside those two, so a page cannot drift from the rest of the admin by
 * accident.
 *
 * The page used to be one tall white sheet with hairlines ruled across it, and
 * every block inside it was flat. Cards read better: each one is a thing you
 * can point at, and a figure that matters can be lifted out of the row in
 * accent without re-laying anything out.
 *
 * Built on verified @medusajs/ui tokens plus the few custom properties
 * lib/theme.ts defines, so light and dark both follow from the same markup.
 */

export const TONES: Record<string, string> = {
  green: "bg-ui-tag-green-bg text-ui-tag-green-icon",
  blue: "bg-ui-tag-blue-bg text-ui-tag-blue-icon",
  orange: "bg-ui-tag-orange-bg text-ui-tag-orange-icon",
  purple: "bg-ui-tag-purple-bg text-ui-tag-purple-icon",
  red: "bg-ui-tag-red-bg text-ui-tag-red-icon",
  grey: "bg-ui-tag-neutral-bg text-ui-tag-neutral-icon",
};

export const BAR_TONE: Record<string, string> = {
  green: "bg-ui-tag-green-icon",
  blue: "bg-ui-tag-blue-icon",
  orange: "bg-ui-tag-orange-icon",
  purple: "bg-ui-tag-purple-icon",
  red: "bg-ui-tag-red-icon",
  interactive: "bg-ui-fg-interactive",
};

/** The card surface, in one place: hairline, radius and lift all come from
 *  lib/theme.ts's `.shadow-elevation-card-rest` rule, which Medusa's own
 *  cards use too — so ours and theirs cannot drift apart. */
const CARD = "rounded-[16px] border border-ui-border-base bg-ui-bg-base shadow-elevation-card-rest";

/**
 * A page. Replaces the single white <Container> the routes used to open with:
 * the sheet is the admin itself now, and the page is just a column on it.
 *
 * It is also where the theme gets injected, so a cold load straight to a
 * custom route is styled without having passed through one of Medusa's own
 * pages first.
 */
export function Page({ children, className = "" }: { children: ReactNode; className?: string }) {
  useEffect(() => { ensureBrandTheme(); ensureSidebarOrder(); }, []);
  return <div className={`flex w-full flex-col pb-6 ${className}`}>{children}</div>;
}

/**
 * Page header row: title + subtitle on the left, actions on the right.
 *
 * `back` puts the way out above the title, where a detail page's way out
 * belongs. The two detail pages each had their own button floating in the body
 * instead, and one of them went on naming a page that had since been renamed —
 * which is what a label copied by hand does, eventually. Passing the
 * destination instead of drawing it keeps that from happening twice.
 */
export function PageHeader({
  title,
  description,
  actions,
  back,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  back?: { to: string; label: string };
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 px-6 pb-5 pt-6">
      <div className="min-w-0">
        {back && (
          <a
            href={back.to}
            className="text-ui-fg-muted hover:text-ui-fg-base mb-1 inline-flex items-center gap-1 text-xs transition-colors"
          >
            <span aria-hidden="true">&#8592;</span>
            {back.label}
          </a>
        )}
        <h1 className="text-ui-fg-base truncate text-[26px] font-semibold leading-tight tracking-tight">{title}</h1>
        {description && <Text className="mt-1 text-ui-fg-subtle" size="small">{description}</Text>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Responsive grid for StatCards. */
export function StatGrid({ children, cols = 4 }: { children: ReactNode; cols?: 3 | 4 | 5 }) {
  const map: Record<number, string> = {
    3: "sm:grid-cols-3",
    4: "sm:grid-cols-2 xl:grid-cols-4",
    5: "sm:grid-cols-3 xl:grid-cols-5",
  };
  return <div className={`grid grid-cols-1 ${map[cols]} gap-4 px-6 pb-2 pt-1`}>{children}</div>;
}

/**
 * One figure, as a card: a quiet label and a colored icon chip on top, the
 * number large underneath, an optional line of context below that.
 *
 * `accent` paints the card in the brand gradient and the text white. One card
 * per grid at most: it is how the page says which of four numbers is the one
 * the owner opened the page for.
 */
export function StatCard({
  icon,
  tone = "blue",
  label,
  value,
  hint,
  accent,
  loading,
}: {
  icon?: ReactNode;
  tone?: string;
  label: string;
  value: ReactNode;
  hint?: string;
  accent?: boolean;
  loading?: boolean;
}) {
  const skin = accent
    ? "rounded-[16px] border border-transparent text-white shadow-elevation-card-rest"
    : `${CARD} text-ui-fg-base`;
  const style: CSSProperties | undefined = accent
    ? { backgroundImage: "linear-gradient(135deg, #FF8A3D 0%, #E8550A 100%)" }
    : undefined;

  return (
    <div className={`${skin} p-5`} style={style}>
      <div className="flex items-start justify-between gap-2">
        <span className={accent ? "text-sm text-white/85" : "text-sm text-ui-fg-subtle"}>{label}</span>
        {icon && (
          <span
            className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${
              accent ? "bg-white/20 text-white" : TONES[tone] || TONES.blue
            }`}
          >
            {icon}
          </span>
        )}
      </div>
      {loading ? (
        <div className={`mt-4 h-7 w-28 rounded-full ${accent ? "bg-white/25" : "bg-ui-bg-component"} animate-pulse`} />
      ) : (
        <div className="mt-3 text-[26px] font-semibold leading-none tracking-tight tabular-nums">{value}</div>
      )}
      {hint && <div className={`mt-2 text-xs ${accent ? "text-white/75" : "text-ui-fg-muted"}`}>{hint}</div>}
    </div>
  );
}

/** A titled card — wraps a table, a form row, or any block of content. */
export function Panel({
  title,
  description,
  actions,
  children,
  bodyClassName = "",
}: {
  title?: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  bodyClassName?: string;
}) {
  return (
    <div className="px-6 py-3">
      <div className={`${CARD} overflow-hidden`}>
        {(title || actions) && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 pb-3 pt-4">
            <div className="min-w-0">
              {title && <Text weight="plus">{title}</Text>}
              {description && <Text size="small" className="text-ui-fg-subtle">{description}</Text>}
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
          </div>
        )}
        {/* Scroll, do not clip. A table of seven Mongolian columns is wider
            than this card on a laptop, and `overflow-hidden` cut the last ones
            off with no scrollbar, no wheel and no drag to reach them — the data
            was simply gone unless the window was wide enough. The card above
            keeps clipping both axes so its corners hold; the body scrolls
            sideways inside it. */}
        <div className={`overflow-x-auto overflow-y-hidden ${bodyClassName}`}>{children}</div>
      </div>
    </div>
  );
}

/** A card around a bare <Table>, with no title above it. */
export function TableCard({ children }: { children: ReactNode }) {
  return (
    <div className={`${CARD} overflow-hidden`}>
      <div className="overflow-x-auto overflow-y-hidden">{children}</div>
    </div>
  );
}

/** A small skeleton bar, e.g. inside table cells while loading. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`rounded-full bg-ui-bg-component animate-pulse ${className}`} />;
}

/** A horizontal proportion bar (value/max). */
export function Bar({ value, max, tone = "orange", className = "" }: { value: number; max: number; tone?: string; className?: string }) {
  const pct = Math.max(2, Math.round((value / Math.max(1, max)) * 100));
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-ui-bg-component ${className}`}>
      <div className={`h-full rounded-full ${BAR_TONE[tone] || BAR_TONE.orange}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Text-color tones for currentColor-driven SVG (mirrors BAR_TONE, as text-* utilities). */
export const LINE_TONE: Record<string, string> = {
  green: "text-ui-tag-green-icon",
  blue: "text-ui-tag-blue-icon",
  orange: "text-ui-tag-orange-icon",
  purple: "text-ui-tag-purple-icon",
  red: "text-ui-tag-red-icon",
  interactive: "text-ui-fg-interactive",
};

/**
 * Dependency-free responsive area chart (inline SVG, no chart libraries).
 * Draws a gradient area fill + crisp top line for `points[].value`, a faint
 * baseline, and emphasizes the final point with a dot. Color is driven by
 * currentColor via a `tone` text-color class (see LINE_TONE).
 */
export function AreaChart({
  points,
  height = 64,
  tone = "interactive",
  valueFormat,
}: {
  points: { label: string; value: number }[];
  height?: number;
  tone?: string;
  valueFormat?: (n: number) => string;
}) {
  const n = points.length;
  if (n === 0) return null; // nothing to draw

  // viewBox coordinate space — x stretches to container width (preserveAspectRatio="none"),
  // strokes stay crisp via vector-effect="non-scaling-stroke".
  const W = 100;
  const H = Math.max(24, height);
  const padY = 4; // keep line/dot off the top & bottom edges
  const plotH = H - padY * 2;

  const values = points.map((p) => (Number.isFinite(p.value) ? p.value : 0));
  const maxV = Math.max(0, ...values);
  const denom = maxV > 0 ? maxV : 1; // guard divide-by-zero (all-zero => flat baseline)

  const yOf = (v: number) => padY + plotH - (v / denom) * plotH;
  const xOf = (i: number) => (n === 1 ? 0 : (i / (n - 1)) * W);

  // Build [x,y] coords — a single point renders as a flat line across the width.
  const coords: [number, number][] =
    n === 1 ? [[0, yOf(values[0])], [W, yOf(values[0])]] : values.map((v, i) => [xOf(i), yOf(v)]);

  const linePath = coords.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`).join(" ");
  const areaPath = `${linePath} L${W},${H} L0,${H} Z`;
  const [lastX, lastY] = coords[coords.length - 1];
  const baseY = yOf(0);

  const gradId = `ac-grad-${Math.random().toString(36).slice(2, 9)}`;
  const last = values[values.length - 1];
  const aria = `${n} өдрийн борлуулалт${valueFormat ? `, сүүлийн ${valueFormat(last)}` : ""}`;

  return (
    <div className={`w-full ${LINE_TONE[tone] || LINE_TONE.interactive}`}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="w-full"
        style={{ height }}
        role="img"
        aria-label={aria}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.24" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        {/* faint baseline at value 0 */}
        <line x1="0" y1={baseY} x2={W} y2={baseY} stroke="currentColor" strokeOpacity="0.15" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        {/* gradient area fill (allowed to stretch) */}
        <path d={areaPath} fill={`url(#${gradId})`} stroke="none" />
        {/* crisp top line */}
        <path d={linePath} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        {/* emphasize the last point */}
        <circle cx={lastX} cy={lastY} r="2.5" fill="currentColor" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="mt-1 flex justify-between text-[10px] text-ui-fg-muted">
        <span>{points[0].label}</span>
        {n > 1 && <span>{points[n - 1].label}</span>}
      </div>
    </div>
  );
}

/** Placeholder for a card with nothing in it yet — a list before its first
 *  row, or a search that matched nothing. Keeps "empty" looking deliberate
 *  rather than broken, and gives the next action somewhere to sit. */
export function EmptyState({ icon, title, hint, action }: { icon?: ReactNode; title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
      {icon && <span className="mb-1 grid h-12 w-12 place-items-center rounded-full bg-ui-bg-component text-ui-fg-muted">{icon}</span>}
      <Text size="small" weight="plus">{title}</Text>
      {hint && <Text size="small" className="max-w-sm text-ui-fg-subtle">{hint}</Text>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

/**
 * One labelled control in a form.
 *
 * A field is a label, the control, and — where the owner would otherwise have
 * to guess — one quiet line saying what the value does. The hint is the point:
 * "Сайтын хаяг" means nothing on its own, and a shop owner who changes it
 * without being told that the old link dies will find out from a customer.
 *
 * `wide` is for a description or anything else that earns the full card. The
 * default caps the control at a readable measure, because a name box stretched
 * across a wide screen looks like somewhere to write a paragraph.
 */
export function Field({
  label,
  hint,
  wide,
  children,
}: {
  label: string;
  hint?: string;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="mb-4">
      <Text size="xsmall" weight="plus" className="mb-1.5">{label}</Text>
      <div className={wide ? "" : "max-w-xl"}>{children}</div>
      {hint && <Text size="xsmall" className="mt-1.5 text-ui-fg-muted">{hint}</Text>}
    </div>
  );
}

/**
 * A card that is a link to another page: its name, and a line on what it is
 * for. The index pages were drawing this themselves from the same class list
 * as CARD, one copy each — which is how two cards end up a pixel apart.
 */
export function NavCard({ href, label, what }: { href: string; label: string; what?: string }) {
  return (
    <a
      href={href}
      className={`${CARD} block p-5 transition-colors hover:bg-ui-bg-base-hover`}
    >
      <Text weight="plus" className="text-ui-fg-base">{label}</Text>
      {what && <Text size="small" className="mt-1 text-ui-fg-subtle">{what}</Text>}
    </a>
  );
}
