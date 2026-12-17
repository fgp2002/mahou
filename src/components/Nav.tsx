"use client";
import Link, { useLinkStatus } from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import clsx from "clsx";
import { MahouLogo } from "./MahouLogo";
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
  const groupActive = (g: Group) => (g.href ? isActive(g.href) : (g.items ?? []).some((i) => isActive(i.href)));

  useEffect(() => setMore(false), [path]);

  async function logout() {
    // Antes de salir se intenta enviar lo pendiente; lo que no se pueda enviar se queda guardado en el móvil.
    if (!(await safeLogout())) return;
    router.replace("/login");
    router.refresh();
  }

  const moreActive = !["/", "/map", "/visits/new"].includes(path) && !path.startsWith("/stores");

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white lg:flex">
        <Link href="/" aria-label="Mahou · Inicio" className="flex h-[4.5rem] shrink-0 items-center bg-brand-600 px-6">
          <MahouLogo height={30} tone="white" />
        </Link>
        {canVisit && (
          <div className="px-3 pt-4">
            <Link href="/visits/new" className="btn-secondary w-full"><Plus size={18} strokeWidth={2.2} /> Iniciar visita</Link>
          </div>
        )}
        <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Principal">
          {groups.map((g) => {
            const Icon = g.icon;
            const act = groupActive(g);
            if (g.href) {
              return (
                <Link key={g.label} href={g.href} aria-current={act ? "page" : undefined}
                  className={clsx("nav-item relative mb-2 flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold", act ? "bg-brand-50 text-brand-700" : "text-slate-700 hover:bg-slate-100 hover:text-slate-900")}>
                  {act && <span aria-hidden className="absolute -left-3 top-2 h-7 w-1 rounded-r-full bg-brand-600" />}
                  <Icon size={19} strokeWidth={act ? 2.3 : 1.9} className="shrink-0" /> <span>{g.label}</span>
                  <Pending />
                </Link>
              );
            }
            return (
              <div key={g.label} className="mb-3">
                <div className="flex items-center gap-2 px-3 pb-1 pt-2 text-2xs font-bold uppercase tracking-[0.1em] text-slate-400">
                  <Icon size={14} strokeWidth={2.2} className={clsx("shrink-0", act && "text-brand-600")} /> {g.label}
                </div>
                <ul>
                  {(g.items ?? []).map((i) => {
                    const on = isActive(i.href);
                    return (
                      <li key={i.href}>
                        <Link href={i.href} aria-current={on ? "page" : undefined}
                          className={clsx("nav-item relative flex h-11 items-center rounded-xl px-3 text-sm", on ? "bg-brand-50 font-semibold text-brand-700" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900")}>
                          {on && <span aria-hidden className="absolute -left-3 top-2 h-7 w-1 rounded-r-full bg-brand-600" />}
                          {i.label}
                          <Pending />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>
        <div className="border-t border-slate-200 p-3">
          {who && (
            <div className="mb-1 px-3 py-1.5">
              <div className="truncate text-sm font-semibold text-slate-800">{who.name}</div>
              <div className="truncate text-xs text-slate-500">{who.role}</div>
            </div>
          )}
          <button onClick={logout} className="nav-item flex h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold text-slate-600 hover:bg-slate-100">
            <LogOut size={18} /> <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>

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
