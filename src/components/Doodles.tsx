// Hand-drawn crayon doodles (stars, squiggle, dots) used as quiet decoration.
export function Squiggle({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 24" fill="none" aria-hidden className={className}>
      <path d="M2 14c10-12 18 10 28 0s18-12 28 0 18 10 28 0 18-12 30-2" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

export function Star({ className = "", style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} style={style}>
      <path d="M12 2.5c.6 4.6 2.5 7.4 9.5 9.5-7 2.1-8.9 4.9-9.5 9.5-.6-4.6-2.5-7.4-9.5-9.5 7-2.1 8.9-4.9 9.5-9.5Z" fill="currentColor" />
    </svg>
  );
}

/** Scattered sparkles around a hero; each one floats gently (off with reduced motion). */
export function Sparkles() {
  const items = [
    { c: "text-sun", s: "h-6 w-6", p: "top-6 right-[42%]", d: "0s" },
    { c: "text-grape/60", s: "h-4 w-4", p: "top-[58%] right-[36%]", d: "1.2s" },
    { c: "text-orange/70", s: "h-5 w-5", p: "bottom-8 right-6", d: "0.6s" },
    { c: "text-berry/50", s: "h-3 w-3", p: "top-10 right-10", d: "1.8s" },
  ];
  return (
    <>
      {items.map((it, i) => (
        <Star
          key={i}
          className={`pointer-events-none absolute ${it.p} ${it.s} ${it.c}`}
          style={{ animation: `float-soft 5s ease-in-out ${it.d} infinite` }}
        />
      ))}
    </>
  );
}
