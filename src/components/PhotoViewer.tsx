"use client";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { useScrollLock } from "@/lib/useScrollLock";

/**
 * Visor de fotos a pantalla completa, el mismo en toda la app (ficha, lineal y galería).
 * Cabecera con el contexto y acciones en cristal; se cierra con la X, tocando el fondo o con Escape.
 */
export function PhotoViewer({ src, alt = "", title, actions, footer, onClose }: {
  src: string | null; alt?: string; title: React.ReactNode; actions?: React.ReactNode; footer?: React.ReactNode; onClose: () => void;
}) {
  useScrollLock();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", k);
    return () => { document.removeEventListener("keydown", k); prev?.focus?.({ preventScroll: true }); };
  }, [onClose]);
  return (
    <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : "Foto"} data-sheet
      className="fade-in fixed inset-0 z-[90] flex flex-col bg-black/95 outline-none" onClick={onClose}>
      <div className="flex items-center gap-2 px-3 pb-2 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] pt-[max(0.75rem,env(safe-area-inset-top))] text-on-photo" onClick={(e) => e.stopPropagation()}>
        <div className="min-w-0 flex-1 truncate text-sm font-semibold">{title}</div>
        {actions}
        <button type="button" className="btn-glass glass !w-11 !rounded-full !px-0" aria-label="Cerrar" onClick={onClose}><X size={20} /></button>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center p-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {src && <img src={src} alt={alt} className="max-h-full max-w-full rounded-lg object-contain" onClick={(e) => e.stopPropagation()} />}
      </div>
      {footer && <div className="px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2 text-center text-sm text-on-photo" onClick={(e) => e.stopPropagation()}>{footer}</div>}
    </div>
  );
}
