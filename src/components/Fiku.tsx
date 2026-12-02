"use client";

export type FikuMood = "idle" | "listening" | "thinking" | "talking" | "drawing" | "happy";

/**
 * Fiku – the jumping pencil. Built from layers cut out of assets/fiku-zrodlo.webp
 * (see scripts/fiku-layers.mjs); eyes and mouth are drawn on top so Fiku can blink and talk.
 * All coordinates below are source-image pixels.
 */
const VIEW = { x: 220, y: 30, w: 790, h: 1215 };
const ART_H = 1118;
const YELLOW = "#fdd626";
const INK = "#2a1410";
const EYES = [
  { cx: 520, cy: 444, rx: 41, ry: 47 },
  { cx: 694, cy: 408, rx: 40, ry: 46 },
];

const BODY_ANIM: Record<FikuMood, string> = {
  idle: "fiku-breathe 3.2s ease-in-out infinite",
  talking: "fiku-chatter 0.9s ease-in-out infinite",
  listening: "fiku-lean 1.6s ease-in-out infinite",
  thinking: "fiku-sway 2.6s ease-in-out infinite",
  drawing: "fiku-scribble 0.45s ease-in-out infinite",
  happy: "fiku-jump 0.9s cubic-bezier(.3,.7,.4,1) infinite",
};
const SHADOW_ANIM: Partial<Record<FikuMood, string>> = {
  idle: "fiku-shadow-breathe 3.2s ease-in-out infinite",
  talking: "fiku-shadow-breathe 0.9s ease-in-out infinite",
  happy: "fiku-shadow-jump 0.9s cubic-bezier(.3,.7,.4,1) infinite",
};

export default function Fiku({ mood = "idle", size = 140 }: { mood?: FikuMood; size?: number }) {
  const talking = mood === "talking";
  return (
    <div
      className="fiku relative select-none"
      style={{ width: size, height: (size * VIEW.h) / VIEW.w }}
      role="img"
      aria-label="Fiku, ołówek-pomocnik"
    >
      {mood === "listening" && (
        <span className="absolute inset-x-0 top-[22%] mx-auto aspect-square w-3/4 rounded-full" style={{ animation: "fiku-pulse 1.2s ease-out infinite" }} />
      )}
      <svg viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`} className="relative h-full w-full overflow-visible">
        <ellipse
          cx={600} cy={1190} rx={185} ry={24} fill="#2b2140" opacity={0.18}
          style={{ transformBox: "fill-box", transformOrigin: "50% 50%", animation: SHADOW_ANIM[mood] }}
        />
        <g style={{ transformBox: "fill-box", transformOrigin: "50% 100%", animation: BODY_ANIM[mood] }}>
          <image href="/postac/fiku-cialo.webp" x={VIEW.x} y={VIEW.y} width={VIEW.w} height={ART_H} />
          <image
            href="/postac/fiku-iskry.webp" x={VIEW.x} y={VIEW.y} width={VIEW.w} height={ART_H}
            style={{ transformBox: "fill-box", transformOrigin: "72% 30%", animation: `fiku-twinkle ${mood === "happy" || mood === "listening" ? 0.6 : 1.8}s ease-in-out infinite` }}
          />
          {/* blink: eyelids show for a moment every few seconds */}
          <g style={{ animation: "fiku-blink 4.6s infinite" }} opacity={0}>
            {EYES.map((e) => (
              <g key={e.cx}>
                <ellipse cx={e.cx} cy={e.cy} rx={e.rx} ry={e.ry} fill={YELLOW} />
                <path d={`M${e.cx - e.rx + 6} ${e.cy + 4} Q${e.cx} ${e.cy + 26} ${e.cx + e.rx - 6} ${e.cy + 4}`} fill="none" stroke={INK} strokeWidth={11} strokeLinecap="round" />
              </g>
            ))}
          </g>
          {talking && (
            <g>
              <rect x={561} y={455} width={118} height={118} rx={40} fill={YELLOW} />
              <g style={{ transformBox: "fill-box", transformOrigin: "50% 0%", animation: "fiku-mouth 0.28s ease-in-out infinite alternate" }}>
                <path d="M571 472 Q620 486 669 461 Q675 538 623 563 Q573 548 571 472 Z" fill={INK} />
                <ellipse cx={624} cy={540} rx={30} ry={17} fill="#f7678d" />
              </g>
            </g>
          )}
        </g>
      </svg>
      {mood === "thinking" && (
        <div className="absolute -right-1 top-0 flex gap-1">
          {[0, 1, 2].map((i) => (
            <span key={i} className="block h-2.5 w-2.5 rounded-full bg-grape" style={{ animation: `fiku-dot 1s ${i * 0.15}s ease-in-out infinite` }} />
          ))}
        </div>
      )}
    </div>
  );
}
