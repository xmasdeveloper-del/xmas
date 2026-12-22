import type { Metadata } from "next";
import { notFound } from "next/navigation";
import "../globals.css";
import "../fonts.css";
import { Toast } from "@/components/Toast";
import { MobileTabBar } from "@/components/MobileTabBar";
import { CartDrawer } from "@/components/CartDrawer";
import { QuickViewModal } from "@/components/QuickViewModal";
import { FlyLayer } from "@/components/FlyLayer";
import { SmoothScroll } from "@/components/SmoothScroll";
import { TopOnReload } from "@/components/TopOnReload";
import { SessionKeeper } from "@/components/SessionKeeper";
import { NavProgress } from "@/components/NavProgress";
import { LangProvider } from "@/components/LangProvider";
import { Consent } from "@/components/Consent";
import { LOCALES, isLang, tFor } from "@/lib/i18n";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://xmas.mn"),
  // Tab label is the bare wordmark; the descriptive line lives in the
  // description and the Open Graph title, where search and link previews use it.
  title: "X-MAS",
  description: "Converse, UGG, The North Face — оригинал пүүз, гутал, куртик нэг дороос. QPay-ээр төлж, хурдан хүргүүлээрэй.",
  openGraph: {
    title: "X-MAS — Оригинал пүүз, гутал, куртик",
    description: "Converse, UGG, The North Face — оригинал пүүз, гутал, куртик нэг дороос.",
    type: "website",
    siteName: "X-MAS",
  },
};

// Pre-render both locales → static/ISR pages, no cookies() (fast LCP).
export function generateStaticParams() {
  return LOCALES.map(lang => ({ lang }));
}

// Fonts are self-hosted in public/fonts and declared in app/fonts.css. They
// used to come from next/font/google, which fetches them from Google during
// the production build — a transient failure there broke two deploys, so the
// build no longer touches the network for them.

// Marks the document as script-capable before the first paint, which is the
// only thing that lets globals.css hide a reveal block at all, then shows each
// one as it scrolls in. It watches for cards that "load more" appends, and
// four seconds after any batch appears shows whatever is still hidden, so a
// reveal that never fires cannot cost a customer the page — that backstop
// covers the cards "load more" adds too, not just the first screen. Inline,
// tiny, and ahead of the app bundle. show() is idempotent, and a sweep that
// finds nothing re-arms nothing, so the two observers cannot feed each other.
const REVEAL_SCRIPT = `(function(){
var d=document,SEEN='is-in';
d.documentElement.className+=' js-ready';
function show(n){n.classList.add(SEEN)}
function rest(){return d.querySelectorAll('[data-reveal]:not(.'+SEEN+')')}
var io=window.IntersectionObserver?new IntersectionObserver(function(es){
  for(var i=0;i<es.length;i++){if(es[i].isIntersecting){show(es[i].target);io.unobserve(es[i].target)}}
},{rootMargin:'0px 0px -48px 0px'}):null;
function sweep(){var n=rest();for(var i=0;i<n.length;i++)show(n[i])}
function scan(){
  var n=rest();
  if(!n.length)return;
  for(var i=0;i<n.length;i++){io?io.observe(n[i]):show(n[i])}
  setTimeout(sweep,4000);
}
function start(){
  scan();
  if(window.MutationObserver)new MutationObserver(scan).observe(d.body,{childList:true,subtree:true});
}
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',start);else start();
})();`;

export default function LangLayout({ children, params }: { children: React.ReactNode; params: { lang: string } }) {
  if (!isLang(params.lang)) notFound();
  const lang = params.lang;
  const t = tFor(lang);
  return (
    <html lang={lang}>
      <head>
        {/* Marks the document as able to run scripts, before anything is
            painted, which is the only thing that lets globals.css hide a
            [data-reveal] block. Then reveals each one as it comes into view,
            watches for the cards a "load more" adds, and after four seconds
            shows whatever is somehow still hidden. Inline and tiny on purpose:
            it has to run before the first paint, and before the app bundle. */}
        <script dangerouslySetInnerHTML={{ __html: REVEAL_SCRIPT }} />
      </head>
      <body className="font-sans pb-24 lg:pb-0">
        <a href="#main" className="skip-link">{t("a11y.skip")}</a>
        <LangProvider lang={lang}>
          <NavProgress />
          <SmoothScroll />
          <TopOnReload />
          <SessionKeeper />
          <main id="main">{children}</main>
          <Toast />
          <CartDrawer />
          <QuickViewModal />
          <FlyLayer />
          <MobileTabBar />
          <Consent />
        </LangProvider>
      </body>
    </html>
  );
}
