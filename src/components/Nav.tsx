"use client";
import Link, { useLinkStatus } from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { MahouEmblem } from "./MahouLogo";
import { Sheet } from "./Sheet";
import {
  CalendarDays, Waypoints, Map, Route, Store, List, Boxes, ClipboardCheck, History, TriangleAlert, Images, Users, ListChecks, UsersRound, Gauge,
  Euro, ChartPie, Handshake, FileChartColumn, ShieldUser, UserCog, Network, BriefcaseBusiness, KeyRound, ScrollText, Settings, Clock, Tags, Trash2,
  CircleUser, LogOut, Ellipsis, Plus, PanelLeftOpen, PanelLeftClose, ChevronDown,
} from "lucide-react";
import { can } from "@/lib/enterprise/roles";
import { safeLogout } from "@/lib/offline/logout";
import { NAV_COOKIE } from "@/lib/navPref";

type Ico = typeof Store;
// «perm»: permiso necesario para ver la entrada (la base de datos aplica la seguridad de verdad).
interface Item { href: string; label: string; icon: Ico; perm?: string | string[] }
interface Group { label: string; icon: Ico; href?: string; perm?: string | string[]; items?: Item[] }

// Cada icono dice lo que pone la etiqueta.
const GROUPS: Group[] = [
  { label: "Hoy", icon: CalendarDays, href: "/" },
  { label: "Planificación", icon: Waypoints, items: [{ href: "/map", label: "Mapa", icon: Map, perm: "tiendas.consultar" }, { href: "/routes", label: "Rutas", icon: Route, perm: "rutas.crear" }] },
  { label: "Tiendas", icon: Store, items: [{ href: "/stores", label: "Listado", icon: List, perm: "tiendas.consultar" }, { href: "/inventory", label: "Inventario", icon: Boxes, perm: "inventario.consultar" }] },
  { label: "Visitas", icon: ClipboardCheck, items: [{ href: "/visits", label: "Historial", icon: History, perm: "visitas.consultar" }, { href: "/incidents", label: "Incidencias", icon: TriangleAlert, perm: "incidencias.consultar" }, { href: "/gallery", label: "Galería", icon: Images, perm: "fotos.consultar" }] },
  { label: "Equipo", icon: Users, items: [{ href: "/tasks", label: "Tareas", icon: ListChecks, perm: "tareas.consultar" }, { href: "/team", label: "Mi equipo", icon: UsersRound, perm: "usuarios.consultar" }, { href: "/direction", label: "Panel de dirección", icon: Gauge, perm: ["informes.exportar", "panel.exportar"] }] },
  { label: "Economía", icon: Euro, items: [{ href: "/economy", label: "Resumen", icon: ChartPie, perm: "pagos.consultar" }, { href: "/agreements", label: "Acuerdos", icon: Handshake, perm: "acuerdos.consultar" }] },
  { label: "Informes", icon: FileChartColumn, href: "/reports", perm: "informes.consultar" },
  { label: "Administración", icon: ShieldUser, items: [{ href: "/admin/users", label: "Usuarios", icon: UserCog, perm: ["usuarios.crear", "usuarios.editar"] }, { href: "/admin/structure", label: "Organización", icon: Network, perm: "estructura.consultar" }, { href: "/admin/portfolios", label: "Carteras", icon: BriefcaseBusiness, perm: ["carteras.asignar", "carteras.administrar"] }, { href: "/admin/permissions", label: "Roles y permisos", icon: KeyRound, perm: "usuarios.consultar" }, { href: "/admin/audit", label: "Auditoría", icon: ScrollText, perm: "auditoria.consultar" }] },
  { label: "Ajustes", icon: Settings, items: [{ href: "/settings?tab=jornada", label: "Jornada", icon: Clock, perm: "rutas.crear" }, { href: "/settings?tab=catalogo", label: "Catálogo", icon: Tags, perm: "catalogos.administrar" }, { href: "/settings?tab=papelera", label: "Papelera", icon: Trash2, perm: "tiendas.editar" }, { href: "/settings?tab=app", label: "App y cuenta", icon: CircleUser }] },
];

