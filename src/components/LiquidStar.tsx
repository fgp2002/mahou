"use client";
import { useEffect, useId, useRef, useState } from "react";

const STAR = "M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z";
// Ola que se repite cada 12 unidades: al desplazarla 12 parece que el líquido se mueve.
const WAVE = "M0 0q3-2.2 6 0t6 0 6 0 6 0 6 0 6 0 6 0V30H0Z";

/** Estrella de «Prioritaria» que se llena (o se vacía) como un líquido. */
export function LiquidStar({ on, size = 18 }: { on: boolean; size?: number }) {
  const id = useId().replace(/:/g, "");
  const first = useRef(true);
  const [moving, setMoving] = useState(false);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setMoving(true);
    const t = setTimeout(() => setMoving(false), 700);
    return () => clearTimeout(t);
  }, [on]);
  return (
    <svg className="liquid-star" data-on={on} data-moving={moving} width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <defs><clipPath id={`ls${id}`}><path d={STAR} /></clipPath></defs>
      <g clipPath={`url(#ls${id})`}><g className="ls-level"><path className="ls-wave" d={WAVE} fill="currentColor" /></g></g>
      <path d={STAR} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" />
    </svg>
  );
}
