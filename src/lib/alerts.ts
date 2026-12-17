/** A dónde lleva cada alerta al pulsarla (null: se queda en la lista). */
export function alertHref(a: { kind?: string | null; dedupe_key?: string | null; store_id?: string | null }): string | null {
  const date = a.dedupe_key?.match(/\d{4}-\d{2}-\d{2}/)?.[0];
  if ((a.kind === "route_proposed" || a.kind === "route_unscheduled") && date) return `/routes/${date}`;
  if (a.store_id) return `/stores/${a.store_id}`;
  return null;
}
