import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { loadAllStores, loadCompletedDates, loadSettings, withObligations } from "@/lib/server/load";
import { addDays, formatLong, madridDate, monthStart } from "@/lib/domain/dates";
import { googleMapsRouteUrl } from "@/lib/domain/geo";
import { StateBadge, FeasibilityCard } from "@/components/ui";
import { loadFeasibility } from "@/lib/server/feasibility";
import { StartVisitButton } from "@/components/StartVisitButton";
import { GenerateRoute } from "@/components/GenerateRoute";
import { OfflineWarmup } from "@/components/OfflineWarmup";
import { complianceInRange, sumCompliance } from "@/lib/domain/report";
import { monthEnd } from "@/lib/economy";
import { INCIDENT_COLS, INCIDENT_TYPE_LABEL, PRIORITY_LABEL, PRIORITY_STYLE, daysOpen, sortIncidents, type Incident } from "@/lib/incidents";
import { AlertTriangle, ArrowUpRight, Check, Clock, Euro, FileSignature, Navigation, Plus, ShieldCheck, Store, Wrench } from "lucide-react";
import { getMe } from "@/lib/server/me";
import { can, TASK_STATUS } from "@/lib/enterprise/roles";
import { ManagerHome } from "@/components/enterprise/ManagerHome";
import { OPEN_TASK, TASK_COLS, type Task } from "@/lib/server/scope";

// Perfiles que supervisan: su inicio es el estado de su ámbito, no una ruta propia.
const MANAGERS = new Set(["direccion_nacional", "direccion_regional", "jefe_comercial", "jefe_gpv", "analista", "administrador", "supervisor_conveniencia"]);

