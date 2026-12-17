"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { StoreFilterFields, type Facets } from "./StoreFilterFields";
import Link from "next/link";
import { Map as MapIcon } from "lucide-react";
import { FilterPanel, FilterSearch } from "./FilterPanel";
import { filterQuery, loadFilters, saveFilters } from "@/lib/storeFilters";

export type { Facets };

/** Filtros que se aplican solos (sin botón) y mantienen la URL, para poder volver atrás o compartir. */
export function StoreFilters({ facets }: { facets: Facets }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function push(next: Record<string, string | string[]>) {
    const u = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(next)) {
      u.delete(k);
      for (const x of Array.isArray(v) ? v : [v]) if (x) u.append(k, x);
    }
    u.delete("page");
    start(() => router.replace(`${path}?${u}`, { scroll: false }));
  }
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  // Al entrar sin filtros en la URL se recuperan los últimos usados (en la lista o en el mapa).
  const restored = useRef(false);
  const fq = filterQuery(new URLSearchParams(sp.toString()));
  useEffect(() => {
    if (!restored.current) {
      restored.current = true;
      const saved = loadFilters();
      if (!fq && saved && !sp.get("clear")) { setQ(new URLSearchParams(saved).get("q") ?? ""); start(() => router.replace(`${path}?${saved}`, { scroll: false })); return; }
    }
    saveFilters(fq);
  }, [fq]); // eslint-disable-line react-hooks/exhaustive-deps

  const keys = ["state", "town", "banner", "chain", "type", "freq", "audit", "geo"] as const;
  const values = Object.fromEntries(keys.map((k) => [k, sp.getAll(k)]));
  const active = keys.filter((k) => sp.get(k)).length;
  const anyFilter = !!sp.get("q") || active > 0;
  return (
    <FilterPanel busy={pending} active={active} clearDisabled={!anyFilter}
      onClear={() => { setQ(""); saveFilters(""); start(() => router.replace(path, { scroll: false })); }}
      search={<FilterSearch label="Buscar tiendas" placeholder="Nombre, municipio, dirección o ID" value={q}
        onChange={(v) => { setQ(v); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => push({ q: v.trim() }), 250); }} />}
      actions={<Link className="btn-secondary" href={`/map${fq ? `?${fq}` : ""}`}><MapIcon size={16} /> Ver en el mapa</Link>}>
      <StoreFilterFields values={values} onChange={(k, v) => push({ [k]: v })} facets={facets} geo />
    </FilterPanel>
  );
}
