"use client";
import Link, { useLinkStatus } from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { MahouEmblem } from "./MahouLogo";
import { Sheet } from "./Sheet";
import { Sun, Store, Map, ClipboardList, Route, BarChart3, Settings, LogOut, Ellipsis, Plus, Wallet, Users, ShieldCheck } from "lucide-react";
import { can } from "@/lib/enterprise/roles";
import { safeLogout } from "@/lib/offline/logout";

type Ico = typeof Sun;
// «perm»: permiso necesario para ver la entrada (la base de datos aplica la seguridad de verdad).
interface Item { href: string; label: string; perm?: string | string[] }
interface Group { label: string; icon: Ico; href?: string; perm?: string | string[]; items?: Item[] }

const GROUPS: Group[] = [
  { label: "Hoy", icon: Sun, href: "/" },
  { label: "Planificación", icon: Route, items: [{ href: "/map", label: "Mapa", perm: "tiendas.consultar" }, { href: "/routes", label: "Rutas", perm: "rutas.crear" }] },
  { label: "Tiendas", icon: Store, items: [{ href: "/stores", label: "Listado", perm: "tiendas.consultar" }, { href: "/inventory", label: "Inventario", perm: "inventario.consultar" }] },
  { label: "Visitas", icon: ClipboardList, items: [{ href: "/visits", label: "Historial", perm: "visitas.consultar" }, { href: "/incidents", label: "Incidencias", perm: "incidencias.consultar" }, { href: "/gallery", label: "Galería", perm: "fotos.consultar" }] },
  { label: "Equipo", icon: Users, items: [{ href: "/tasks", label: "Tareas", perm: "tareas.consultar" }, { href: "/team", label: "Mi equipo", perm: "usuarios.consultar" }, { href: "/direction", label: "Panel de dirección", perm: ["informes.exportar", "panel.exportar"] }] },
  { label: "Economía", icon: Wallet, items: [{ href: "/economy", label: "Resumen", perm: "pagos.consultar" }, { href: "/agreements", label: "Acuerdos", perm: "acuerdos.consultar" }] },
  { label: "Informes", icon: BarChart3, href: "/reports", perm: "informes.consultar" },
  { label: "Administración", icon: ShieldCheck, items: [{ href: "/admin/users", label: "Usuarios", perm: ["usuarios.crear", "usuarios.editar"] }, { href: "/admin/structure", label: "Organización", perm: "estructura.consultar" }, { href: "/admin/portfolios", label: "Carteras", perm: ["carteras.asignar", "carteras.administrar"] }, { href: "/admin/permissions", label: "Roles y permisos", perm: "usuarios.consultar" }, { href: "/admin/audit", label: "Auditoría", perm: "auditoria.consultar" }] },
  { label: "Ajustes", icon: Settings, items: [{ href: "/settings?tab=jornada", label: "Jornada", perm: "rutas.crear" }, { href: "/settings?tab=catalogo", label: "Catálogo", perm: "catalogos.administrar" }, { href: "/settings?tab=papelera", label: "Papelera", perm: "tiendas.editar" }, { href: "/settings?tab=app", label: "App y cuenta" }] },
];

function visibleGroups(perms: string[]): Group[] {
  const ok = (i: Item) => !i.perm || (Array.isArray(i.perm) ? i.perm.some((p) => can(perms, p)) : can(perms, i.perm));
  return GROUPS.map((g) => (g.items ? { ...g, items: g.items.filter(ok) } : g)).filter((g) => (g.href ? ok({ href: g.href, label: g.label, perm: g.perm }) : (g.items?.length ?? 0) > 0));
}

const MOBILE_LEFT = [{ href: "/", label: "Hoy", icon: Sun }, { href: "/map", label: "Mapa", icon: Map }];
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

