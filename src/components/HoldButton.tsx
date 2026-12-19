"use client";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { toast } from "./Toast";

/**
 * Mantener para borrar: en lugar de la ventana «¿Seguro?», el botón se llena mientras lo
 * mantienes pulsado y actúa al completarse. Soltar antes lo vacía sin hacer nada.
 * Funciona con dedo, ratón y teclado (mantener Espacio o Intro).
 */
export function HoldButton({ onConfirm, children, label, className, disabled, ms = 1100, hint = "Mantén pulsado para confirmar" }: {
  onConfirm: () => void | Promise<unknown>; children: React.ReactNode; label?: string; className?: string; disabled?: boolean; ms?: number; hint?: string;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const raf = useRef(0);
  const t0 = useRef(0);
  const p = useRef(0);
  const done = useRef(false);
  const [holding, setHolding] = useState(false);

  const paint = (v: number) => { p.current = v; ref.current?.style.setProperty("--p", String(v)); };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  function start() {
    if (disabled || holding) return;
    done.current = false;
    setHolding(true);
    t0.current = performance.now() - p.current * ms;
    const tick = (now: number) => {
      const v = Math.min(1, (now - t0.current) / ms);
      paint(v);
      if (v >= 1) {
        done.current = true;
        setHolding(false);
        navigator.vibrate?.(12);
        void Promise.resolve(onConfirm()).finally(() => paint(0));
        return;
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  }

  function stop() {
    cancelAnimationFrame(raf.current);
    if (done.current) return;
    const quick = holding && p.current < 0.15;
    setHolding(false);
    // Se vacía con la curva de la app en vez de saltar a cero.
    const from = p.current, s = performance.now();
    const back = (now: number) => {
      const k = Math.min(1, (now - s) / 200);
      paint(from * (1 - (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf.current = requestAnimationFrame(back);
    };
    raf.current = requestAnimationFrame(back);
    if (quick) toast(hint);
  }

  return (
    <button ref={ref} type="button" disabled={disabled} aria-label={label ? `${label}. ${hint}` : undefined} data-tip={hint}
      className={clsx("hold", className)}
      onPointerDown={(e) => { if (e.button === 0) start(); }} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
      onKeyDown={(e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); start(); } }}
      onKeyUp={(e) => { if (e.key === " " || e.key === "Enter") stop(); }}
      onContextMenu={(e) => e.preventDefault()} onClick={(e) => e.preventDefault()}>
      <span aria-hidden className="hold-fill" />
      {children}
    </button>
  );
}
