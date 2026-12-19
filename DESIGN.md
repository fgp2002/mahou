# Sistema de diseño · App Mahou

Identidad visual de la aplicación y reglas para mantenerla coherente. Los valores viven como
**tokens** en `src/app/globals.css` (variables CSS) y `tailwind.config.ts`; los componentes no
llevan colores sueltos.

## 1. Base de marca (qué es oficial y qué no)

No hay un manual de marca de Mahou publicado. Se usa solo lo que se puede verificar:

| Elemento | Origen | Uso en la app |
|---|---|---|
| **Logotipo Mahou** (wordmark) | Recurso oficial en `public/brand/mahou-wordmark*.png` | Siempre entero y en un solo color: rojo sobre claro o blanco sobre rojo. Nunca recoloreado por partes. |
| **Emblema «M»** | Recurso oficial en `public/brand/mahou-m.png` | Barra superior del móvil y marcas de agua discretas sobre rojo. |
| **Rojo Mahou `#DE1F26`** | Color exacto del logotipo oficial | Color principal: acciones, elementos activos, cabeceras de marca. |
| **Logo rojo sobre blanco** | Envase Mahou 2017 (Enric Aguilera / Ntity) | Superficies claras y limpias; el rojo se reserva para lo importante. |

No se ha inventado tipografía corporativa ni emblemas: la tipografía del logotipo es propia de
Mahou y no se usa como fuente de texto. Para la interfaz se usa **Outfit** (geométrica, de trazo ligero), cargada con `next/font`.

## 2. Color

Tokens RGB (`--nombre: r g b`) usados con Tailwind como `bg-brand-600`, `text-slate-500`, etc.

**Marca (`brand`)**: 50 tinte suave · 100 · 300 · 500 · **600 Rojo Mahou** · 700 hover/pulsado · 800.

**Neutros cálidos (`slate`)**: 50 fondo de la app (blanco roto) · 100 superficies secundarias ·
200 bordes · 300 bordes de campos · 400 texto deshabilitado · 500 texto secundario · 600–700 texto
de apoyo · 900 texto principal. `white` es la superficie de tarjetas (en oscuro, gris cálido).

**Estados** (`st-*`, solo para estado de tiendas): cumplida verde, pendiente amarillo, vence pronto
naranja, atrasada rojo, sin obligación gris. **Feedback**: `red` error, `green` éxito, `amber` aviso.

**Modo oscuro** diseñado aparte (no invertido): fondo `#12100F`, tarjetas `#1E1A19`, bordes
cálidos, rojo ajustado `#E4282F` para mantener contraste con texto blanco, y barra superior en
rojo profundo `#96161C` para no deslumbrar.

**Blanco literal**: `text-white`/`bg-white` siguen el tema (en oscuro son oscuros). Sobre rojo o
sobre fotos se usa `text-[#fff]`.

**Estados de tienda**: insignia de fondo suave con texto oscuro del mismo tono y un punto de color (contraste ≥ 4,5:1 en claro y oscuro). Nunca texto blanco sobre verde, amarillo o naranja.

**Rojo = acción**: el rojo Mahou se reserva para la acción principal de cada pantalla y lo que de verdad urge. Pestañas y chips seleccionados van en tinta neutra (`slate-900`), no en rojo.

## 3. Tipografía

| Clase | Uso | Tamaño |
|---|---|---|
| `.t-display` | Saludo de inicio | 32 → 40 px, 800 |
| `.t-page` | Título de página (`PageHeader`) | 26 → 30 px, 800 |
| `.t-section` | Título de tarjeta o sección | 17 px, 700 |
| `.t-eyebrow` | Antetítulo en rojo, mayúsculas | 11 px, 700 |
| texto | Cuerpo | 14 px (16 px en campos de móvil y tablet para evitar el zoom de iOS) |

Escala única en `tailwind.config.ts` (`text-2xs` 11 · `xs` 12 · `sm` 14 · `base` 16 · `lg` 18 · `xl` 20 · `2xl` 24 · `3xl` 30 · `4xl` 40 · `5xl` 64), definida como variables `--fs-*`. No se usan tamaños sueltos (`text-[13px]`). Cifras con `.t-num` (cifras tabulares); las tablas `.data-table` ya las llevan.