const eur = (n: number) => n.toLocaleString("es-ES", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

interface Stop {
  id: string; store_id: string; position: number; planned_arrival: string | null; planned_minutes: number;
  stores: { name: string; town: string | null; address: string | null; postal_code: string | null; lat: number | null; lng: number | null; audit: boolean };
}

export default async function Today() {
  const sb = await supabaseServer();
  const today = madridDate();
  const me = await getMe();
  const hour0 = Number(new Intl.DateTimeFormat("es-ES", { hour: "numeric", hour12: false, timeZone: "Europe/Madrid" }).format(new Date())) % 24;
  if (me && !me.isOwner && me.role && MANAGERS.has(me.role)) {
    return <ManagerHome me={me} greeting={hour0 < 6 ? "Buenas noches" : hour0 < 14 ? "Buenos días" : hour0 < 21 ? "Buenas tardes" : "Buenas noches"} />;
  }
  const perms = me?.permissions ?? ["todo.todo"];
  const uid = me?.userId ?? "";
  const [settings, stores, dates] = await Promise.all([loadSettings(), loadAllStores(), loadCompletedDates()]);
  const rows = withObligations(stores, dates, settings, today);
  const feas = await loadFeasibility(rows, settings);

  const [{ data: route }, { data: tomorrow }, { data: open }, { data: monthVisits }] = await Promise.all([
    sb.from("routes").select("id,status").eq("route_date", today).eq("user_id", uid).maybeSingle(),
    sb.from("routes").select("id,status,route_date").eq("user_id", uid).gt("route_date", today).lte("route_date", addDays(today, 4)).eq("status", "proposed").order("route_date").limit(1).maybeSingle(),
    sb.from("visits").select("id,stores(name)").eq("status", "in_progress").eq("created_by", uid).limit(1).maybeSingle(),
    sb.from("visits").select("id", { count: "exact", head: false }).eq("status", "completed").gte("visit_date", monthStart(today)).lte("visit_date", today),
  ]);
  const soonEnd = addDays(today, 60);
  const [{ data: incData }, { data: pend }, { count: toReview }, { count: agSoon }, { data: myTasks }] = await Promise.all([
    sb.from("incidents").select(INCIDENT_COLS).is("deleted_at", null).in("status", ["abierta", "en_seguimiento"]).limit(500),
    sb.from("payment_records").select("amount").is("deleted_at", null).in("status", ["previsto", "aprobado", "comprobado"]).limit(2000),
    sb.from("store_equipment").select("id", { count: "exact", head: true }).is("deleted_at", null).in("status", ["deteriorado", "pendiente_revision", "pendiente_instalacion"]),
    sb.from("agreements").select("id", { count: "exact", head: true }).is("deleted_at", null).in("status", ["aprobado", "en_ejecucion"]).gte("end_date", today).lte("end_date", soonEnd),
    can(perms, "tareas.consultar") && me && !me.isOwner
      ? sb.from("tasks").select(TASK_COLS).is("deleted_at", null).eq("assignee_id", uid).in("status", OPEN_TASK).order("due_date", { ascending: true, nullsFirst: false }).limit(20)
      : Promise.resolve({ data: [] as Task[] }),
  ]);
  const tasksMine = (myTasks ?? []) as Task[];
  const openInc = sortIncidents((incData ?? []) as Incident[]);
  const pendAmount = (pend ?? []).reduce((a, p) => a + Number(p.amount), 0);

  let stops: Stop[] = [];
  const visitByStop = new Map<string, { id: string; status: string }>();
  if (route && route.status !== "rejected") {
    const [{ data: st }, { data: vs }] = await Promise.all([
      sb.from("route_stops").select("id,store_id,position,planned_arrival,planned_minutes,stores(name,town,address,postal_code,lat,lng,audit)").eq("route_id", route.id).order("position"),
      sb.from("visits").select("id,route_stop_id,status").eq("visit_date", today).not("route_stop_id", "is", null),
    ]);
    stops = (st ?? []) as unknown as Stop[];
    for (const v of vs ?? []) visitByStop.set(v.route_stop_id, { id: v.id, status: v.status });
  }

  const hour = Number(new Intl.DateTimeFormat("es-ES", { hour: "numeric", hour12: false, timeZone: "Europe/Madrid" }).format(new Date())) % 24;
  const greeting = hour < 6 ? "Buenas noches" : hour < 14 ? "Buenos días" : hour < 21 ? "Buenas tardes" : "Buenas noches";
  const doneStops = stops.filter((s) => visitByStop.get(s.id)?.status === "completed").length;
  const pendientes = rows.filter((r) => r.ob.pending > 0);
  const atrasadas = rows.filter((r) => r.ob.state === "atrasada").length;
  const proximas = rows.filter((r) => r.ob.state === "proxima").length;
  const conObl = rows.filter((r) => r.ob.state !== "sin_obligacion").length;
  const cumplidas = rows.filter((r) => r.ob.state === "cumplida").length;
  const noGeo = rows.filter((r) => r.lat == null).length;
  const next = stops.find((s) => visitByStop.get(s.id)?.status !== "completed");
  const url = googleMapsRouteUrl(stops.map((s) => ({ lat: s.stores.lat, lng: s.stores.lng, address: s.stores.address, town: s.stores.town, postal_code: s.stores.postal_code })));
  const top = [...pendientes].sort((a, b) => b.score - a.score).slice(0, 5);
  // Visitas obligatorias del mes en curso: cuántas faltan (ventanas abiertas sin visita).
  const m0 = monthStart(today);
  const month = sumCompliance(rows.map((r) => complianceInRange(r.frequency, r.audit, dates.get(r.id) ?? [], m0, monthEnd(m0), today, settings.tracking_start)));
  const audits = rows.filter((r) => r.audit && r.ob.pending > 0).length;
  const storeName = new Map(rows.map((r) => [r.id, r.name]));
  const allTiles: { href: string; label: string; value: string | number; hint?: string; tone: string; icon: React.ReactNode; perm?: string }[] = [
    { href: "/stores?state=atrasada", label: "Atrasadas", value: atrasadas, hint: "fuera de plazo", tone: atrasadas ? "text-st-late" : "", icon: <AlertTriangle size={16} /> },
    { href: "/stores?state=proxima", label: "Vencen pronto", value: proximas, hint: "en los próximos días", tone: proximas ? "text-st-soon" : "", icon: <Clock size={16} /> },
    { href: "/stores?audit=1&state=atrasada&state=proxima&state=pendiente", label: "Audit pendientes", value: audits, tone: "", icon: <ShieldCheck size={16} /> },
    { href: `/economy?period=${today.slice(0, 4)}&status=previsto&status=aprobado&status=comprobado`, label: "Pagos pendientes", value: (pend ?? []).length, hint: (pend ?? []).length ? eur(pendAmount) : undefined, tone: "", icon: <Euro size={16} />, perm: "pagos.consultar" },
    { href: "/inventory?status=deteriorado&status=pendiente_revision&status=pendiente_instalacion", label: "Elementos por revisar", value: toReview ?? 0, hint: "deteriorados o pendientes", tone: toReview ? "text-st-soon" : "", icon: <Wrench size={16} />, perm: "inventario.consultar" },
    { href: "/agreements?venc=60", label: "Acuerdos que vencen", value: agSoon ?? 0, hint: "en 60 días", tone: agSoon ? "text-st-soon" : "", icon: <FileSignature size={16} />, perm: "acuerdos.consultar" },
  ];
  // Sin datos económicos para quien no tiene permiso (la base de datos tampoco se los da).
  const tiles = allTiles.filter((t) => !t.perm || can(perms, t.perm));

  // Semana en curso (lunes a domingo) y qué días tienen ruta.
  const dow = (new Date(today + "T12:00:00Z").getUTCDay() + 6) % 7;
  const week = Array.from({ length: 7 }, (_, k) => addDays(today, k - dow));
  const { data: weekRoutes } = await sb.from("routes").select("route_date,status").eq("user_id", uid).gte("route_date", week[0]).lte("route_date", week[6]);
  const routeDays = new Map((weekRoutes ?? []).map((r) => [r.route_date as string, r.status as string]));

  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
  const monthPct = pct(month.done, month.required);
  const [y, mo] = today.split("-").map(Number);
  const dim = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const pace = Math.round((month.required * Number(today.slice(8, 10))) / dim);
  const pendienteN = rows.filter((r) => r.ob.state === "pendiente").length;
  const auditTotal = rows.filter((r) => r.audit).length;
  const late = rows.filter((r) => r.ob.state === "atrasada");
  const lateAudit = late.filter((r) => r.audit).length;
  const lateMonthly = late.filter((r) => !r.audit && r.frequency === "mensual").length;
  const lateOther = late.length - lateAudit - lateMonthly;
  const bars = [
    { k: "Cumplidas", v: cumplidas, href: "/stores?state=cumplida" },
    { k: "Pendientes", v: pendienteN, href: "/stores?state=pendiente" },
    { k: "Vencen pronto", v: proximas, href: "/stores?state=proxima" },
    { k: "Atrasadas", v: atrasadas, href: "/stores?state=atrasada" },
  ];
  const barMax = Math.max(1, ...bars.map((x) => x.v));
  const hot = atrasadas > 0 ? 3 : bars.reduce((m, x, i) => (x.v > bars[m].v ? i : m), 0);
  const miniTiles = tiles.filter((t) => t.label !== "Atrasadas" && t.label !== "Audit pendientes").slice(0, 3);
  const name = me && !me.isOwner && me.name ? me.name.split(" ")[0] : "";
  const featured = next ? { id: next.store_id, name: next.stores.name, audit: next.stores.audit, where: [next.stores.address, next.stores.town].filter(Boolean).join(", "), time: next.planned_arrival?.slice(0, 5), min: next.planned_minutes, stop: next } : top[0] ? { id: top[0].id, name: top[0].name, audit: top[0].audit, where: [top[0].address, top[0].town].filter(Boolean).join(", "), time: undefined, min: undefined, stop: undefined } : null;
  const DAY = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

  return (
    <div className="space-y-4 lg:space-y-5">
      {/* Banner granate: saludo, cifras del día y avance del mes */}
      <section className="wine relative overflow-hidden p-5 md:p-7">
        <span aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#fff]/10 blur-3xl" />
        <div className="relative flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0 space-y-4">
            {/* Móvil: el avance del mes va en la misma fila que la etiqueta, pequeño y sin tapar el título. */}
            <div className="flex items-center justify-between gap-3">
              <span className="tag"><span aria-hidden className="h-1.5 w-1.5 rounded-full bg-[rgb(255_200_210)]" />{stops.length ? `${doneStops} de ${stops.length} paradas hechas` : "Sin ruta para hoy"}</span>
              <Ring value={monthPct} size={60} stroke={4} className="shrink-0 md:hidden" light label={`${monthPct}% del mes`}>
                <span className="text-sm font-semibold t-num">{monthPct}%</span>
              </Ring>
            </div>
            <div>
              <h1 className="t-hero">{greeting}{name ? `, ${name}` : ""} — <em className="font-medium">{stops.length ? (doneStops === stops.length ? "ruta completada" : "la ruta está en marcha") : "organiza el día"}</em></h1>
              <p className="mt-1 text-sm text-[#fff]/75">{month.pending} visitas faltan este mes y {openInc.length} incidencia{openInc.length === 1 ? "" : "s"} abierta{openInc.length === 1 ? "" : "s"}.</p>
            </div>
            <dl className="flex gap-6 t-num">
              <div><dt className="sr-only">Paradas hoy</dt><dd className="text-2xl font-medium leading-none">{stops.length}</dd><span className="text-2xs text-[#fff]/70">paradas hoy</span></div>
              <div><dt className="sr-only">Atrasadas</dt><dd className="text-2xl font-medium leading-none">{atrasadas}</dd><span className="text-2xs text-[#fff]/70">atrasadas</span></div>
              <div><dt className="sr-only">Audit pendientes</dt><dd className="text-2xl font-medium leading-none">{audits}</dd><span className="text-2xs text-[#fff]/70">Audit pendientes</span></div>
            </dl>
            <div className="flex flex-wrap gap-2">
              {route && route.status !== "rejected" ? <Link href={`/routes/${today}`} className="pill-light">{route.status === "proposed" ? "Revisar la ruta" : "Abrir la ruta"} <ArrowUpRight size={15} /></Link>
                : <a href="#hoy" className="pill-light">Generar ruta <ArrowUpRight size={15} /></a>}
              {can(perms, "visitas.crear") && <Link href="/visits/new" className="pill-ghost"><Plus size={15} /> Nueva visita</Link>}
            </div>
          </div>
          <Ring value={monthPct} size={136} stroke={7} className="shrink-0 max-md:!hidden md:self-center" light label={`${monthPct}% del mes`}>
            <span className="text-3xl font-medium t-num">{monthPct}%</span><span className="text-2xs text-[#fff]/70">del mes</span>
          </Ring>
        </div>
      </section>

      {open && (
        <section className="ink flex items-center justify-between gap-3 p-4">
          <span className="min-w-0">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-[#fff]/75"><span aria-hidden className="h-2 w-2 animate-pulse rounded-full bg-brand-500" />Visita en curso</span>
            <b className="block truncate text-base font-medium">{(open.stores as unknown as { name: string } | null)?.name}</b>
          </span>
          <Link href={`/visits/${open.id}`} className="pill-light">Continuar</Link>
        </section>
      )}

      <div className="grid-12 !gap-4 lg:!gap-5">
        {/* Objetivo del mes */}
        <section className="card lift col-span-12 space-y-5 lg:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs text-slate-500">Objetivo del mes · visitas obligatorias</p>
              <h2 className="t-hero mt-1">Cierra el mes <span className="accent">fuerte</span></h2>
            </div>
            <Link href="/stores?state=pendiente&state=proxima&state=atrasada" className="pill-dark"><Store size={15} /> Tiendas pendientes</Link>
          </div>
          <div className="flex items-end gap-3">
            <span className="t-big">{month.done}</span>
            <span className="tag mb-2 !bg-green-100 !text-green-700">{monthPct}% de {month.required}</span>
          </div>
          <div className="relative pt-7">
            {month.required > 0 && <span className="absolute top-0 -translate-x-1/2 whitespace-nowrap rounded-full bg-[rgb(var(--ink-ui))] px-2 py-0.5 text-2xs font-semibold text-[#fff]" style={{ left: `${Math.min(100, pct(pace, month.required))}%` }}>Ritmo hoy · {pace}</span>}
            <div className="track-hatch relative h-3 rounded-full" role="progressbar" aria-label="Visitas del mes hechas" aria-valuemin={0} aria-valuemax={month.required} aria-valuenow={month.done}>
              <span className="grow-x absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-brand-600 to-[rgb(var(--wine-2))]" style={{ width: `${Math.min(100, monthPct)}%` }} />
              {month.required > 0 && <span aria-hidden className="absolute -top-2 h-7 w-0.5 rounded bg-[rgb(var(--ink-ui))]" style={{ left: `${Math.min(100, pct(pace, month.required))}%` }} />}
            </div>
            {month.missed > 0 && <p className="mt-2 text-xs text-slate-500">{month.missed} sin hacer en plazos ya cerrados</p>}
          </div>
          <div className="grid gap-2.5 sm:grid-cols-3">
            {miniTiles.map((t) => (
              <Link key={t.label} href={t.href} className="card-in tap flex items-center gap-3 p-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full soft text-slate-600">{t.icon}</span>
                <span className="min-w-0"><span className="block truncate text-2xs text-slate-500">{t.label}</span><b className={`block text-lg font-medium leading-tight t-num ${t.tone}`}>{t.value}</b>{t.hint && <span className="block truncate text-2xs text-slate-500">{t.hint}</span>}</span>
              </Link>
            ))}
          </div>
        </section>

        {/* Hoy: semana, ruta y anillos */}
        <section id="hoy" className="card lift col-span-12 space-y-4 max-lg:order-first lg:col-span-4 lg:row-span-2">
          <div className="flex items-start justify-between gap-2">
            <div><h2 className="t-card">Hoy</h2><p className="text-xs text-slate-500 first-letter:uppercase">{formatLong(today)}</p></div>
            {can(perms, "visitas.crear") && <Link href="/visits/new" aria-label="Nueva visita" className="tap flex h-10 w-10 items-center justify-center rounded-full soft"><Plus size={18} /></Link>}
          </div>
          <ol className="grid grid-cols-7 gap-1">
            {week.map((d, k) => {
              const isToday = d === today;
              const st = routeDays.get(d);
              return (
                <li key={d}>
                  <Link href={st ? `/routes/${d}` : "/routes"} aria-label={`${DAY[k]} ${Number(d.slice(8))}${st ? ", con ruta" : ""}`} data-tip=""
                    className={`tap flex h-16 flex-col items-center justify-center gap-0.5 rounded-2xl text-center ${isToday ? "bg-[rgb(var(--ink-ui))] text-[#fff]" : "soft"}`}>
                    <span className={`text-2xs ${isToday ? "text-[#fff]/70" : "text-slate-500"}`}>{DAY[k]}</span>
                    <span className="text-sm font-semibold t-num">{Number(d.slice(8))}</span>
                    <span aria-hidden className={`h-1 w-1 rounded-full ${st ? (isToday ? "bg-[#fff]" : "bg-brand-600") : "bg-transparent"}`} />
                  </Link>
                </li>
              );
            })}
          </ol>
          {route && <OfflineWarmup urls={[`/routes/${today}`, ...stops.map((s) => `/stores/${s.store_id}`)]} />}
          {!route || route.status === "rejected" ? (
            <div className="space-y-2"><p className="text-sm text-slate-500">No hay ruta para hoy.</p><GenerateRoute embedded defaultDate={today} routeStart={settings.route_start} /></div>
          ) : stops.length === 0 ? <p className="text-sm text-slate-500">La ruta no tiene paradas.</p> : (
            <>
              {route.status === "proposed" && <p className="rounded-xl bg-amber-50 p-2 text-sm text-amber-800">Ruta propuesta: acéptala para convertirla en visitas planificadas.</p>}
              <ol className="stagger space-y-1">
                {stops.map((s, k) => {
                  const v = visitByStop.get(s.id);
                  const isNext = next?.id === s.id;
                  return (
                    <li key={s.id} style={{ "--i": k } as React.CSSProperties} className={`flex items-center gap-3 rounded-2xl px-2 py-2 ${isNext ? "soft" : ""}`}>
                      <span aria-hidden className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-2xs font-semibold t-num ${v?.status === "completed" ? "bg-green-100 text-green-700" : isNext ? "bg-brand-600 text-[#fff]" : "soft text-slate-600"}`}>{v?.status === "completed" ? <Check size={14} /> : s.position}</span>
                      <Link href={`/stores/${s.store_id}`} className="min-w-0 flex-1">
                        <span className={`block truncate text-sm ${isNext ? "font-semibold" : "font-medium"}`}>{s.stores.name}</span>
                        <span className="block truncate text-2xs text-slate-500">{s.planned_arrival?.slice(0, 5)} · {s.planned_minutes} min · {s.stores.town}</span>
                      </Link>
                      {v?.status === "completed" ? null
                        : v?.status === "in_progress" ? <Link className="pill-dark !min-h-9 !px-3 !text-xs" href={`/visits/${v.id}`}>En curso</Link>
                        : route.status === "accepted" || isNext ? <span className="w-24 shrink-0"><StartVisitButton storeId={s.store_id} plannedVisitId={v?.id} routeStopId={s.id} minutes={s.planned_minutes} /></span> : null}
                    </li>
                  );
                })}
              </ol>
              {url && <a className="pill-dark w-full justify-center" href={url} target="_blank" rel="noreferrer"><Navigation size={15} /> Navegar en Google Maps</a>}
            </>
          )}
          <div className="border-t border-[rgb(var(--gl-edge)/var(--gl-edge-a))] pt-3">
            <div className="mb-2 flex items-center justify-between text-xs"><b className="font-semibold">De un vistazo</b><Link href="/reports" className="text-slate-500 hover:text-slate-900">Informes ›</Link></div>
            <div className="grid grid-cols-4 gap-1 text-center">
              {[
                { l: "Ruta", a: doneStops, b: stops.length },
                { l: "Mes", a: month.done, b: month.required },
                { l: "Audit al día", a: auditTotal - audits, b: auditTotal },
                { l: "Al día", a: cumplidas, b: conObl },
              ].map((x) => (
                <div key={x.l} className="flex flex-col items-center gap-1">
                  <Ring value={pct(x.a, x.b)} size={48} stroke={4}><span className="text-2xs font-semibold t-num">{x.b ? `${pct(x.a, x.b)}%` : "—"}</span></Ring>
                  <span className="text-2xs text-slate-500">{x.l}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Tiendas por estado: barras en píldora */}
        <section className="card lift col-span-12 flex flex-col gap-3 sm:col-span-7 lg:col-span-5">
          <div className="flex items-start justify-between gap-2">
            <div><h2 className="t-card">Tiendas por estado</h2><p className="t-big !text-4xl">{conObl}</p><p className="text-2xs text-slate-500">con visita obligatoria</p></div>
            <Link href="/stores" aria-label="Abrir tiendas" className="tap flex h-10 w-10 items-center justify-center rounded-full soft"><ArrowUpRight size={17} /></Link>
          </div>
          <div className="mt-auto grid h-44 grid-cols-4 items-end gap-3">
            {bars.map((x, i) => (
              <Link key={x.k} href={x.href} className="group flex h-full flex-col items-center justify-end gap-1.5" aria-label={`${x.k}: ${x.v}`} data-tip="">
                {i === hot && <span className="rounded-lg bg-[rgb(var(--ink-ui))] px-2 py-0.5 text-2xs font-semibold text-[#fff] t-num">{x.v}</span>}
                <span className={`grow-y block w-full max-w-14 rounded-full ${i === hot ? "bg-gradient-to-b from-brand-500 to-[rgb(var(--wine-2))] shadow-brand" : "hatch"}`} style={{ height: `${Math.max(14, (x.v / barMax) * 100)}%`, animationDelay: `${i * 70}ms` }} />
                <span className="text-center text-2xs leading-tight text-slate-500 group-hover:text-slate-900">{x.k}{i !== hot && <b className="block font-semibold text-slate-700 t-num">{x.v}</b>}</span>
              </Link>
            ))}
          </div>
        </section>

        {/* Atrasadas: tarjeta granate */}
        <Link href="/stores?state=atrasada" className="wine lift col-span-12 flex flex-col gap-4 p-5 sm:col-span-5 lg:col-span-3">
          <div className="flex items-start justify-between"><h2 className="t-card">Atrasadas</h2><span aria-hidden className="flex h-9 w-9 items-center justify-center rounded-full bg-[#fff]/15"><ArrowUpRight size={16} /></span></div>
          <p className="flex items-end gap-2"><span className="t-big">{atrasadas}</span><span className="mb-1 text-2xs leading-tight text-[#fff]/70">de {conObl}<br />con obligación</span></p>
          <ul className="mt-auto space-y-2.5 text-2xs">
            {[{ k: "Audit", v: lateAudit }, { k: "Mensuales", v: lateMonthly }, { k: "Otras", v: lateOther }].map((x, i) => (
              <li key={x.k} className="grid grid-cols-[4.5rem_1fr_1.5rem] items-center gap-2">
                <span className="text-[#fff]/75">{x.k}</span>
                <span className="h-1.5 overflow-hidden rounded-full bg-[#fff]/15"><span className="grow-x block h-full rounded-full bg-[#fff]" style={{ width: `${atrasadas ? (x.v / atrasadas) * 100 : 0}%`, animationDelay: `${i * 80}ms` }} /></span>
                <span className="text-right font-semibold t-num">{x.v}</span>
              </li>
            ))}
          </ul>
        </Link>

        <div className="col-span-12"><FeasibilityCard f={feas} compact /></div>

        {/* Prioritarias */}
        <section className="card lift col-span-12 md:col-span-6 lg:col-span-4">
          <div className="mb-1 flex items-center justify-between gap-2"><h2 className="t-card">Prioritarias ahora</h2><Link href="/stores?state=atrasada&state=proxima" aria-label="Ver prioritarias" className="tap flex h-9 w-9 items-center justify-center rounded-full soft"><ArrowUpRight size={16} /></Link></div>
          {top.length === 0 ? <p className="text-sm text-slate-500">Nada pendiente. El seguimiento arranca el {settings.tracking_start}.</p> : (
            <ul className="stagger">
              {top.map((s, k) => (
                <li key={s.id} style={{ "--i": k } as React.CSSProperties}>
                  <Link href={`/stores/${s.id}`} className="row-link -mx-2 flex min-h-12 items-center justify-between gap-2 rounded-2xl px-2 py-2 text-sm hover-soft">
                    <span className="flex min-w-0 items-center gap-2"><span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full soft text-2xs font-semibold">{s.name.slice(0, 2).toUpperCase()}</span><span className="min-w-0"><span className="block truncate font-medium">{s.name}</span>{s.audit && <span className="text-2xs text-slate-500">Audit</span>}</span></span>
                    <StateBadge state={s.ob.state} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Incidencias */}
        <section className="card lift col-span-12 md:col-span-6 lg:col-span-4">
          <div className="mb-1 flex items-center justify-between gap-2"><h2 className="t-card">Incidencias abiertas</h2><Link href="/incidents" aria-label="Ver incidencias" className="tap flex h-9 w-9 items-center justify-center rounded-full soft"><ArrowUpRight size={16} /></Link></div>
          {openInc.length === 0 ? <p className="text-sm text-slate-500">No hay incidencias abiertas.</p> : (
            <ul className="stagger">
              {openInc.slice(0, 5).map((i, k) => (
                <li key={i.id} style={{ "--i": k } as React.CSSProperties}>
                  <Link href={`/stores/${i.store_id}?tab=incidencias&inc=${i.id}`} className="row-link -mx-2 flex min-h-12 items-center justify-between gap-2 rounded-2xl px-2 py-2 text-sm hover-soft">
                    <span className="min-w-0"><span className="block truncate font-medium">{storeName.get(i.store_id) ?? "Tienda"} · {INCIDENT_TYPE_LABEL[i.type]}</span><span className="block truncate text-2xs text-slate-500">{i.description || "Sin descripción"} · hace {daysOpen(i, today)} días</span></span>
                    <span className={`badge shrink-0 ${PRIORITY_STYLE[i.priority]}`}>{PRIORITY_LABEL[i.priority]}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Tienda destacada: tarjeta oscura */}
        <section className="ink lift relative col-span-12 flex min-h-56 flex-col justify-between gap-4 overflow-hidden p-5 lg:col-span-4">
          <span aria-hidden className="pointer-events-none absolute -bottom-20 -right-16 h-56 w-56 rounded-full bg-brand-600/35 blur-3xl" />
          {featured ? (
            <>
              <div className="relative space-y-2">
                <p className="flex items-center gap-1.5 text-2xs text-[#fff]/70"><ArrowUpRight size={12} /> {featured.stop ? "Siguiente parada" : "Más urgente"}</p>
                <h2 className="text-2xl font-medium tracking-[-0.02em]">{featured.name}</h2>
                <div className="flex flex-wrap gap-1.5">
                  {featured.audit && <span className="tag !bg-brand-600">Audit</span>}
                  {featured.time && <span className="tag"><Clock size={11} /> {featured.time}</span>}
                  {featured.min && <span className="tag">{featured.min} min</span>}
                </div>
                {featured.where && <p className="truncate text-xs text-[#fff]/65">{featured.where}</p>}
              </div>
              <div className="relative flex gap-2">
                {featured.stop ? <span className="min-w-32"><StartVisitButton storeId={featured.id} plannedVisitId={visitByStop.get(featured.stop.id)?.id} routeStopId={featured.stop.id} minutes={featured.stop.planned_minutes} label="Iniciar visita" /></span>
                  : <Link href={`/stores/${featured.id}`} className="pill-light">Abrir ficha <ArrowUpRight size={15} /></Link>}
              </div>
            </>
          ) : <p className="relative text-sm text-[#fff]/75">Todo al día. No hay tiendas urgentes.</p>}
        </section>
      </div>

      {tomorrow && (
        <Link href={`/routes/${tomorrow.route_date}`} className="card lift flex items-center justify-between gap-3 text-sm">
          <span>Ruta propuesta para <b>{formatLong(tomorrow.route_date)}</b></span><span className="pill-dark shrink-0">Revisar y aceptar</span>
        </Link>
      )}

      {tasksMine.length > 0 && (
        <section className="card lift space-y-2">
          <div className="flex items-center justify-between gap-2"><h2 className="t-card">Mis tareas</h2><Link href="/tasks?tab=mias" className="link-action">Ver todas</Link></div>
          <ul className="stagger">
            {tasksMine.slice(0, 5).map((t, k) => (
              <li key={t.id} style={{ "--i": k } as React.CSSProperties}>
                <Link href="/tasks?tab=mias" className="row-link -mx-2 flex min-h-12 items-center justify-between gap-2 rounded-2xl px-2 py-2 text-sm hover-soft">
                  <span className="min-w-0"><b className="block truncate font-medium">{t.title}</b><span className="block truncate text-xs text-slate-500">{storeName.get(t.store_id) ?? "Tienda"}{t.due_date ? ` · hasta el ${t.due_date.slice(8, 10)}/${t.due_date.slice(5, 7)}` : ""}</span></span>
                  <span className={`badge ${t.due_date && t.due_date < today ? "bg-red-100 text-red-700" : TASK_STATUS[t.status]?.tone}`}>{t.due_date && t.due_date < today ? "Fuera de plazo" : TASK_STATUS[t.status]?.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {noGeo > 0 && <div className="card flex flex-wrap items-center justify-between gap-3 text-sm"><span>{noGeo} tiendas sin ubicación en el mapa.</span><Link className="pill-dark" href="/settings?tab=catalogo&sub=datos">Ubicarlas</Link></div>}
    </div>
  );
}

/** Anillo de progreso (se dibuja al entrar). */
function Ring({ value, size, stroke, light = false, className = "", label, children }: { value: number; size: number; stroke: number; light?: boolean; className?: string; label?: string; children?: React.ReactNode }) {
  const r = (size - stroke) / 2;
  const len = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, value));
  // Sin transformaciones CSS (escalar o girar): en iPhone creaban un recuadro oscuro detrás del círculo.
  // El giro para empezar arriba va dentro del propio dibujo.
  return (
    <span className={`relative inline-flex items-center justify-center ${className}`} style={{ width: size, height: size }} role="img" aria-label={label ?? `${v}%`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden className="overflow-visible">
        <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className={light ? "stroke-[#fff]/20" : "stroke-[rgb(var(--hatch)/var(--hatch-a))]"} />
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round" className={`ring-arc ${light ? "stroke-[#fff]" : "stroke-brand-600"}`}
            strokeDasharray={len} strokeDashoffset={len * (1 - v / 100)} style={{ "--ring-len": len } as React.CSSProperties} />
        </g>
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center leading-tight">{children}</span>
    </span>
  );
}