function visibleGroups(perms: string[]): Group[] {
  const ok = (i: Item) => !i.perm || (Array.isArray(i.perm) ? i.perm.some((p) => can(perms, p)) : can(perms, i.perm));
  return GROUPS.map((g) => (g.items ? { ...g, items: g.items.filter(ok) } : g)).filter((g) => (g.href ? ok({ href: g.href, label: g.label, icon: g.icon, perm: g.perm }) : (g.items?.length ?? 0) > 0));
}

const MOBILE_LEFT = [{ href: "/", label: "Hoy", icon: CalendarDays }, { href: "/map", label: "Mapa", icon: Map }];
const MOBILE_RIGHT = [{ href: "/stores", label: "Tiendas", icon: Store }];

function Pending() {
  const { pending } = useLinkStatus();
  return <span aria-hidden className={clsx("ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-current transition-opacity duration-150", pending ? "animate-pulse opacity-100" : "opacity-0")} />;
}

function useActive() {
  const path = usePathname();
  const sp = useSearchParams();
  return (href: string) => {
    const [p, q] = href.split("?");
    if (p === "/") return path === "/";
    if (q) {
      const want = new URLSearchParams(q).get("tab");
      return path.startsWith(p) && (sp.get("tab") ?? "jornada") === want;
    }
    if (p === "/stores") return path.startsWith("/stores") && path !== "/stores/new";
    if (p === "/visits") return path.startsWith("/visits") && path !== "/visits/new";
    return path === p || path.startsWith(p + "/");
  };
}

