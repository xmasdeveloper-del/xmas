// Scroll-triggered entrance for a section or block. Rises and fades in once as
// it enters the view; `blur` adds a soft focus-in for hero-weight blocks, and
// `delay` staggers siblings.
//
// There is deliberately no JavaScript here. This used to be a framer-motion
// component whose initial={{opacity:0}} was rendered on the server, so the
// page shipped its own content already hidden and only the bundle could bring
// it back. Now the markup is plain and visible; globals.css hides it only once
// the layout's inline script has marked the document js-ready, and that script
// reveals everything after four seconds no matter what. A page whose scripts
// never arrive is a page that simply does not animate.
export function Reveal({
  children, delay = 0, y = 28, blur = false, className,
}: {
  children: React.ReactNode;
  delay?: number;
  y?: number;
  blur?: boolean;
  className?: string;
}) {
  return (
    <div
      className={className}
      data-reveal={blur ? "blur" : ""}
      style={{ "--reveal-delay": `${delay}s`, "--reveal-y": `${y}px` } as React.CSSProperties}
    >
      {children}
    </div>
  );
}
