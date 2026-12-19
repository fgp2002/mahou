"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Bell, ChevronRight, Search, X } from "lucide-react";
import { MahouEmblem } from "./MahouLogo";
import clsx from "clsx";
import { alertHref } from "@/lib/alerts";

export interface AlertItem { id: string; message: string; severity: string; kind?: string | null; dedupe_key?: string | null; store_id?: string | null }
interface Hit { group: string; id: string; title: string; sub: string; href: string }

const TITLES: [string, string][] = [["/map", "Mapa"], ["/stores", "Tiendas"], ["/inventory", "Inventario"], ["/visits", "Visitas"], ["/gallery", "Galería"], ["/incidents", "Incidencias"], ["/economy", "Economía"], ["/agreements", "Acuerdos"], ["/routes", "Rutas"], ["/reports", "Informes"], ["/settings", "Ajustes"]];

/** Barra superior fija: título que aparece al bajar, búsqueda global y campana de alertas. */
export function TopBar({ unread, alerts }: { unread: number; alerts: AlertItem[] }) {
  const path = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [bell, setBell] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  // En el móvil el campo es estrecho: el texto de ayuda se acorta para que no quede cortado.
  const [wide, setWide] = useState(false);
  useEffect(() => { const mq = window.matchMedia("(min-width: 1024px)"); const on = () => setWide(mq.matches); on(); mq.addEventListener("change", on); return () => mq.removeEventListener("change", on); }, []);
  // Búsqueda desplegable: en el móvil, al buscar, el campo ocupa toda la barra.
  const expand = searchOpen && !wide;
  const today = new Date().toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Madrid" });
  const title = path === "/" ? "Hoy" : TITLES.find(([p]) => path.startsWith(p))?.[1] ?? "";

  useEffect(() => {
    const root = document.querySelector(".scroll-root");
    if (!root) return;
    const on = () => setScrolled(root.scrollTop > 36);
    on();
    root.addEventListener("scroll", on, { passive: true });
    return () => root.removeEventListener("scroll", on);
  }, [path]);

  useEffect(() => { setSearchOpen(false); setBell(false); setQ(""); }, [path]);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { const t = e.target as HTMLElement; if (e.key === "/" && !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && !t.isContentEditable) { e.preventDefault(); input.current?.focus(); } };
    document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k);
  }, []);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setHits([]); return; }
    let cancelled = false;
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const r = await fetch(`/api/search?q=${encodeURIComponent(term)}`);
        const j = r.ok ? await r.json() : { hits: [] };
        if (!cancelled) setHits(j.hits ?? []);
      } catch { if (!cancelled) setHits([]); }
      if (!cancelled) setLoading(false);
    }, 250);
    return () => { cancelled = true; clearTimeout(t); };
  }, [q]);

  useEffect(() => {
    const out = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) { setSearchOpen(false); setBell(false); } };
    document.addEventListener("mousedown", out);
    return () => document.removeEventListener("mousedown", out);
  }, []);

  return (
    <div ref={box} className={clsx("no-print sticky top-0 z-40 -mx-4 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] transition-[background-color,box-shadow] duration-300 md:-mx-6 md:px-6 lg:pb-2 lg:pt-5 xl:-mx-10 xl:px-10", scrolled && "bg-[rgb(var(--gl-bg)/0.55)] shadow-[0_10px_30px_-18px_rgb(var(--bd-4)/0.6)] backdrop-blur-2xl")}>
      <div className="page relative flex items-center gap-2.5">
        <Link href="/" aria-label={title ? `Mahou · ${title}. Ir a inicio` : "Mahou · Inicio"} aria-hidden={expand || undefined} tabIndex={expand ? -1 : undefined} className={clsx("collapse-x flex h-11 shrink-0 items-center justify-center overflow-hidden lg:hidden", expand ? "-mr-2.5 w-0 opacity-0" : "w-9")}><MahouEmblem size={30} /></Link>
        <div className="hidden min-w-0 flex-1 lg:block">
          <p className="text-xs text-slate-500 first-letter:uppercase" suppressHydrationWarning>{today}</p>
          <p className="flex items-center gap-1.5 text-lg font-medium tracking-[-0.01em]"><MahouEmblem size={16} />{title || "Mahou"}</p>
        </div>
        <div className="relative min-w-0 flex-1 lg:w-[22rem] lg:flex-none">
          <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 z-10 -translate-y-1/2 text-slate-500" />
          <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setSearchOpen(true); }} onFocus={() => setSearchOpen(true)} onKeyDown={(e) => { if (e.key === "Escape") { setSearchOpen(false); (e.target as HTMLInputElement).blur(); } }}
            placeholder={wide ? "Buscar tiendas, contactos, pagos…" : "Buscar"} aria-label="Buscar tiendas, contactos y pagos" enterKeyHint="search" className="input !rounded-full !border-[rgb(var(--gl-edge)/var(--gl-edge-a))] !bg-[rgb(var(--gl-bg)/0.6)] !pl-10 !pr-14 shadow-[inset_0_1px_0_rgb(255_255_255/0.5)] backdrop-blur-xl" />
          {!q && wide && <kbd aria-hidden className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-md soft px-1.5 py-0.5 text-2xs font-semibold text-slate-500">/</kbd>}
          {q && <button aria-label="Borrar búsqueda" onClick={() => { setQ(""); setHits([]); }} className="icon-btn absolute inset-y-0 right-0 my-auto !rounded-full"><X size={16} /></button>}
          {searchOpen && q.trim().length >= 2 && (
            <div className="drop-down absolute inset-x-0 top-full mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-pop">
              {hits.length === 0 ? <div className="p-4 text-sm text-slate-500">{loading ? "Buscando…" : "Sin resultados."}</div> : (
                <ul key={q.trim()} className="stagger max-h-[70vh] overflow-y-auto text-sm">
                  {hits.map((h, k) => (
                    <li key={h.group + h.id} style={{ "--i": k } as React.CSSProperties}>
                      {(k === 0 || hits[k - 1].group !== h.group) && <div className="sticky top-0 bg-slate-100 px-4 py-1.5 text-2xs font-bold uppercase tracking-[0.1em] text-slate-500">{h.group}</div>}
                      <Link href={h.href} className="row-link flex min-h-12 flex-col justify-center border-t border-slate-100 px-4 py-2"><b className="truncate">{h.title}</b>{h.sub && <span className="truncate text-xs text-slate-500">{h.sub}</span>}</Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
        <div className={clsx("collapse-x relative shrink-0", expand && "-ml-2.5 w-0 opacity-0")} aria-hidden={expand || undefined}>
          <button tabIndex={expand ? -1 : undefined} aria-label={`Alertas${unread ? `, ${unread} sin leer` : ""}`} aria-expanded={bell} onClick={() => { setBell(!bell); setSearchOpen(false); }}
            className="tap relative flex h-11 w-11 items-center justify-center rounded-full border border-[rgb(var(--gl-edge)/var(--gl-edge-a))] bg-[rgb(var(--gl-bg)/0.6)] text-slate-900 backdrop-blur-xl">
            <Bell size={19} />
            {unread > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1 text-2xs font-bold text-on-accent ring-2 ring-[#fff]/80">{unread > 99 ? "99+" : unread}</span>}
          </button>
          {bell && (
            <div className="pop-tr absolute right-0 top-full mt-2 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-4 shadow-pop">
              <div className="t-section mb-2">Alertas</div>
              {alerts.length === 0 ? <p className="text-sm text-slate-500">Todo en orden, sin alertas.</p> : (
                <ul className="stagger max-h-80 divide-y divide-slate-100 overflow-y-auto text-sm">
                  {alerts.map((a, k) => {
                    const href = alertHref(a);
                    const tone = a.severity === "error" ? "bg-st-late" : a.severity === "warning" ? "bg-st-soon" : "bg-st-none";
                    const body = <><span aria-hidden className={clsx("mt-1.5 h-2 w-2 shrink-0 rounded-full", tone)} /><span className="min-w-0 flex-1">{a.message}</span>{href && <ChevronRight size={16} className="mt-0.5 shrink-0 text-slate-400" />}</>;
                    return <li key={a.id} style={{ "--i": k } as React.CSSProperties}>{href ? <Link href={href} className="row-link -mx-2 flex min-h-11 items-start gap-2.5 rounded-lg px-2 py-2.5">{body}</Link> : <p className="flex items-start gap-2.5 py-2.5">{body}</p>}</li>;
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
