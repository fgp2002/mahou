"use client";
import clsx from "clsx";
import { useEffect, useMemo, useRef, useState } from "react";
import { filterQuery, loadFilters, saveFilters } from "@/lib/storeFilters";
import Link from "next/link";
import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.css";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";
import type { DueState } from "@/lib/domain/periodicity";
import { STATE_LABEL } from "@/lib/domain/periodicity";
import { FREQ_LABEL } from "@/lib/types";
import { googleMapsPlaceUrl } from "@/lib/domain/geo";
import { StoreFilterFields, type FilterKey } from "./StoreFilterFields";
import { MapSelectBar } from "./MapSelectBar";
import { supabaseBrowser } from "@/lib/supabase/client";
import { StartVisitButton } from "./StartVisitButton";
import { X, Search, SlidersHorizontal, List, SquareDashedMousePointer, LocateFixed, Maximize2 } from "lucide-react";

export interface MapStore {
  id: string; name: string; banner: string | null; town: string | null; address: string | null; postal_code: string | null;
  lat: number; lng: number; audit: boolean; frequency: string; state: DueState; lastVisit: string | null; deadline: string | null; approx: boolean;
  logo: string | null; chain: string | null; storeType: string | null;
}

// Colores de estado: se conservan los de antes. Audit se indica con el anillo exterior negro.
const COLORS: Record<DueState, string> = { sin_obligacion: "rgb(var(--st-none))", cumplida: "rgb(var(--st-ok))", pendiente: "rgb(var(--st-pend))", proxima: "rgb(var(--st-soon))", atrasada: "rgb(var(--st-late))" };
const BRAND = "rgb(var(--brand-600))", PIN_BG = "rgb(var(--on-photo))", PIN_INK = "rgb(var(--map-pin-ink))", AUDIT_RING = "rgb(var(--map-audit))";
const STORE_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l1.5-5h15L21 9"/><path d="M4 9v11h16V9"/><path d="M9 20v-6h6v6"/></svg>';

function escapeAttr(s: string) { return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!)); }

function pinHtml(s: MapStore, picked = false): string {
  const ring = picked ? `0 0 0 3px ${PIN_BG}, 0 0 0 7px ${BRAND}, 0 4px 14px rgb(0 0 0 / .5)` : s.audit ? `0 0 0 3px ${COLORS[s.state]}, 0 0 0 5.5px ${AUDIT_RING}` : `0 0 0 3px ${COLORS[s.state]}`;
  const inner = s.logo
    ? `<img src="${escapeAttr(s.logo)}" alt="" decoding="async" draggable="false" style="width:24px;height:24px;object-fit:contain;pointer-events:none" onerror="this.style.display='none';this.nextElementSibling.style.display='block'"/><span style="display:none">${STORE_SVG}</span>`
    : STORE_SVG;
  const badge = picked ? `<span style="position:absolute;top:-8px;right:-8px;width:18px;height:18px;border-radius:50%;background:${BRAND};border:2px solid ${PIN_BG};display:flex;align-items:center;justify-content:center"><svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="${PIN_BG}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></span>` : "";
  return `<div style="position:relative;width:34px;height:34px;border-radius:50%;background:${PIN_BG};color:${PIN_INK};display:flex;align-items:center;justify-content:center;box-shadow:${ring}${s.approx && !picked ? ";opacity:.8" : ""}">${inner}${badge}</div>`;
}

