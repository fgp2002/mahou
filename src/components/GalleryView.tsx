"use client";
import { FilterPanel } from "./FilterPanel";
import { PhotoViewer } from "./PhotoViewer";
import { ScrollLock } from "@/lib/useScrollLock";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Images, X } from "lucide-react";
import { MultiFilter } from "./MultiFilter";
import { supabaseBrowser } from "@/lib/supabase/client";

export interface GalleryPhoto { id: string; url: string | null; path: string; date: string; visitId: string; storeId: string; store: string; town: string; banner: string; tagIds: string[] }
interface Tag { id: string; kind: "product" | "promo"; name: string }

const uniq = (a: string[]) => [...new Set(a.filter(Boolean))].sort((x, y) => x.localeCompare(y, "es"));

export function GalleryView({ photos, tags }: { photos: GalleryPhoto[]; tags: Tag[] }) {
  const empty = { store: [] as string[], banner: [] as string[], product: [] as string[], promo: [] as string[], from: "", to: "" };
  const [f, setF] = useState(empty);
  const [open, setOpenRaw] = useState<GalleryPhoto | null>(null);
  const [full, setFull] = useState<string | null>(null);
  // La cuadrícula usa miniaturas; la foto completa solo se pide al abrirla.
  async function setOpen(p: GalleryPhoto | null) {
    setOpenRaw(p);
    setFull(null);
    if (!p) return;
    const { data } = await supabaseBrowser().storage.from("visit-photos").createSignedUrl(p.path, 3600);
    setFull(data?.signedUrl ?? null);
  }
  const tagById = new Map(tags.map((t) => [t.id, t]));
  const stores = useMemo(() => [...new Map(photos.filter((p) => p.storeId).map((p) => [p.storeId, `${p.store}${p.town ? " · " + p.town : ""}`])).entries()].sort((a, b) => a[1].localeCompare(b[1], "es")), [photos]);
  const banners = useMemo(() => uniq(photos.map((p) => p.banner)), [photos]);
  const shown = photos.filter((p) =>
    (!f.store.length || f.store.includes(p.storeId)) && (!f.banner.length || f.banner.includes(p.banner)) &&
    (!f.product.length || f.product.some((t) => p.tagIds.includes(t))) && (!f.promo.length || f.promo.some((t) => p.tagIds.includes(t))) &&
    (!f.from || p.date >= f.from) && (!f.to || p.date <= f.to));
  const dirty = Object.values(f).some((v) => (Array.isArray(v) ? v.length > 0 : !!v));

  if (photos.length === 0) {
    return (
      <div className="card flex flex-col items-center gap-3 py-12 text-center">
        <Images size={40} className="text-slate-400" />
        <div className="font-medium">Aún no hay fotos</div>
        <p className="max-w-sm text-sm text-slate-500">Haz fotos durante una visita y etiquétalas con marca/modelo y promoción. Aquí podrás buscarlas todas juntas.</p>
        <Link href="/visits/new" className="btn">Iniciar visita</Link>
      </div>
    );
  }

  return (
    <>
      <FilterPanel active={[f.store, f.banner, f.product, f.promo].filter((x) => x.length).length + (f.from ? 1 : 0) + (f.to ? 1 : 0)} clearDisabled={!dirty} onClear={() => setF(empty)}>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <MultiFilter label="Tienda" values={f.store} onChange={(v) => setF({ ...f, store: v })} options={stores} all="Todas" />
          <MultiFilter label="Enseña" values={f.banner} onChange={(v) => setF({ ...f, banner: v })} options={banners.map((b) => [b, b])} all="Todas" />
          <MultiFilter label="Marca y modelo" values={f.product} onChange={(v) => setF({ ...f, product: v })} options={tags.filter((t) => t.kind === "product").map((t) => [t.id, t.name])} all="Todos" />
          <MultiFilter label="Promoción" values={f.promo} onChange={(v) => setF({ ...f, promo: v })} options={tags.filter((t) => t.kind === "promo").map((t) => [t.id, t.name])} all="Todas" />
          <div className="min-w-0"><label className="label" htmlFor="g-from">Desde</label><input id="g-from" type="date" className="input" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></div>
          <div className="min-w-0"><label className="label" htmlFor="g-to">Hasta</label><input id="g-to" type="date" className="input" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></div>
        </div>
      </FilterPanel>
      <p className="t-num px-1 text-sm text-slate-500">{shown.length} de {photos.length} fotos</p>

      {shown.length === 0 ? (
        <div className="card py-10 text-center text-sm text-slate-500">Ninguna foto coincide con estos filtros.</div>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {shown.map((p) => (
            <button key={p.id} onClick={() => setOpen(p)} className="tap group relative aspect-square overflow-hidden rounded-lg bg-slate-100 text-left">
              {p.url && /* eslint-disable-next-line @next/next/no-img-element */ <img src={p.url} alt={`${p.store}, ${p.date}`} loading="lazy" decoding="async" className="h-full w-full object-cover" />}
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-2 text-2xs leading-tight text-on-photo">
                <b className="block truncate">{p.store}</b>
                <span className="block truncate opacity-90">{p.tagIds.map((id) => tagById.get(id)?.name).filter(Boolean).join(" · ") || p.date}</span>
              </span>
            </button>
          ))}
        </div>
      )}

      {open && (
        <PhotoViewer src={full ?? open.url} alt={`${open.store}, ${open.date}`} title={<>{open.store}{open.town && ` · ${open.town}`} · {open.date}</>} onClose={() => setOpen(null)}
          actions={open.visitId ? <Link href={`/visits/${open.visitId}`} className="btn-glass glass !rounded-full">Ver visita</Link> : <Link href={`/stores/${open.storeId}`} className="btn-glass glass !rounded-full">Ver tienda</Link>}
          footer={open.tagIds.length ? <div className="flex flex-wrap justify-center gap-1.5">{open.tagIds.map((id) => tagById.get(id)).filter(Boolean).map((t) => <span key={t!.id} className="badge bg-on-photo/20 text-on-photo">{t!.name}</span>)}</div> : null} />
      )}
    </>
  );
}
