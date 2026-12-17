"use client";
import { Sheet } from "./Sheet";
import { useEffect, useId, useMemo, useState } from "react";
import clsx from "clsx";
import { Check, ChevronDown, Search } from "lucide-react";

/**
 * Filtro de selección múltiple. El nombre queda fijo arriba; el botón resume la selección
 * («Todos», el nombre si es uno, o «N seleccionados»). Se abre como hoja (móvil) o ventana (iPad/ordenador).
 */
export function MultiFilter({ label, values, onChange, options, all = "Todos", single = false }: {
  label: string; values: string[]; onChange: (v: string[]) => void; options: [string, string][]; all?: string; single?: boolean;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [draft, setDraft] = useState<string[]>(values);
  // Al abrir se parte de la selección actual (solo al abrir, para no pisar lo que se marca).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (open) { setDraft(values); setQ(""); } }, [open]);

  const labelOf = new Map(options);
  const summary = values.length === 0 ? all : values.length === 1 ? labelOf.get(values[0]) ?? values[0] : `${values.length} seleccionados`;
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return options.filter(([, l]) => !t || l.toLowerCase().includes(t));
  }, [options, q]);
  const toggle = (v: string) => setDraft(draft.includes(v) ? draft.filter((x) => x !== v) : single ? [v] : [...draft, v]);
  const apply = (v: string[]) => { onChange(v); setOpen(false); };

  return (
    <div className="min-w-0">
      <label className="label" htmlFor={id}>{label}</label>
      <button id={id} type="button" onClick={() => setOpen(true)} aria-haspopup="dialog"
        className={clsx("input flex items-center justify-between gap-2 text-left", values.length && "!border-slate-900")}>
        <span className={clsx("truncate", values.length ? "font-semibold text-slate-900" : "text-slate-700")}>{summary}</span>
        <ChevronDown size={16} className="shrink-0 text-slate-400" />
      </button>

      {open && (
        <Sheet title={label} onClose={() => setOpen(false)}
          footer={<div className="flex gap-2"><button type="button" className="btn-secondary" onClick={() => apply([])}>Limpiar</button><button type="button" className="btn flex-1" onClick={() => apply(draft)}>Aplicar{draft.length ? ` (${draft.length})` : ""}</button></div>}>
          {options.length > 8 && (
            <div className="relative mb-2">
              <Search size={16} className="pointer-events-none absolute inset-y-0 left-3 my-auto text-slate-400" />
              <input className="input !pl-9" placeholder="Buscar…" value={q} onChange={(e) => setQ(e.target.value)} aria-label={`Buscar en ${label}`} />
            </div>
          )}
          <ul className="-mx-2" role="listbox" aria-multiselectable={!single} aria-label={label}>
            <li>
              <button type="button" onClick={() => setDraft([])} className="row-link flex min-h-11 w-full items-center gap-3 rounded-lg px-2 text-left text-sm">
                <Box on={draft.length === 0} />
                <span className="font-semibold">{all}</span>
              </button>
            </li>
            {shown.map(([v, l]) => {
              const on = draft.includes(v);
              return (
                <li key={v}>
                  <button type="button" role="option" aria-selected={on} onClick={() => toggle(v)} className="row-link flex min-h-11 w-full items-center gap-3 rounded-lg px-2 text-left text-sm">
                    <Box on={on} />
                    <span className="min-w-0 truncate">{l}</span>
                  </button>
                </li>
              );
            })}
            {shown.length === 0 && <li className="p-3 text-sm text-slate-500">Sin coincidencias.</li>}
          </ul>
        </Sheet>
      )}
    </div>
  );
}

function Box({ on }: { on: boolean }) {
  return <span aria-hidden className={clsx("flex h-5 w-5 shrink-0 items-center justify-center rounded-md border", on ? "border-slate-900 bg-slate-900 text-slate-50" : "border-slate-300")}>{on && <Check size={13} strokeWidth={3} />}</span>;
}
