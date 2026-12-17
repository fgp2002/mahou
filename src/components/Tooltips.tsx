"use client";
import { useEffect, useRef } from "react";

/**
 * Tooltips propios para toda la app (sustituyen al «title» del navegador).
 * - Se muestran en elementos con data-tip="…" y en botones solo-icono (usan su aria-label).
 * - Ratón: tras una breve pausa. Teclado: al enfocar. Táctil: manteniendo pulsado.
 * - Se colocan arriba o abajo según el hueco y nunca se salen de la pantalla.
 */
const SEL = "[data-tip], button[aria-label], a[aria-label], [role=button][aria-label]";

function textOf(el: Element): string | null {
  const tip = el.getAttribute("data-tip");
  if (tip) return tip;
  if (el.getAttribute("data-tip") === "") return null;
  // Solo si no hay texto visible: un botón con texto ya se explica solo.
  const visibleText = (el as HTMLElement).innerText?.trim();
  if (visibleText) return null;
  return el.getAttribute("aria-label");
}

export function Tooltips() {
  const tipRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const tip = tipRef.current!;
    let current: Element | null = null;
    let showT: ReturnType<typeof setTimeout> | undefined;
    let hideT: ReturnType<typeof setTimeout> | undefined;

    function place(el: Element) {
      const r = el.getBoundingClientRect();
      const t = tip.getBoundingClientRect();
      const gap = 8;
      const top = r.top - t.height - gap >= 8;
      const y = top ? r.top - t.height - gap : r.bottom + gap;
      const x = Math.min(Math.max(8, r.left + r.width / 2 - t.width / 2), window.innerWidth - t.width - 8);
      tip.style.left = `${x}px`;
      tip.style.top = `${y}px`;
      tip.dataset.side = top ? "top" : "bottom";
      tip.style.setProperty("--tip-dy", top ? "4px" : "-4px");
      tip.style.setProperty("--tip-x", `${Math.min(Math.max(10, r.left + r.width / 2 - x), t.width - 10)}px`);
    }
    function show(el: Element, delay: number) {
      const text = textOf(el);
      if (!text) return;
      clearTimeout(hideT); clearTimeout(showT);
      current = el;
      showT = setTimeout(() => {
        if (current !== el || !el.isConnected) return;
        tip.textContent = text;
        tip.dataset.show = "false";
        tip.style.display = "block";
        place(el);
        requestAnimationFrame(() => { tip.dataset.show = "true"; });
        el.setAttribute("aria-describedby", "app-tip");
      }, delay);
    }
    function hide() {
      clearTimeout(showT);
      current?.removeAttribute("aria-describedby");
      current = null;
      tip.dataset.show = "false";
      hideT = setTimeout(() => { tip.style.display = "none"; }, 140);
    }
    const target = (e: Event) => (e.target instanceof Element ? e.target.closest(SEL) : null);

    let pressT: ReturnType<typeof setTimeout> | undefined;
    const over = (e: PointerEvent) => { if (e.pointerType !== "mouse") return; const el = target(e); if (el && el !== current) show(el, 380); else if (!el && current) hide(); };
    const out = (e: PointerEvent) => { if (e.pointerType !== "mouse" || !current) return; const to = e.relatedTarget as Node | null; if (!to || !current.contains(to)) hide(); };
    const down = (e: PointerEvent) => {
      if (e.pointerType === "mouse") { hide(); return; }
      const el = target(e); clearTimeout(pressT);
      if (el) pressT = setTimeout(() => { show(el, 0); hideT = setTimeout(hide, 1600); }, 480);
    };
    const up = () => clearTimeout(pressT);
    const focus = (e: FocusEvent) => { const el = target(e); if (el && (el as HTMLElement).matches(":focus-visible")) show(el, 0); };
    const blur = () => hide();
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && current) hide(); };
    document.addEventListener("pointerover", over);
    document.addEventListener("pointerout", out);
    document.addEventListener("pointerdown", down, true);
    document.addEventListener("pointerup", up, true);
    document.addEventListener("pointercancel", up, true);
    document.addEventListener("focusin", focus);
    document.addEventListener("focusout", blur);
    document.addEventListener("keydown", key);
    window.addEventListener("scroll", hide, true);
    return () => {
      document.removeEventListener("pointerover", over);
      document.removeEventListener("pointerout", out);
      document.removeEventListener("pointerdown", down, true);
      document.removeEventListener("pointerup", up, true);
      document.removeEventListener("pointercancel", up, true);
      document.removeEventListener("focusin", focus);
      document.removeEventListener("focusout", blur);
      document.removeEventListener("keydown", key);
      window.removeEventListener("scroll", hide, true);
    };
  }, []);
  return <div ref={tipRef} id="app-tip" role="tooltip" className="tip" style={{ display: "none" }} />;
}