## 4. Espacio, radios, sombras y movimiento

Espaciado en múltiplos de 4 px: 12 px entre elementos relacionados (`--gap-rel`), 24 px entre bloques (`--gap-block`). Retícula de 12 columnas para bloques de página (`.grid-12` + `col-span-*`).
Radios como variables: `--r-xs` 6 · `--r-sm` 8 · `--r-md` 12 (controles, `rounded-xl`) · `--r-lg` 16 (tarjetas, `rounded-2xl`) · `--r-xl` 24 (hojas y barra inferior, `rounded-3xl`) · píldora `rounded-full`. No hay radios sueltos.
Sombras `shadow-card` (reposo), `shadow-pop` (menús y modales), `shadow-brand` (botón «+»).

**Movimiento**: una sola curva `--ease: cubic-bezier(0.32, 0.72, 0, 1)` y tres duraciones (`--dur-1` 120 ms, `--dur-2` 200 ms, `--dur-3` 320 ms). Sin rebotes. Con «reducir movimiento» todo se detiene (también la escala al pulsar).

## 5. Componentes

- **Botones**: `.btn` (primario rojo, uno por pantalla), `.btn-secondary`, `.btn-ghost`, `.btn-danger`, `.icon-btn` (solo icono) y `.btn-glass`. Todos: 44 px mínimo, texto en una línea, escala 0,97 al pulsar y contorno de 2 px con teclado.
- **Cristal (`.glass` + `.btn-glass`)**: solo para botones secundarios que flotan sobre algo (mapa, fotos, barra inferior). Fondo translúcido con desenfoque, borde claro de 1 px y brillo arriba. Sin `backdrop-filter` o con «reducir transparencia» pasa a fondo opaco. Texto `slate-900` sobre ≥ 74 % de blanco: contraste ≥ 4,5:1 incluso sobre rojo o negro.
- **Tooltips propios** (`Tooltips.tsx`, montado una vez): `data-tip="…"` en cualquier elemento, y automático en botones solo-icono con `aria-label`. Ratón: tras una pausa; teclado: al enfocar; móvil: manteniendo pulsado. No se usa el `title` del navegador.
- **Chips** (`.chip`): seleccionado con `aria-pressed`/`aria-current` en tinta neutra.
- **Pestañas** (`.seg` / `.seg-item`): una sola apariencia para Ajustes, Tareas, pasos de la visita, prioridad, etc.
- **Panel de filtros** (`FilterPanel`): buscador + filtros; en el móvil plegados tras «Filtros (n)». Lo usan Tiendas, Historial, Galería, Economía, Informes, Inventario, Incidencias y Acuerdos. Los filtros de tiendas (`StoreFilterFields`) son los mismos en la lista y en el mapa. Cada filtro abre la misma hoja (`MultiFilter`, también para elección única).
- **Visor de fotos** (`PhotoViewer`): el mismo en la ficha, el lineal y la galería.
- **Campos**: `.input` + `.label`; con error `aria-invalid="true"` (borde y anillo rojos, el texto escrito se conserva) y mensaje `.field-error`.
- **Tarjetas**: `.card`; paneles secundarios `.panel`.
- **Cabecera de página**: `PageHeader` (título, contador en chip rojo suave, subtítulo, acciones).
- **Enlaces de texto**: `.link` (rojo, subrayado al pasar el ratón).
- **Chips de filtro/pestañas** (`.chip`): seleccionado en rojo Mahou.
- **Modales**: siempre `Sheet` (hoja inferior en móvil, panel centrado en escritorio), incluido el menú «Más», los filtros, la nota rápida y el editor de productos.
- **Tablas**: `.data-table` en escritorio; listas de tarjetas en móvil.
- **Estados vacíos**: `EmptyState`; carga: `.skeleton`.

## 6. Navegación y tamaños de pantalla

