import React, { useEffect, useRef, useState } from "react";

export default function InstagramCTA() {
  const [expanded, setExpanded] = useState(false);
  const ref = useRef(null);

  const toggle = () => setExpanded((prev) => !prev);
  const collapse = () => setExpanded(false);

  // Collapse automatically when clicking/tapping outside the widget while expanded.
  useEffect(() => {
    const handleOutsidePress = (event) => {
      if (!expanded || !ref.current) return;
      if (!ref.current.contains(event.target)) collapse();
    };
    document.addEventListener("mousedown", handleOutsidePress);
    document.addEventListener("touchstart", handleOutsidePress, { passive: true });
    return () => {
      document.removeEventListener("mousedown", handleOutsidePress);
      document.removeEventListener("touchstart", handleOutsidePress);
    };
  }, [expanded]);

  const base =
    "group fixed z-40 overflow-y-auto overscroll-contain select-none max-w-[calc(100vw-12px)] border border-border/80 shadow-xl shadow-black/10 backdrop-blur-md max-md:backdrop-blur-[2px] right-0 border-r-0 transition-[width,top,left,right,border-radius,box-shadow,background-color] duration-300 ease-out motion-reduce:transition-none bg-card/40 max-md:bg-card/35 rounded-l-2xl";

  return (
    <aside
      ref={ref}
      id="balikerja-instagram-cta"
      role="complementary"
      aria-label="Follow BaliKerja di Instagram"
      style={{ top: 216.222, maxHeight: 500.333 }}
      className={`${base} ${expanded ? "w-[260px]" : "w-[56px]"}`}
    >
      <div className="flex min-h-[168px] flex-col items-center justify-between py-2 sm:min-h-[176px]">
        <button
          type="button"
          aria-label="Geser vertikal untuk memindahkan widget, horizontal untuk berpindah sisi"
          className="flex h-7 w-8 items-center justify-center rounded-md text-muted-foreground touch-none sm:h-7 sm:w-8 cursor-grab hover:bg-muted/70 hover:text-foreground active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-grip-vertical h-4 w-4" aria-hidden="true">
            <circle cx="9" cy="12" r="1" />
            <circle cx="9" cy="5" r="1" />
            <circle cx="9" cy="19" r="1" />
            <circle cx="15" cy="12" r="1" />
            <circle cx="15" cy="5" r="1" />
            <circle cx="15" cy="19" r="1" />
          </svg>
        </button>
        {!expanded && (
          <div className="flex flex-col items-center gap-1">
            <button
              type="button"
              aria-label="Buka panel sosial (Instagram)"
              aria-expanded="false"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg p-0 text-foreground transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-8 sm:w-8"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg text-white shadow-md bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888]">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
                  <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                </svg>
              </span>
            </button>
            <button
              type="button"
              aria-label="Buka panel sosial (Facebook)"
              aria-expanded="false"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg p-0 text-foreground transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-8 sm:w-8"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg text-white shadow-md bg-[#1877F2]">
                <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
                  <path d="M13.5 21v-8h2.7l.4-3h-3.1V8.1c0-.9.3-1.5 1.6-1.5h1.7V3.9c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3V10H7.3v3h2.8v8h3.4z" />
                </svg>
              </span>
            </button>
          </div>
        )}

        {expanded && (
          <nav className="flex w-full flex-col gap-1.5 px-3 pt-1 pb-1">
            <a
              href="https://instagram.com/balikerja"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Buka panel sosial (Instagram)"
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-foreground hover:opacity-90 transition-colors bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888]"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 shrink-0" aria-hidden="true">
                <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
              </svg>
              <span>Ikuti di Instagram</span>
            </a>
            <a
              href="https://facebook.com/balikerja"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Buka panel sosial (Facebook)"
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-foreground hover:opacity-90 transition-colors bg-[#1877F2]"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5 shrink-0" aria-hidden="true">
                <path d="M13.5 21v-8h2.7l.4-3h-3.1V8.1c0-.9.3-1.5 1.6-1.5h1.7V3.9c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3V10H7.3v3h2.8v8h3.4z" />
              </svg>
              <span>Ikuti di Facebook</span>
            </a>
          </nav>
        )}

        <button
          type="button"
          aria-label={expanded ? "Tutup panel Instagram" : "Buka panel Instagram"}
          aria-expanded={expanded}
          onClick={toggle}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-transparent text-foreground transition-colors hover:bg-secondary focus-visible:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide h-4 w-4" aria-hidden="true">
            {expanded ? <path d="m9 6 6 6-6 6" /> : <path d="m15 18-6-6 6-6" />}
          </svg>
        </button>
      </div>
    </aside>
  );
}
