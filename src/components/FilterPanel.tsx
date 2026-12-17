"use client";
import { useId, useState } from "react";
import { Search, SlidersHorizontal } from "lucide-react";

/** Buscador de un panel de filtros (mismo aspecto en todas las pantallas). */
export function FilterSearch({ value, onChange, placeholder, label }: { value: string; onChange: (v: string) => void; placeholder: string; label: string }) {
  return (
    <div className="relative min-w-0 flex-1">
      <Search size={16} className="pointer-events-none absolute inset-y-0 left-3 my-auto text-slate-400" />
      <input aria-label={label} className="input !pl-9" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} enterKeyHint="search" />
    </div>
  );
}

/**
 * Panel de filtros único para toda la app: buscador arriba y, en el móvil, los filtros plegados tras «Filtros (n)».
 * En tablet y ordenador se ven siempre. «Limpiar filtros» y las acciones extra van en la misma fila, al final.
 */
export function FilterPanel({ search, active, onClear, clearDisabled, actions, busy, children }: {
  search?: React.ReactNode; active: number; onClear: () => void; clearDisabled?: boolean; actions?: React.ReactNode; busy?: boolean; children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const toggle = (
    <button type="button" className={search ? "btn-secondary md:hidden" : "btn-secondary w-full md:hidden"} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
      <SlidersHorizontal size={16} /> Filtros{active ? <span className="seg-count !bg-slate-900 !text-slate-50">{active}</span> : null}
    </button>
  );
  return (
    <div className="card space-y-3" aria-busy={busy}>
      {search ? <div className="flex gap-2">{search}{toggle}</div> : toggle}
      <div id={id} className="fold" data-open={open}>
        <div className="space-y-3">
          {children}
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn-ghost" disabled={clearDisabled ?? active === 0} onClick={onClear}>Limpiar filtros</button>
            {actions && <div className="ml-auto flex flex-wrap gap-2">{actions}</div>}
          </div>
        </div>
      </div>
      {busy && <span className="sr-only" role="status">Actualizando…</span>}
    </div>
  );
}
