"use client";
import { FREQ_LABEL } from "@/lib/types";
import { STATE_LABEL } from "@/lib/domain/periodicity";
import { MultiFilter } from "./MultiFilter";

export type FilterKey = "state" | "town" | "banner" | "chain" | "type" | "freq" | "audit" | "geo";
export type FilterValues = Partial<Record<FilterKey, string[]>>;
export interface Facets { towns: string[]; banners: string[]; chains: string[]; types: string[] }

/** Los mismos filtros de tiendas en la lista y en el mapa (un solo sitio que mantener). */
export function StoreFilterFields({ values, onChange, facets, geo = false }: { values: FilterValues; onChange: (k: FilterKey, v: string[]) => void; facets: Facets; geo?: boolean }) {
  const same = (xs: string[]): [string, string][] => xs.map((x) => [x, x]);
  const f = (k: FilterKey, label: string, options: [string, string][], all?: string, single = false) => (
    <MultiFilter key={k} label={label} values={values[k] ?? []} onChange={(v) => onChange(k, v)} options={options} all={all} single={single} />
  );
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
      {f("state", "Estado", Object.entries(STATE_LABEL))}
      {f("town", "Municipio", same(facets.towns))}
      {f("banner", "Enseña", same(facets.banners), "Todas")}
      {f("chain", "Cadena", same(facets.chains), "Todas")}
      {f("type", "Tipo de tienda", same(facets.types))}
      {f("freq", "Periodicidad", Object.entries(FREQ_LABEL), "Todas")}
      {f("audit", "Audit", [["1", "Solo Audit"]], "Todas", true)}
      {geo && f("geo", "Ubicación", [["no", "Sin ubicación"]], "Todas", true)}
    </div>
  );
}