export function MapView({ stores }: { stores: MapStore[] }) {
  const el = useRef<HTMLDivElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ref = useRef<{ L: any; map: any; cluster: any; me: any; markers: Map<string, any> } | null>(null);
  const [ready, setReady] = useState(false);
  // Filtros iniciales: los de la URL (p. ej. desde la lista) o, si no hay, los últimos usados.
  const init = useMemo(() => {
    const url = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : new URLSearchParams();
    return filterQuery(url) ? url : new URLSearchParams(loadFilters());
  }, []);
  const [q, setQ] = useState(init.get("q") ?? "");
  const [state, setState] = useState<string[]>(init.getAll("state"));
  const [town, setTown] = useState<string[]>(init.getAll("town"));
  const [freq, setFreq] = useState<string[]>(init.getAll("freq"));
  const [audit, setAudit] = useState(init.get("audit") ?? "");
  const [banner, setBanner] = useState<string[]>(init.getAll("banner"));
  const [chain, setChain] = useState<string[]>(init.getAll("chain"));
  const [type, setType] = useState<string[]>(init.getAll("type"));
  const [showFilters, setShowFilters] = useState(false);
  const [sel, setSel] = useState<MapStore | null>(null);
  const [contacts, setContacts] = useState<{ id: string; full_name: string | null; phone: string | null }[]>([]);
  const [history, setHistory] = useState<{ id: string; visit_date: string; status: string; duration_minutes: number | null }[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  // Modo selección: tocar pines los añade o quita de la ruta que se va a generar.
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const pickingRef = useRef(false);
  pickingRef.current = picking;
  const pickedRef = useRef<string[]>([]);
  const byId = useMemo(() => new Map(stores.map((s) => [s.id, s])), [stores]);

  const uniq = (xs: (string | null)[]): [string, string][] => ([...new Set(xs.filter(Boolean))].sort((a, b) => a!.localeCompare(b!, "es")) as string[]).map((x) => [x, x]);
  const towns = useMemo(() => uniq(stores.map((s) => s.town)), [stores]);
  const banners = useMemo(() => uniq(stores.map((s) => s.banner)), [stores]);
  const chains = useMemo(() => uniq(stores.map((s) => s.chain)), [stores]);
  const types = useMemo(() => uniq(stores.map((s) => s.storeType)), [stores]);
  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return stores.filter((s) =>
      (!state.length || state.includes(s.state)) && (!town.length || town.includes(s.town ?? "")) && (!freq.length || freq.includes(s.frequency)) && (!audit || s.audit) &&
      (!banner.length || banner.includes(s.banner ?? "")) && (!chain.length || chain.includes(s.chain ?? "")) && (!type.length || type.includes(s.storeType ?? "")) &&
      (!t || `${s.name} ${s.town} ${s.address}`.toLowerCase().includes(t)));
  }, [stores, q, state, town, freq, audit, banner, chain, type]);
  const activeCount = [state, town, freq, banner, chain, type].filter((x) => x.length).length + (audit ? 1 : 0);
  const filtersOn = !!(q || state.length || town.length || freq.length || audit || banner.length || chain.length || type.length);
  // Los filtros quedan en la URL y se recuerdan para la lista de tiendas.
  const fq = useMemo(() => {
    const u = new URLSearchParams();
    const add = (k: string, v: string | string[]) => { for (const x of Array.isArray(v) ? v : [v]) if (x) u.append(k, x); };
    add("q", q.trim()); add("state", state); add("town", town); add("banner", banner); add("chain", chain); add("type", type); add("freq", freq); add("audit", audit);
    return u.toString();
  }, [q, state, town, freq, audit, banner, chain, type]);
  useEffect(() => {
    saveFilters(fq);
    try { window.history.replaceState(window.history.state, "", `${window.location.pathname}${fq ? `?${fq}` : ""}`); } catch { /* nada */ }
  }, [fq]);

  // Mapa y marcadores se crean UNA vez; los filtros solo cambian qué marcadores están en el clúster.
  useEffect(() => {
    let dead = false;
    (async () => {
      const L = (await import("leaflet")).default;
      await import("leaflet.markercluster");
      if (dead || !el.current || ref.current) return;
      const map = L.map(el.current, { preferCanvas: true, zoomControl: true, zoomSnap: 0.5, wheelPxPerZoomLevel: 90, inertiaDeceleration: 2500 }).setView([36.72, -4.42], 9);
      // Vista satélite sin rótulos de comercios; encima solo las vías con su nombre.
      L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 20, maxNativeZoom: 19, keepBuffer: 4, updateWhenZooming: false, attribution: "Imágenes © Esri, Maxar, Earthstar Geographics" }).addTo(map);
      L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}", { maxZoom: 20, maxNativeZoom: 19, keepBuffer: 4, updateWhenZooming: false, attribution: "Vías © Esri" }).addTo(map);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const cluster = (L as any).markerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 50, chunkedLoading: true, animate: true, removeOutsideVisibleBounds: true });
      map.addLayer(cluster);
      const markers = new Map();
      for (const s of stores) {
        const icon = L.divIcon({ className: "", iconSize: [34, 34], iconAnchor: [17, 17], html: pinHtml(s) });
        const m = L.marker([s.lat, s.lng], { icon, title: s.name, keyboard: true });
        m.on("click", () => {
          if (pickingRef.current) {
            setPicked((cur) => (cur.includes(s.id) ? cur.filter((x) => x !== s.id) : cur.length >= 24 ? cur : [...cur, s.id]));
          } else setSel(s);
        });
        markers.set(s.id, m);
      }
      ref.current = { L, map, cluster, me: null, markers };
      setReady(true);
    })();
    // Pellizcar dentro del mapa solo hace zoom en el mapa, nunca en la página (Safari iOS).
    const node = el.current;
    const block = (e: Event) => e.preventDefault();
    node?.addEventListener("gesturestart", block, { passive: false });
    node?.addEventListener("gesturechange", block, { passive: false });
    return () => {
      dead = true;
      node?.removeEventListener("gesturestart", block);
      node?.removeEventListener("gesturechange", block);
      ref.current?.map.remove(); ref.current = null; setReady(false);
    };
  }, [stores]);

  useEffect(() => {
    const r = ref.current;
    if (!r || !ready) return;
    // Filtros y selección son independientes: lo que ya está seleccionado sigue visible aunque un filtro lo oculte.
    const ids = new Set(filtered.map((s) => s.id));
    const visible = filtered.map((s) => r.markers.get(s.id)).filter(Boolean);
    const extra = pickedRef.current.filter((id) => !ids.has(id)).map((id) => r.markers.get(id)).filter(Boolean);
    r.cluster.clearLayers();
    r.cluster.addLayers([...visible, ...extra]);
    if (filtersOn && visible.length) r.map.fitBounds(r.L.featureGroup(visible).getBounds().pad(0.15), { maxZoom: 15, animate: false });
  }, [filtered, ready, filtersOn]);

  // Repinta los pines al cambiar la selección (solo los afectados).
  const prevPicked = useRef<string[]>([]);
  useEffect(() => {
    const r = ref.current;
    if (!r || !ready) return;
    const changed = new Set([...prevPicked.current, ...picked].filter((id) => prevPicked.current.includes(id) !== picked.includes(id)));
    for (const id of changed) {
      const s = byId.get(id);
      const m = r.markers.get(id);
      if (s && m) m.setIcon(r.L.divIcon({ className: "", iconSize: [34, 34], iconAnchor: [17, 17], html: pinHtml(s, picked.includes(id)) }));
    }
    prevPicked.current = picked;
    pickedRef.current = picked;
  }, [picked, ready, byId]);

  useEffect(() => {
    setContacts([]);
    setHistory([]);
    if (!sel) return;
    let live = true;
    (async () => {
      const sb = supabaseBrowser();
      const [{ data }, { data: vs }] = await Promise.all([
        sb.from("store_contacts").select("id,full_name,phone").eq("store_id", sel.id).limit(3),
        sb.from("visits").select("id,visit_date,status,duration_minutes").eq("store_id", sel.id).in("status", ["completed", "in_progress"]).order("visit_date", { ascending: false }).limit(5),
      ]);
      if (!live) return;
      setContacts((data ?? []) as { id: string; full_name: string | null; phone: string | null }[]);
      setHistory((vs ?? []) as { id: string; visit_date: string; status: string; duration_minutes: number | null }[]);
    })();
    return () => { live = false; };
  }, [sel]);

  function locate() {
    if (!navigator.geolocation) return setMsg("Tu navegador no permite geolocalización.");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const r = ref.current;
        if (!r) return;
        r.me?.remove();
        r.me = r.L.circleMarker([p.coords.latitude, p.coords.longitude], { radius: 8, color: `rgb(${getComputedStyle(document.documentElement).getPropertyValue("--map-me").trim()})`, fillOpacity: 0.8 }).addTo(r.map);
        r.map.setView([p.coords.latitude, p.coords.longitude], 13);
        setMsg(null);
      },
      () => setMsg("No se pudo obtener tu ubicación (revisa el permiso del navegador)."),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  function fullscreen() {
    const w = wrap.current;
    if (!w) return;
    if (document.fullscreenElement) document.exitFullscreen();
    else if (w.requestFullscreen) w.requestFullscreen().then(() => setTimeout(() => ref.current?.map.invalidateSize(), 200)).catch(() => setMsg("Este navegador no permite pantalla completa aquí."));
    else setMsg("Pantalla completa no disponible en este dispositivo.");
  }

  return (
    <div ref={wrap} className="flex h-[calc(100dvh-11.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] flex-col gap-2 bg-slate-50 md:h-[calc(100dvh-7.5rem)]">
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Search size={16} className="pointer-events-none absolute inset-y-0 left-3 my-auto text-slate-400" />
          <input className="input !pl-9" placeholder="Tienda o municipio" aria-label="Buscar en el mapa" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <button type="button" className="btn-secondary md:hidden" aria-expanded={showFilters} aria-controls="map-filters" onClick={() => setShowFilters(!showFilters)}>
          <SlidersHorizontal size={16} /> Filtros{activeCount ? <span className="seg-count !bg-slate-900 !text-slate-50">{activeCount}</span> : null}
        </button>
      </div>
      <div id="map-filters" className="fold" data-open={showFilters}>
        <div className="space-y-3 pb-1">
          <StoreFilterFields facets={{ towns: towns.map(([v]) => v), banners: banners.map(([v]) => v), chains: chains.map(([v]) => v), types: types.map(([v]) => v) }}
            values={{ state, town, banner, chain, type, freq, audit: audit ? [audit] : [] }}
            onChange={(k, v) => {
              const set: Partial<Record<FilterKey, (x: string[]) => void>> = { state: setState, town: setTown, banner: setBanner, chain: setChain, type: setType, freq: setFreq, audit: (x) => setAudit(x[0] ?? "") };
              set[k]?.(v);
            }} />
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn-ghost" disabled={!filtersOn} onClick={() => { setQ(""); setState([]); setTown([]); setFreq([]); setAudit(""); setBanner([]); setChain([]); setType([]); }}>Limpiar filtros</button>
            <a className="btn-secondary ml-auto" href={`/stores${fq ? `?${fq}` : ""}`}><List size={16} /> Ver en lista</a>
          </div>
        </div>
      </div>
      <div className="h-scroll legend-fade flex items-center gap-x-3 whitespace-nowrap text-xs text-slate-600" aria-label="Leyenda">
        {(Object.keys(COLORS) as DueState[]).map((k) => <span key={k} className="flex shrink-0 items-center gap-1.5"><i aria-hidden className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: COLORS[k] }} />{STATE_LABEL[k]}</span>)}
        <span className="flex shrink-0 items-center gap-1.5"><i aria-hidden className="inline-block h-2.5 w-2.5 rounded-full bg-white" style={{ boxShadow: `0 0 0 1.5px ${AUDIT_RING}` }} />Audit</span>
        <span className="ml-auto shrink-0 pl-3 font-semibold t-num text-slate-900">{filtered.length} de {stores.length}</span>
      </div>
      {msg && <p className="text-sm text-red-600" role="alert">{msg}</p>}
      <div className="map-box relative isolate min-h-0 flex-1 overflow-hidden rounded-3xl border border-slate-200">
        <div ref={el} className="h-full w-full" />
        <div className={clsx("absolute right-3 top-3 z-[450] flex flex-col items-end gap-2", sel && "md:right-[21.75rem]")} data-no-ptr>
          <button type="button" className="btn-glass glass" aria-pressed={picking} onClick={() => { setPicking(!picking); setSel(null); }}>
            <SquareDashedMousePointer size={16} /> {picking ? "Terminar selección" : "Seleccionar tiendas"}
          </button>
          <button type="button" className="btn-glass glass !w-11 !px-0" onClick={locate} aria-label="Ir a mi ubicación"><LocateFixed size={18} /></button>
          <button type="button" className="btn-glass glass hidden !w-11 !px-0 md:inline-flex" onClick={fullscreen} aria-label="Pantalla completa"><Maximize2 size={17} /></button>
        </div>
        {!ready && <div className="skeleton absolute inset-0 z-[400] rounded-none" aria-label="Cargando mapa" />}
        {picking && (
          <MapSelectBar
            picked={picked.map((id) => byId.get(id)).filter(Boolean).map((s) => ({ id: s!.id, name: s!.name }))}
            onRemove={(id) => setPicked(picked.filter((x) => x !== id))}
            onClear={() => setPicked([])}
            onClose={() => { setPicking(false); setPicked([]); }}
          />
        )}
        {sel && (
          <aside className="map-panel absolute inset-x-0 bottom-0 z-[500] max-h-[60%] overflow-y-auto rounded-t-3xl bg-white p-4 shadow-card md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-80 md:rounded-none" aria-label={`Ficha de ${sel.name}`}>
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-semibold">{sel.name}</h3>
              <button aria-label="Cerrar ficha" className="-mr-2 -mt-2 flex h-11 w-11 items-center justify-center text-slate-500" onClick={() => setSel(null)}><X size={18} /></button>
            </div>
            <p className="text-sm text-slate-500">{sel.address}{sel.postal_code ? `, ${sel.postal_code}` : ""} {sel.town}</p>
            <dl className="my-3 space-y-1 text-sm">
              <div>Estado: <b>{STATE_LABEL[sel.state]}</b> {sel.audit && <span className="badge bg-slate-900 text-slate-50">Audit</span>}</div>
              <div>Periodicidad: {FREQ_LABEL[sel.frequency]}</div>
              <div>Última visita: {sel.lastVisit ?? "ninguna"}</div>
              {sel.deadline && sel.state !== "cumplida" && <div>Vence: {sel.deadline}</div>}
              {sel.approx && <div className="text-amber-700">Ubicación aproximada: revísala en la ficha.</div>}
            </dl>
            {contacts.length > 0 && (
              <ul className="mb-3 space-y-1 text-sm">
                {contacts.map((c) => <li key={c.id}>{c.full_name ?? "Contacto"} {c.phone && <a className="underline" href={`tel:${c.phone}`}>{c.phone}</a>}</li>)}
              </ul>
            )}
            <div className="mb-3">
              <div className="label">Últimas visitas</div>
              {history.length === 0 ? <p className="text-sm text-slate-500">Sin visitas registradas.</p> : (
                <ul className="divide-y divide-slate-100 text-sm">
                  {history.map((v) => (
                    <li key={v.id}><Link href={`/visits/${v.id}`} className="row-link -mx-2 flex min-h-11 items-center justify-between rounded-lg px-2"><span>{v.visit_date.slice(8, 10)}/{v.visit_date.slice(5, 7)}/{v.visit_date.slice(0, 4)}</span><span className="text-slate-500">{v.status === "completed" ? `${v.duration_minutes ?? "?"} min` : "En curso"}</span></Link></li>
                  ))}
                </ul>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <StartVisitButton storeId={sel.id} label="Iniciar visita" />
              <a className="btn-secondary" target="_blank" rel="noreferrer" href={googleMapsPlaceUrl(sel)}>Cómo llegar</a>
              <Link href={`/stores/${sel.id}`} className="btn-secondary col-span-2">Abrir ficha completa</Link>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
