"use client";
import { Sheet } from "./Sheet";
import { ScrollLock } from "@/lib/useScrollLock";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { NotebookPen, X } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { madridDate } from "@/lib/domain/dates";
import { Field } from "./Field";
import { toast } from "./Toast";

/** Añade una nota fechada a la tienda sin abrir una visita. */
export function QuickNote({ storeId, current }: { storeId: string; current: string | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    const t = text.trim();
    if (!t) return;
    setBusy(true);
    const d = madridDate();
    const line = `[${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}] ${t}`;
    const { error } = await supabaseBrowser().from("stores").update({ notes: current ? `${line}\n${current}` : line }).eq("id", storeId);
    setBusy(false);
    if (error) return toast("No se pudo guardar la nota", "error");
    toast("Nota añadida");
    setText("");
    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <button type="button" className="btn-secondary" onClick={() => setOpen(true)}><NotebookPen size={16} /> Nota rápida</button>
      {open && (
        <Sheet title="Nota rápida" onClose={() => setOpen(false)}
          footer={<button className="btn w-full" onClick={save} disabled={busy || !text.trim()}>{busy ? "Guardando…" : "Guardar nota"}</button>}>
          <Field label="¿Qué quieres apuntar?" rows={4} value={text} onChange={setText} maxLength={1000} />
        </Sheet>
      )}
    </>
  );
}