export function Nav({ perms = ["todo.todo"], who }: { unread?: number; perms?: string[]; who?: { name: string; role: string } | null }) {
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

  return (
    <>
      {/* Ordenador: barra lateral en píldora oscura; cada grupo abre su menú al lado. */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-24 items-stretch justify-center py-4 pl-4 lg:flex">
        <div className="rail flex w-16 flex-col items-center rounded-[2rem] py-4">
          <Link href="/" aria-label="Mahou · Inicio" data-tip="" className="mb-2 flex h-11 w-11 items-center justify-center"><MahouEmblem size={28} tone="white" /></Link>
          {canVisit && <Link href="/visits/new" aria-label="Iniciar visita" className="rail-btn !bg-[#fff]/10 !text-[#fff]"><Plus size={20} strokeWidth={2.3} /></Link>}
          <span aria-hidden className="my-3 h-px w-6 bg-[#fff]/15" />
          <nav className="flex flex-1 flex-col items-center gap-2" aria-label="Principal">
            {groups.map((g) => {
              const Icon = g.icon;
              const act = groupActive(g);
              if (g.href) return <Link key={g.label} href={g.href} aria-label={g.label} aria-current={act ? "page" : undefined} data-on={act} className="rail-btn"><Icon size={19} strokeWidth={act ? 2.3 : 1.9} /></Link>;
              return (
                <button key={g.label} type="button" aria-label={g.label} aria-expanded={fly?.label === g.label} aria-haspopup="menu" data-on={act}
                  className="rail-btn" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setFly(fly?.label === g.label ? null : { label: g.label, top: r.top }); }}>
                  <Icon size={19} strokeWidth={act ? 2.3 : 1.9} />
                </button>
              );
            })}
          </nav>
          <button type="button" aria-label={who ? `${who.name} · ${who.role}` : "Cuenta"} aria-haspopup="menu" aria-expanded={fly?.label === "__me"}
            onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setFly(fly?.label === "__me" ? null : { label: "__me", top: r.top - 90 }); }}
            className="mt-2 flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-[rgb(255_200_212)] to-brand-600 text-sm font-semibold text-[#fff] ring-2 ring-[#fff]/20">
            {(who?.name ?? "M").trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase()}
          </button>
        </div>
      </aside>
      {fly && (
        <div ref={flyRef} role="menu" className="pop-l card fixed left-[6.5rem] z-50 hidden w-60 !p-2 lg:block" style={{ top: Math.max(16, Math.min(fly.top - 8, (typeof window !== "undefined" ? window.innerHeight : 800) - 320)) }}>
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
                  const on = isActive(i.href);
                  return (
                    <li key={i.href} style={{ "--i": k } as React.CSSProperties}>
                      <Link role="menuitem" href={i.href} aria-current={on ? "page" : undefined} className={clsx("nav-item flex h-11 items-center rounded-xl px-3 text-sm", on ? "bg-brand-600 font-semibold text-[#fff]" : "text-slate-700 hover-soft")}>{i.label}<Pending /></Link>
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
                {(g.items ?? []).map((i) => (
                  <Link key={i.href} href={i.href} aria-current={isActive(i.href) ? "page" : undefined} className={clsx("nav-item flex min-h-12 items-center rounded-xl px-3 text-base", isActive(i.href) ? "bg-brand-50 font-semibold text-brand-700" : "hover:bg-slate-100")}>{i.label}</Link>
                ))}
              </section>
            ))}
            {groups.filter((g) => g.href && g.href !== "/").map((g) => (
              <section key={g.label} className="py-1.5">
                <h3 className="t-eyebrow px-3 pb-1 pt-2">{g.label}</h3>
                <Link href={g.href!} aria-current={isActive(g.href!) ? "page" : undefined} className={clsx("nav-item flex min-h-12 items-center rounded-xl px-3 text-base", isActive(g.href!) ? "bg-brand-50 font-semibold text-brand-700" : "hover:bg-slate-100")}>{g.label}</Link>
              </section>
            ))}
          </div>
          <button onClick={logout} className="btn-ghost mt-3 w-full justify-start text-base text-slate-600"><LogOut size={18} /> Cerrar sesión</button>
        </Sheet>
      )}

      <nav aria-label="Principal" className="glass fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-[60] mx-auto flex h-16 max-w-md items-center rounded-3xl px-1.5 lg:hidden">
        {mobileLeft.map(({ href, label, icon: I }) => {
          const on = isActive(href);
          return (
            <Link key={href} href={href} aria-current={on ? "page" : undefined}
              className={clsx("nav-item flex h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-2xs", on ? "font-semibold text-brand-700" : "text-slate-600")}>
              <I size={22} strokeWidth={on ? 2.2 : 1.8} /> {label}
            </Link>
          );
        })}
        {canVisit && (
          <Link href="/visits/new" aria-label="Iniciar visita" aria-current={path === "/visits/new" ? "page" : undefined} className="nav-item mx-1 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-600 text-on-accent shadow-brand aria-[current=page]:bg-brand-700">
            <Plus size={26} strokeWidth={2.4} />
          </Link>
        )}
        {mobileRight.map(({ href, label, icon: I }) => {
          const on = isActive(href);
          return (
            <Link key={href} href={href} aria-current={on ? "page" : undefined}
              className={clsx("nav-item flex h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-2xs", on ? "font-semibold text-brand-700" : "text-slate-600")}>
              <I size={22} strokeWidth={on ? 2.2 : 1.8} /> {label}
            </Link>
          );
        })}
        <button onClick={() => setMore(true)} aria-expanded={more} aria-haspopup="dialog"
          className={clsx("nav-item flex h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-2xs", moreActive || more ? "font-semibold text-brand-700" : "text-slate-600")}>
          <Ellipsis size={22} /> Más
        </button>
      </nav>
    </>
  );
}
