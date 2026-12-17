import clsx from "clsx";
import { STATE_LABEL, type DueState } from "@/lib/domain/periodicity";
import { AlertTriangle } from "lucide-react";

// Estado de la tienda: fondo suave + texto oscuro del mismo tono (contraste ≥ 4,5:1) y punto de color.
export const STATE_STYLE: Record<DueState, string> = {
  sin_obligacion: "bg-slate-100 text-slate-600",
  cumplida: "bg-green-100 text-green-700",
  pendiente: "bg-amber-100 text-amber-800",
  proxima: "bg-orange-100 text-orange-800",
  atrasada: "bg-red-100 text-red-700",
};
const STATE_DOT: Record<DueState, string> = { sin_obligacion: "bg-st-none", cumplida: "bg-st-ok", pendiente: "bg-st-pend", proxima: "bg-st-soon", atrasada: "bg-st-late" };

export function StateBadge({ state }: { state: DueState }) {
  return <span className={clsx("badge", STATE_STYLE[state])}><span aria-hidden className={clsx("h-1.5 w-1.5 rounded-full", STATE_DOT[state])} />{STATE_LABEL[state]}</span>;
}

export function Kpi({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: string; tone?: "red" | "green" | "amber" }) {
  return (
    <div className="card">
      <div className="text-xs font-semibold text-slate-500">{label}</div>
      <div className={clsx("mt-1 text-2xl font-extrabold tracking-[-0.02em] tabular-nums", tone === "red" && "text-red-600", tone === "green" && "text-green-600", tone === "amber" && "text-amber-600")}>{value}</div>
      {hint && <div className="mt-1 text-xs text-slate-400">{hint}</div>}
    </div>
  );
}

export function PageHeader({ title, count, subtitle, children }: { title: string; count?: number; subtitle?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-x-4 gap-y-3 md:mb-6">
      <div className="min-w-0">
        <h1 className="t-page flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="min-w-0 break-words">{title}</span>
          {count != null && <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-sm font-bold tabular-nums text-brand-700">{count.toLocaleString("es-ES")}</span>}
        </h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

/** Anillo de progreso tipo Apple: arco animado y número al centro. */
export function Ring({ value, total, label, color = "rgb(var(--slate-900))", display }: { value: number; total: number; label: string; color?: string; display?: string }) {
  const r = 34;
  const len = 2 * Math.PI * r;
  const pct = total > 0 ? Math.min(1, value / total) : 0;
  return (
    <div className="flex flex-col items-center gap-1.5 text-center" role="img" aria-label={`${label}: ${display ?? value}`}>
      <div className="relative h-24 w-24">
        <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90">
          <circle cx="40" cy="40" r={r} fill="none" stroke="rgb(var(--slate-200))" strokeWidth="9" />
          <circle cx="40" cy="40" r={r} fill="none" stroke={color} strokeWidth="9" strokeLinecap="round"
            className="ring-arc" strokeDasharray={len} strokeDashoffset={len * (1 - pct)} style={{ ["--ring-len" as string]: len }} />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center text-xl font-bold">{display ?? value}</div>
      </div>
      <div className="text-xs text-slate-500">{label}</div>
    </div>
  );
}

/** Pantalla vacía amable: dibujo sencillo, mensaje y una acción clara. */
export function EmptyState({ title, text, children }: { title: string; text?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
      <svg viewBox="0 0 120 100" className="h-24 w-28 text-slate-300" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M18 44 28 20h64l10 24" /><path d="M22 44v42h76V44" /><path d="M14 44h92" />
        <path d="M48 86V62h24v24" /><path d="M48 32h0M72 32h0" strokeWidth="5" />
        <path d="M52 52q8 6 16 0" stroke="rgb(var(--slate-500))" />
      </svg>
      <div className="t-section">{title}</div>
      {text && <p className="max-w-xs text-sm text-slate-500">{text}</p>}
      {children}
    </div>
  );
}

/** Sección plegable con aspecto de tarjeta. */
export function Collapsible({ title, hint, open, children }: { title: string; hint?: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details open={open} className="card group !p-0">
      <summary className="flex min-h-14 cursor-pointer select-none items-center gap-3 rounded-xl px-4 md:px-5">
        <span className="font-semibold">{title}</span>
        {hint && <span className="truncate text-xs text-slate-500">{hint}</span>}
        <svg viewBox="0 0 24 24" className="ml-auto h-5 w-5 shrink-0 text-slate-400 transition-transform duration-300 group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="m6 9 6 6 6-6" /></svg>
      </summary>
      <div className="fold-body border-t border-slate-100 p-4 md:p-5">{children}</div>
    </details>
  );
}

/** Aviso de viabilidad del mes: nunca se oculta si no da tiempo a cumplir todas las periodicidades. */
export function FeasibilityCard({ f, compact = false }: { f: import("@/lib/domain/feasibility").FeasResult; compact?: boolean }) {
  if (f.feasible) {
    if (compact) return null;
    return (
      <div className="card flex items-center gap-3 text-sm">
        <span className="badge bg-green-100 text-green-700">Mes viable</span>
        <span className="text-slate-600">{f.visitsNeeded} visitas obligatorias pendientes · {f.hoursNeeded} h necesarias de {f.hoursAvailable} h disponibles ({f.workDaysLeft} días laborables).</span>
      </div>
    );
  }
  return (
    <section className="card space-y-2 border-st-late text-sm" role="alert">
      <h2 className="flex items-center gap-2 font-bold text-st-late"><AlertTriangle size={18} aria-hidden /> Planificación inviable este mes</h2>
      <p>Faltan <b>{f.visitsNeeded}</b> visitas obligatorias ({Object.entries(f.byFrequency).map(([k, v]) => `${v} ${k}`).join(", ")}). Necesitas unas <b>{f.hoursNeeded} h</b> y quedan <b>{f.hoursAvailable} h</b> en {f.workDaysLeft} días laborables.</p>
      {f.shortFixes
        ? <p className="text-slate-700"><b>Alternativa:</b> si las visitas que no son Audit duran 30 min, bastarían {f.hoursNeededShort} h y el mes sería viable.</p>
        : <p className="text-slate-700">Ni acortando a 30 min las visitas no Audit da tiempo ({f.hoursNeededShort} h).</p>}
      {f.atRisk.length > 0 && (
        <details>
          <summary className="cursor-pointer font-semibold">Tiendas en riesgo ({f.atRisk.length})</summary>
          <ul className="mt-1 list-disc pl-5 text-slate-600">{f.atRisk.slice(0, 30).map((s) => <li key={s.id}>{s.name}{s.pending > 1 ? ` (${s.pending} visitas)` : ""}</li>)}</ul>
        </details>
      )}
    </section>
  );
}