export function Nav({ perms = ["todo.todo"], who, initialOpen = false }: { unread?: number; perms?: string[]; who?: { name: string; role: string } | null; initialOpen?: boolean }) {
  const groups = visibleGroups(perms);
  const canVisit = can(perms, "visitas.crear");
  const mobileLeft = MOBILE_LEFT.filter((x) => x.href !== "/map" || can(perms, "tiendas.consultar"));
  const mobileRight = MOBILE_RIGHT.filter(() => can(perms, "tiendas.consultar"));
  const path = usePathname();
  const router = useRouter();
  const isActive = useActive();
  const [more, setMore] = useState(false);
  const [fly, setFly] = useState<{ label: string; top: number } | null>(null);
  const flyRef = useRef<HTMLDivElement>(null);
  const groupActive = (g: Group) => (g.href ? isActive(g.href) : (g.items ?? []).some((i) => isActive(i.href)));

  // Menú lateral desplegado (ordenador). El estado inicial llega del servidor (cookie) para que no haya salto.
  const [open, setOpen] = useState(initialOpen);
  // Secciones abiertas dentro del menú desplegado: por defecto, la de la pantalla actual.
  const [openGroups, setOpenGroups] = useState<Set<string>>(() => new Set(groups.filter((g) => g.items && groupActive(g)).map((g) => g.label)));
  useEffect(() => { const g = groups.find((x) => x.items && groupActive(x)); if (g) setOpenGroups((s) => (s.has(g.label) ? s : new Set(s).add(g.label))); }, [path]); // eslint-disable-line react-hooks/exhaustive-deps

  function toggleRail() {
    const next = !open;
    setOpen(next);
    setFly(null);
    try { document.cookie = `${NAV_COOKIE}=${next ? "open" : "closed"}; path=/; max-age=31536000; samesite=lax`; } catch { /* sin cookies */ }
    const shell = document.querySelector<HTMLElement>(".app-shell");
    if (shell) shell.dataset.nav = next ? "open" : "closed";
  }
  // Cuando termina la animación, los mapas y gráficos recalculan su tamaño.
  useEffect(() => {
    const main = document.querySelector(".app-main");
    if (!main) return;
    const done = (e: Event) => { if ((e as TransitionEvent).propertyName === "margin-left") window.dispatchEvent(new Event("resize")); };
    main.addEventListener("transitionend", done);
    return () => main.removeEventListener("transitionend", done);
  }, []);

  // Móvil: la barra inferior se achica al bajar y vuelve a su tamaño al subir o al llegar arriba.
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    setCompact(false);
    const root = document.querySelector<HTMLElement>(".scroll-root");
    if (!root) return;
    let last = root.scrollTop, acc = 0, raf = 0;
    const on = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const y = root.scrollTop;
        const dy = y - last; last = y;
        if (y < 24) { acc = 0; setCompact(false); return; }
        acc = Math.sign(dy) === Math.sign(acc) ? acc + dy : dy;
        if (acc > 16) setCompact(true);
        else if (acc < -16) setCompact(false);
      });
    };
    root.addEventListener("scroll", on, { passive: true });
    return () => { root.removeEventListener("scroll", on); if (raf) cancelAnimationFrame(raf); };
  }, [path]);

  useEffect(() => { setMore(false); setFly(null); }, [path]);
  useEffect(() => {
    if (!fly) return;
    const out = (e: MouseEvent) => { const t = e.target as Element; if (!flyRef.current?.contains(t) && !t.closest?.(".rail")) setFly(null); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setFly(null); };
    document.addEventListener("mousedown", out); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", out); document.removeEventListener("keydown", esc); };
  }, [fly]);

  async function logout() {
    // Antes de salir se intenta enviar lo pendiente; lo que no se pueda enviar se queda guardado en el móvil.
    if (!(await safeLogout())) return;
    router.replace("/login");
    router.refresh();
  }

  const moreActive = !["/", "/map", "/visits/new"].includes(path) && !path.startsWith("/stores");
  // Con el menú desplegado el nombre ya se lee: no hace falta la etiqueta flotante.
  const tip = (label: string) => (open ? { "data-tip": "" } : { "aria-label": label });
  const initials = (who?.name ?? "M").trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

  return (
    <>
      {/* Ordenador: barra lateral en píldora oscura. Cerrada solo iconos (cada grupo abre su menú al lado);
          desplegada se leen los nombres y cada grupo se abre dentro. Tiene su propio desplazamiento. */}
      <aside className="nav-aside fixed inset-y-0 left-0 z-30 hidden p-4 lg:flex" data-open={open}>
        <div className="rail flex min-h-0 w-full flex-col rounded-[2rem] py-4">
          <div className="rail-pad flex shrink-0 flex-col gap-2">
            <Link href="/" aria-label="Mahou · Inicio" data-tip="" className="flex h-11 items-center">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center"><MahouEmblem size={28} tone="white" /></span>
              <span className="rail-label pl-1 text-lg font-semibold tracking-tight text-[#fff]">Mahou</span>
            </Link>
            {canVisit && (
              <Link href="/visits/new" {...tip("Iniciar visita")} aria-current={path === "/visits/new" ? "page" : undefined} className="rail-row rail-cta">
                <span className="rail-ico"><Plus size={20} strokeWidth={2.3} /></span><span className="rail-label">Iniciar visita</span>
              </Link>
            )}
          </div>
          <span aria-hidden className="rail-sep my-3 h-px shrink-0 bg-[#fff]/15" />
          <nav className="rail-scroll rail-pad flex min-h-0 flex-1 flex-col gap-1.5" aria-label="Principal">
            {groups.map((g) => {
              const Icon = g.icon;
              const act = groupActive(g);
              if (g.href) return (
                <Link key={g.label} href={g.href} {...tip(g.label)} aria-current={act ? "page" : undefined} data-on={act} className="rail-row">
                  <span className="rail-ico"><Icon size={19} strokeWidth={act ? 2.3 : 1.9} /></span><span className="rail-label">{g.label}</span>
                </Link>
              );
              const gOpen = open && openGroups.has(g.label);
              return (
                <div key={g.label} className="flex flex-col">
                  <button type="button" {...tip(g.label)} aria-expanded={open ? gOpen : fly?.label === g.label} aria-haspopup={open ? undefined : "menu"} data-on={act && !gOpen}
                    className="rail-row"
                    onClick={(e) => {
                      if (open) { setOpenGroups((s) => { const n = new Set(s); if (n.has(g.label)) n.delete(g.label); else n.add(g.label); return n; }); return; }
                      const r = e.currentTarget.getBoundingClientRect(); setFly(fly?.label === g.label ? null : { label: g.label, top: r.top });
                    }}>
                    <span className="rail-ico"><Icon size={19} strokeWidth={act ? 2.3 : 1.9} /></span>
                    <span className={clsx("rail-label flex-1 text-left", act && "text-[#fff]")}>{g.label}</span>
                    <ChevronDown aria-hidden size={16} className={clsx("rail-label rail-chev mr-3", gOpen && "rotate-180")} />
                  </button>
                  <div className="nav-fold" data-open={gOpen} inert={!gOpen}>
                    <div>
                      <ul className="rail-sub">
                        {(g.items ?? []).map((i) => {
                          const on = isActive(i.href); const I = i.icon;
                          return (
                            <li key={i.href}>
                              <Link href={i.href} data-tip="" aria-current={on ? "page" : undefined} data-on={on} className="rail-subrow">
                                <I size={16} strokeWidth={on ? 2.3 : 1.9} className="shrink-0" /><span className="truncate">{i.label}</span><Pending />
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  </div>
                </div>
              );
            })}
          </nav>
          <div className="rail-pad mt-2 flex shrink-0 flex-col gap-1.5">
            <button type="button" onClick={toggleRail} aria-label={open ? "Contraer menú" : "Desplegar menú"} aria-expanded={open} {...(open ? { "data-tip": "" } : {})} className="rail-row">
              <span className="rail-ico">{open ? <PanelLeftClose size={19} strokeWidth={1.9} /> : <PanelLeftOpen size={19} strokeWidth={1.9} />}</span>
              <span className="rail-label">Contraer menú</span>
            </button>
            <button type="button" aria-label={who ? `${who.name} · ${who.role}` : "Cuenta"} aria-haspopup="menu" aria-expanded={fly?.label === "__me"} {...(open ? { "data-tip": "" } : {})}
              onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setFly(fly?.label === "__me" ? null : { label: "__me", top: r.top - 90 }); }}
              className="rail-row">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[rgb(255_200_212)] to-brand-600 text-sm font-semibold text-[#fff] ring-2 ring-[#fff]/20">{initials}</span>
              <span className="rail-label min-w-0 flex-1 pl-1 text-left leading-tight">
                <span className="block truncate text-sm font-semibold text-[#fff]">{who?.name ?? "Mi cuenta"}</span>
                {who && <span className="block truncate text-xs text-[#fff]/60">{who.role}</span>}
              </span>
            </button>
          </div>
        </div>
      </aside>
      {fly && (
        <div ref={flyRef} role="menu" className="pop-l card fixed z-50 hidden w-60 !p-2 lg:block" style={{ left: open ? "18rem" : "6.5rem", top: Math.max(16, Math.min(fly.top - 8, (typeof window !== "undefined" ? window.innerHeight : 800) - 320)) }}>
          {fly.label === "__me" ? (
            <>
              {who && <div className="px-3 py-2"><div className="truncate text-sm font-semibold">{who.name}</div><div className="truncate text-xs text-slate-500">{who.role}</div></div>}
              <button role="menuitem" onClick={logout} className="nav-item flex h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold text-slate-700 hover-soft"><LogOut size={18} /> Cerrar sesión</button>
            </>
          ) : (
            <>
              <div className="t-eyebrow px-3 pb-1 pt-2">{fly.label}</div>
              <ul className="stagger">
                {(groups.find((g) => g.label === fly.label)?.items ?? []).map((i, k) => {
                  const on = isActive(i.href); const I = i.icon;
                  return (
                    <li key={i.href} style={{ "--i": k } as React.CSSProperties}>
                      <Link role="menuitem" href={i.href} aria-current={on ? "page" : undefined} className={clsx("nav-item flex h-11 items-center gap-3 rounded-xl px-3 text-sm", on ? "bg-brand-600 font-semibold text-[#fff]" : "text-slate-700 hover-soft")}><I size={17} className="shrink-0" />{i.label}<Pending /></Link>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      )}

      {more && (
        <Sheet title="Más secciones" subtitle={who ? `${who.name} · ${who.role}` : undefined} onClose={() => setMore(false)}>
          <div className="-mt-1 grid gap-x-6 sm:grid-cols-2">
            {groups.filter((g) => g.items).map((g) => (
              <section key={g.label} className="py-1.5">
                <h3 className="t-eyebrow px-3 pb-1 pt-2">{g.label}</h3>
                {(g.items ?? []).map((i) => { const I = i.icon; return (
                  <Link key={i.href} href={i.href} aria-current={isActive(i.href) ? "page" : undefined} className={clsx("nav-item flex min-h-12 items-center gap-3 rounded-xl px-3 text-base", isActive(i.href) ? "bg-brand-50 font-semibold text-brand-700" : "hover:bg-slate-100")}><I size={18} className="shrink-0 opacity-80" />{i.label}</Link>
                ); })}
              </section>
            ))}
            {groups.filter((g) => g.href && g.href !== "/").map((g) => { const I = g.icon; return (
              <section key={g.label} className="py-1.5">
                <h3 className="t-eyebrow px-3 pb-1 pt-2">{g.label}</h3>
                <Link href={g.href!} aria-current={isActive(g.href!) ? "page" : undefined} className={clsx("nav-item flex min-h-12 items-center gap-3 rounded-xl px-3 text-base", isActive(g.href!) ? "bg-brand-50 font-semibold text-brand-700" : "hover:bg-slate-100")}><I size={18} className="shrink-0 opacity-80" />{g.label}</Link>
              </section>
            ); })}
          </div>
          <button onClick={logout} className="btn-ghost mt-3 w-full justify-start text-base text-slate-600"><LogOut size={18} /> Cerrar sesión</button>
        </Sheet>
      )}

      <nav aria-label="Principal" data-compact={compact} className="tabbar glass fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-[60] mx-auto flex items-center rounded-3xl px-1.5 lg:hidden">
        {mobileLeft.map(({ href, label, icon: I }) => {
          const on = isActive(href);
          return (
            <Link key={href} href={href} aria-current={on ? "page" : undefined} aria-label={compact ? label : undefined} data-tip=""
              className={clsx("tab-item nav-item", on ? "font-semibold text-brand-700" : "text-slate-600")}>
              <I size={22} strokeWidth={on ? 2.2 : 1.8} className="tab-ico" /><span className="tab-label">{label}</span>
            </Link>
          );
        })}
        {canVisit && (
          <Link href="/visits/new" aria-label="Iniciar visita" data-tip="" aria-current={path === "/visits/new" ? "page" : undefined} className="tab-plus nav-item mx-1 flex shrink-0 items-center justify-center rounded-2xl bg-brand-600 text-on-accent shadow-brand aria-[current=page]:bg-brand-700">
            <Plus size={26} strokeWidth={2.4} className="tab-ico" />
          </Link>
        )}
        {mobileRight.map(({ href, label, icon: I }) => {
          const on = isActive(href);
          return (
            <Link key={href} href={href} aria-current={on ? "page" : undefined} aria-label={compact ? label : undefined} data-tip=""
              className={clsx("tab-item nav-item", on ? "font-semibold text-brand-700" : "text-slate-600")}>
              <I size={22} strokeWidth={on ? 2.2 : 1.8} className="tab-ico" /><span className="tab-label">{label}</span>
            </Link>
          );
        })}
        <button onClick={() => setMore(true)} aria-expanded={more} aria-haspopup="dialog" aria-label={compact ? "Más" : undefined} data-tip=""
          className={clsx("tab-item nav-item", moreActive || more ? "font-semibold text-brand-700" : "text-slate-600")}>
          <Ellipsis size={22} className="tab-ico" /><span className="tab-label">Más</span>
        </button>
      </nav>
    </>
  );
}
