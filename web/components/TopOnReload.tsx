"use client";
import { useEffect } from "react";

/**
 * A reload starts at the top of the page.
 *
 * Browsers put you back where you were when you refresh, which is right for
 * Back and Forward and wrong here: this page is built from data that arrives
 * after it, so "where you were" is measured against a page that does not exist
 * yet. Refreshing from the foot of the shop left people pinned to the bottom,
 * often below everything that had loaded.
 *
 * Only a reload. Back and Forward keep the browser's restore, which is the
 * behaviour people expect from them, so `history.scrollRestoration` is left
 * alone rather than switched off for the session.
 *
 * It holds the top for a few frames instead of setting it once: the page grows
 * as pictures and in-view animations settle, and the smooth-scrolling layer
 * keeps its own idea of the offset and writes it back on the next frame. Any
 * scroll the visitor makes themselves ends the hold immediately — the point is
 * to beat the restore, not to fight the person.
 */
export function TopOnReload() {
  useEffect(() => {
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (nav?.type !== "reload") return;
    if (window.scrollY === 0) return;

    let frames = 0;
    let raf = 0;
    const release = () => { frames = 99; };
    const hold = () => {
      if (frames < 12) {
        if (window.scrollY !== 0) window.scrollTo(0, 0);
        frames++;
        raf = requestAnimationFrame(hold);
      }
    };
    window.addEventListener("wheel", release, { passive: true, once: true });
    window.addEventListener("touchstart", release, { passive: true, once: true });
    window.addEventListener("keydown", release, { once: true });

    window.scrollTo(0, 0);
    raf = requestAnimationFrame(hold);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("wheel", release);
      window.removeEventListener("touchstart", release);
      window.removeEventListener("keydown", release);
    };
  }, []);
  return null;
}
