"use client";
import { useEffect } from "react";

/**
 * Movimiento compartido por toda la app (uno solo, montado en el layout):
 * - Pestaña deslizante: en cada .seg, la marca blanca viaja hasta la pestaña elegida.
 * - Botón magnético: los botones con data-magnetic se acercan un poco al ratón (solo con ratón).
 */
export function Motion() {
  useEffect(() => {
    // ── Pestaña deslizante ──
    let queued = false;
    const place = () => {
      queued = false;
      document.querySelectorAll<HTMLElement>(".seg").forEach((seg) => {
        const on = seg.querySelector<HTMLElement>(':scope > .seg-item[aria-selected="true"], :scope > .seg-item[aria-current="page"]');
        if (!on || !seg.offsetParent) { seg.style.setProperty("--seg-o", "0"); return; }
        seg.style.setProperty("--seg-x", `${on.offsetLeft}px`);
        seg.style.setProperty("--seg-y", `${on.offsetTop}px`);
        seg.style.setProperty("--seg-w", `${on.offsetWidth}px`);
        seg.style.setProperty("--seg-h", `${on.offsetHeight}px`);
        seg.style.setProperty("--seg-o", "1");
        // La primera colocación no se anima: solo los cambios de pestaña.
        if (!seg.dataset.slide) { seg.dataset.slide = "ready"; requestAnimationFrame(() => { seg.dataset.slide = "on"; }); }
      });
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(place); } };
    queue();
    const mo = new MutationObserver(queue);
    mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-selected", "aria-current", "class"] });
    const ro = new ResizeObserver(queue);
    ro.observe(document.documentElement);
    window.addEventListener("resize", queue);
    document.fonts?.ready.then(queue);

    // ── Botón magnético ──
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    let cur: HTMLElement | null = null;
    const release = () => { if (cur) { cur.style.removeProperty("--mx"); cur.style.removeProperty("--my"); delete cur.dataset.magnetOn; cur = null; } };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !fine.matches || calm.matches) return release();
      const el = (e.target as Element | null)?.closest?.<HTMLElement>("[data-magnetic]") ?? null;
      if (el !== cur) release();
      if (!el || (el as HTMLButtonElement).disabled) return;
      cur = el;
      const r = el.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
      const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
      el.dataset.magnetOn = "";
      el.style.setProperty("--mx", `${(dx * 6).toFixed(1)}px`);
      el.style.setProperty("--my", `${(dy * 4).toFixed(1)}px`);
    };
    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", release);

    return () => { mo.disconnect(); ro.disconnect(); window.removeEventListener("resize", queue); document.removeEventListener("pointermove", move); document.removeEventListener("pointerleave", release); };
  }, []);
  return null;
}
