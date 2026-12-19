"use client";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";

/**
 * Botón a progreso: mientras trabaja, el propio botón se convierte en su barra.
 * No hay porcentaje real del servidor, así que la barra avanza deprisa al principio y
 * se frena cerca del final (nunca llega sola al 100 %); al terminar se completa.
 */
export function ProgressButton({ busy, children, busyLabel, className, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { busy: boolean; busyLabel: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (busy) {
      setShown(true);
      const t0 = performance.now();
      let id = 0;
      const tick = (now: number) => { el.style.setProperty("--p", String(0.92 * (1 - Math.exp(-(now - t0) / 2200)))); id = requestAnimationFrame(tick); };
      id = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(id);
    }
    if (!shown) return;
    el.style.setProperty("--p", "1");
    const t = setTimeout(() => { el.style.setProperty("--p", "0"); setShown(false); }, 420);
    return () => clearTimeout(t);
  }, [busy]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <button ref={ref} {...rest} disabled={busy || rest.disabled} data-busy={busy || shown} aria-busy={busy} className={clsx("pbtn", className)}>
      <span aria-hidden className="pbtn-bar" />
      <span aria-live="polite">{busy ? busyLabel : children}</span>
    </button>
  );
}
