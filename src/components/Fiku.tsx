"use client";
import { useEffect, useState } from "react";

export type FikuMood = "idle" | "listening" | "thinking" | "talking" | "drawing";

/**
 * Fiku – the pencil creature. Drop your own artwork into
 * public/postac/fiku.png (transparent PNG) and it replaces this placeholder.
 */
const ART = "/postac/fiku.png";

export default function Fiku({ mood = "idle", size = 140 }: { mood?: FikuMood; size?: number }) {
  const [useArt, setUseArt] = useState(false);
  useEffect(() => {
    // Use the real artwork only once we know the file exists.
    const img = new Image();
    img.onload = () => setUseArt(true);
    img.src = ART;
  }, []);
  const anim =
    mood === "drawing" ? "fiku-wiggle 0.35s ease-in-out infinite" : "fiku-bob 2.4s ease-in-out infinite";

  return (
    <div className="relative select-none" style={{ width: size, height: size * 1.4 }} aria-label="Fiku, ołówek-pomocnik">
      {mood === "listening" && (
        <span className="absolute inset-x-0 top-1/3 mx-auto h-1/3 w-2/3 rounded-full" style={{ animation: "fiku-pulse 1.2s ease-out infinite" }} />
      )}
      <div className="h-full w-full origin-bottom" style={{ animation: anim }}>
        {useArt ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={ART} alt="" className="h-full w-full object-contain" />
        ) : (
          <FikuSvg mood={mood} />
        )}
      </div>
      {mood === "thinking" && (
        <div className="absolute -right-2 top-0 flex gap-1">
          {[0, 1, 2].map((i) => (
            <span key={i} className="block h-2.5 w-2.5 rounded-full bg-grape" style={{ animation: `fiku-bob 1s ${i * 0.15}s infinite` }} />
          ))}
        </div>
      )}
    </div>
  );
}

function FikuSvg({ mood }: { mood: FikuMood }) {
  const eyeY = mood === "thinking" ? 76 : 82;
  const stroke = { stroke: "#2b2140", strokeWidth: 4, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  return (
    <svg viewBox="0 0 120 170" className="h-full w-full overflow-visible">
      {/* arms */}
      <path d="M26 100 Q8 96 6 80" fill="none" {...stroke} />
      <path d={mood === "talking" || mood === "listening" ? "M94 100 Q114 92 112 72" : "M94 100 Q112 104 114 118"} fill="none" {...stroke} />
      {/* eraser + ferrule */}
      <rect x="28" y="8" width="64" height="30" rx="12" fill="#ff9fb8" {...stroke} />
      <rect x="26" y="34" width="68" height="16" rx="4" fill="#cfd6e6" {...stroke} />
      <path d="M30 42 H90" {...stroke} strokeWidth={2} />
      {/* body */}
      <path d="M26 50 H94 V122 H26 Z" fill="#ffd23f" {...stroke} />
      <path d="M48 50 V122 M72 50 V122" stroke="#e9b500" strokeWidth={3} />
      {/* wood tip + graphite */}
      <path d="M26 122 L60 164 L94 122 Z" fill="#f6d2a4" {...stroke} />
      <path d="M50 152 L60 164 L70 152 Z" fill="#2b2140" {...stroke} />
      {/* face */}
      <ellipse cx="45" cy={eyeY} rx="8" ry="10" fill="#fff" {...stroke} strokeWidth={3} />
      <ellipse cx="75" cy={eyeY} rx="8" ry="10" fill="#fff" {...stroke} strokeWidth={3} />
      <circle cx={mood === "thinking" ? 47 : 46} cy={eyeY - (mood === "thinking" ? 4 : 0)} r="4" fill="#2b2140" />
      <circle cx={mood === "thinking" ? 77 : 76} cy={eyeY - (mood === "thinking" ? 4 : 0)} r="4" fill="#2b2140" />
      <ellipse cx="34" cy="98" rx="6" ry="3.5" fill="#ff9fb8" opacity="0.8" />
      <ellipse cx="86" cy="98" rx="6" ry="3.5" fill="#ff9fb8" opacity="0.8" />
      {mood === "talking" ? (
        <ellipse cx="60" cy="102" rx="8" ry="6" fill="#2b2140" style={{ transformOrigin: "60px 102px", animation: "fiku-talk 0.25s infinite" }} />
      ) : mood === "listening" ? (
        <ellipse cx="60" cy="102" rx="5" ry="5" fill="#2b2140" />
      ) : (
        <path d="M50 98 Q60 108 70 98" fill="none" {...stroke} />
      )}
    </svg>
  );
}