- **< 1024 px (móvil y tablet)**: barra superior roja con emblema, buscador y alertas; barra inferior flotante de cristal (Hoy, Mapa, +, Tiendas, Más). El «+» va dentro de la barra, sin sobresalir.
- **Sin duplicados**: las acciones («Iniciar visita», «Nueva tienda») no son entradas del menú; las alertas viven solo en la campana.
- **≥ 1024 px (portátil y monitor)**: barra lateral con bloque rojo de marca y secciones; barra superior clara con buscador.
- Contenido hasta 1400 px de ancho; en pantallas grandes se aprovecha con rejillas (rutas: mapa y paradas lado a lado).
- Márgenes con `safe-area-inset` para iPhone/Android con muesca.
- Probado sin scroll horizontal en 320, 375, 390, 430, 768, 820, 1024, 1280, 1440, 1920 y 2560 px.

## 7. Comportamientos comunes

- **Modales** (`useScrollLock` / `<ScrollLock/>`): bloquean el fondo, admiten anidados, conservan la posición y devuelven el foco al cerrar. Escape cierra solo el de arriba.
- **Formularios** (`FormAssist`, global): Enter pasa al siguiente campo; en el último envía si es un formulario o cierra el teclado; en textos largos hace salto de línea; los campos con su propio Enter (buscadores, etiquetas) mandan. Se evita el doble envío y el primer campo con error se centra en pantalla.
- **Tema**: automático, claro u oscuro (Ajustes → App y cuenta), guardado en el dispositivo.

## 8. Mahou Enterprise (perfiles y organización)

- **Menú por perfil**: cada entrada declara el permiso que necesita (`Nav.tsx`); lo que no se puede usar no se enseña. La seguridad real está en la base de datos (RLS + `has_perm`), nunca solo en la pantalla.
- **Inicio por perfil**: GPV y reponedores ven su jornada (ruta, tareas, prioridades); dirección, jefes, supervisores y analistas ven el estado de su ámbito; el administrador ve la salud de la organización (usuarios, carteras, tiendas sin unidad).
- **Sin economía para quien no tiene permiso**: las cifras de pagos y acuerdos desaparecen (no se muestran a cero).
- **Componentes**: `TaskBoard` (tareas con estados y validación), `ScopeViews` (indicadores, barras de cumplimiento, tablas por unidad y por persona), paneles de administración en hojas (`Sheet`).
- **Colores de estado de tarea**: pendiente gris, asignada rojo suave, en curso ámbar, por validar naranja, validada verde, rechazada rojo.


## Estilo cristal (diciembre 2026)

Inspirado en un panel de referencia: fondo rosado desenfocado (`.app-backdrop`), tarjetas de vidrio
esmerilado (`.card`, `.card-in`), banner granate (`.wine`), tarjeta oscura destacada (`.ink`), barra lateral
en píldora oscura (`.rail`, `.rail-btn`) con menús por grupo, píldoras (`.pill-light`, `.pill-ghost`, `.pill-dark`)
y barras con trama (`.hatch`, `.track-hatch`). En ordenador las tarjetas del panel se elevan 4 px al pasar
el ratón (`.lift`). El rojo Mahou sigue siendo el acento; el granate sale de la misma familia.
En modo oscuro el blanco de Tailwind es oscuro: dentro de `.wine`/`.ink` se usa `#fff` literal y en
tarjetas `.soft` / `.hover-soft`.

## Microinteracciones

1. Interruptor elástico (`input.switch`, `role="switch"`) para ajustes de sí/no.
2. Mantener para borrar (`HoldButton`) en lugar de la ventana «¿Seguro?».
3. Botón magnético (`data-magnetic`, solo con ratón).
4. Pestaña deslizante: la marca de `.seg` viaja entre pestañas (`Motion.tsx`).
5. Esqueleto con brillo y contenido que aparece enfocándose (`.skeleton`, `.page-in`).
6. Botón a progreso (`ProgressButton`) al generar la ruta.
7. Menús que nacen del botón (`.pop-tr`, `.pop-l`) con filas en cascada (`.stagger`).
8. Búsqueda desplegable: en el móvil el campo ocupa la barra y los resultados se despliegan.
9. Inclinación por velocidad al arrastrar paradas de la ruta.
10. Estrella líquida de «Prioritaria» (`LiquidStar`).

Todas usan la curva única y se anulan con «reducir movimiento».
