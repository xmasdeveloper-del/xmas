"use client";
import { motion } from "framer-motion";
import { useT } from "@/components/LangProvider";
import { CountUp } from "@/components/CountUp";
import { money } from "@/lib/api";

const EASE: [number, number, number, number] = [0.22, 0.61, 0.36, 1];

/**
 * What the order just earned, on the page that confirms it.
 *
 * A balance going up somewhere the shopper cannot see is not a reward; it has
 * to be told, at the one moment they are paying attention. So the figure lands
 * a beat after the tick — late enough that it reads as a consequence of the
 * order rather than part of the furniture — counts itself up, and a light
 * passes over it once.
 *
 * The animation is decoration and says so: the number and its label are in the
 * markup from the first frame, so a reader who does not see the motion, or who
 * has asked not to, still gets the whole message. CountUp settles instantly
 * under prefers-reduced-motion.
 */
export function EarnedPoints({ points, worth }: { points: number; worth: number }) {
  const t = useT();
  if (points <= 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 14, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 260, damping: 20, delay: 0.95 }}
      className="relative z-10 mt-6 overflow-hidden rounded-2xl px-5 py-4 text-white"
      style={{ background: "linear-gradient(135deg,#FF8A3D 0%,#E8550A 100%)" }}
    >
      {/* One pass of light across the panel, once it has settled. */}
      <motion.span
        aria-hidden
        className="pointer-events-none absolute inset-y-0 w-1/3"
        style={{ background: "linear-gradient(90deg,transparent,rgba(255,255,255,.35),transparent)" }}
        initial={{ x: "-120%" }}
        animate={{ x: "320%" }}
        transition={{ duration: 1.1, delay: 1.45, ease: "easeInOut" }}
      />

      {/* Three points of light, thrown out as it lands. */}
      {[
        { x: -84, y: -14, d: 1.15 },
        { x: 78, y: -20, d: 1.28 },
        { x: 30, y: 20, d: 1.4 },
      ].map((s, i) => (
        <motion.span
          key={i}
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-1/2 h-1.5 w-1.5 rounded-full bg-white"
          initial={{ opacity: 0, x: 0, y: 0, scale: 0 }}
          animate={{ opacity: [0, 1, 0], x: s.x, y: s.y, scale: [0, 1.6, 0] }}
          transition={{ duration: 0.85, delay: s.d, ease: "easeOut" }}
        />
      ))}

      <div className="relative flex items-center justify-between gap-4">
        <div className="min-w-0 text-left">
          <div className="text-[10.5px] font-semibold uppercase tracking-[.16em] text-white/85">
            {t("ok.pointsTitle")}
          </div>
          <div className="mt-0.5 num-tabular text-[13px] text-white/85">
            {t("ok.pointsWorth").replace("{amount}", money(worth))}
          </div>
        </div>
        <div className="num-tabular shrink-0 font-display text-[26px] font-bold leading-none tracking-tight sm:text-[30px]">
          +<CountUp value={points} duration={1.1} format={n => Math.round(n).toLocaleString("en-US")} />
          <span className="ml-1.5 text-[13px] font-semibold text-white/80">{t("pts.unit")}</span>
        </div>
      </div>
    </motion.div>
  );
}

export { EASE };
