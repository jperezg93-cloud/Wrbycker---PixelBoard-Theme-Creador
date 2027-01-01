import { ThemeColors, ThemePatternConfig } from '../types/theme';
import { getContrastRatio, getReadableOnColor, hexToRgb, normalizeHex6 } from './color';

/**
 * Plantilla única de tecla mecánica: placa con costados, cara mate, doble borde y
 * luz en los huecos. Entre temas solo cambian los colores. Medidas en px de un
 * Moto G85 con Gboard a 1080 px de ancho.
 */
export type MechKeyKind = 'tecla' | 'mod' | 'coma' | 'espacio' | 'enter';
type Rgb = [number, number, number];
/** x0, y0, x1, y1 */
type Box = [number, number, number, number];
type Light = (x: number, y: number) => Rgb;

/** Colores del dibujo que no tienen un campo propio en el editor, en orden. */
const BASE_LABELS = [
  'Espacio',
  'Huecos',
  'Botones de la barra',
  'Iconos y realces',
  'Flecha de Enter',
];
const BASE = BASE_LABELS.length;
const RGB_LABELS = ['Luz, filo', 'Luz de letras', 'Luz de Shift', 'Luz de Enter'];
const MAX_ARC = 8;

/** Una sola luz, o filo + tres centros + un arco de 2 a 8 colores. */
export function isMechColorCount(n: number): boolean {
  const lights = n - BASE;
  return lights === 1 || (lights >= RGB_LABELS.length + 2 && lights <= RGB_LABELS.length + MAX_ARC);
}

export function mechColorLabels(count: number): string[] {
  if (count === BASE + 1) return [...BASE_LABELS, 'Luz'];
  const arc = count - BASE - RGB_LABELS.length;
  return [
    ...BASE_LABELS,
    ...RGB_LABELS,
    ...Array.from({ length: arc }, (_, i) => `Arco ${i + 1}`),
  ];
}

export interface MechPalette {
  letra: string;
  hundida: string;
  mod: string;
  enter: string;
  espacio: string;
  huecos: string;
  carcasa: string;
  barra: string;
  botones: string;
  acento: string;
  flechaEnter: string;
  tinta: string;
  /** Una luz, o [filo, letras, Shift, Enter, ...arco]. */
  luces: string[];
}

export function getMechPalette(c: ThemeColors, art: ThemePatternConfig): MechPalette {
  const [espacio, huecos, botones, acento, flechaEnter, ...luces] = art.colors.map((color) =>
    normalizeHex6(color)
  );
  return {
    letra: c.color_key_bg.hex,
    hundida: c.color_key_pressed.hex,
    mod: c.color_key_action.hex,
    enter: c.color_accent.hex,
    carcasa: c.color_base_bg.hex,
    barra: c.color_bar_bg.hex,
    tinta: c.color_text.hex,
    espacio,
    huecos,
    botones,
    acento,
    flechaEnter,
    luces,
  };
}

/** Color de la flecha de Shift: el de las letras, si se lee sobre su tecla. */
export function mechShiftInk(p: MechPalette): string {
  return getContrastRatio(hexToRgb(p.tinta), hexToRgb(p.mod)) >= 4.5
    ? p.tinta
    : getReadableOnColor(p.mod);
}

/** Rótulo de idioma sobre el espacio: legible, sin llegar a blanco o negro puros. */
export function mechSpaceInk(p: MechPalette): string {
  const ink = toRgb(getReadableOnColor(p.espacio));
  const key = toRgb(p.espacio);
  return (
    '#' +
    ink
      .map((v, i) => Math.round(v * 0.78 + key[i] * 0.22).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

const toRgb = (hex: string): Rgb => {
  const { r, g, b } = hexToRgb(hex);
  return [r, g, b];
};
const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
const smooth = (v: number, a: number, b: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const gauss = (v: number, s: number) => Math.exp(-((v / s) ** 2));

/** Distancia con signo a un rectángulo redondeado. */
function boxDistance(x: number, y: number, [x0, y0, x1, y1]: Box, r: number): number {
  const qx = Math.abs(x - (x0 + x1) / 2) - (x1 - x0) / 2 + r;
  const qy = Math.abs(y - (y0 + y1) / 2) - (y1 - y0) / 2 + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

/** Luz que entra por los lados de la cara: fuerza en la orilla y px en los que se apaga. */
const SIDE_GLOW = 0.46;
const SIDE_REACH = 18;

/** Cuánto baja la tecla al pulsarla. */
const PRESS = 3;

const RAMP_LOW = 0.2;
const RAMP_STEPS = 101;

/** El mismo plástico de sombra a luz; al oscurecer sube la saturación y no se ensucia. */
function plasticRamp(hex: string): Float64Array {
  const [r, g, b] = toRgb(hex);
  const max = Math.max(r, g, b);
  const sat = max ? (max - Math.min(r, g, b)) / max : 0;
  const ramp = new Float64Array(RAMP_STEPS * 3);
  for (let i = 0; i < RAMP_STEPS; i++) {
    const q = RAMP_LOW + i / 100;
    const value = Math.min(255, max * q);
    const wanted = Math.min(1, sat * (1 + 0.36 * (1 - q)));
    const spread = sat > 0 ? wanted / sat : 1;
    [r, g, b].forEach((v, k) => {
      const gap = max ? (max - v) / max : 0;
      ramp[i * 3 + k] = value * (1 - gap * spread);
    });
  }
  return ramp;
}

interface Cap {
  body: Box;
  color: string;
  sides?: number;
  top?: number;
  lip?: number;
  pressed?: boolean;
  /**
   * Cara que recoge luz desde los lados. Shift, borrar, ?123, coma y punto comparten
   * imagen, y Gboard la recorta a 102 px en las dos últimas: ahí no caben los costados
   * con su filo de luz, porque esos mismos px caen en mitad de las teclas anchas. El
   * resplandor es continuo: en las anchas no dibuja ninguna placa y en la coma y el
   * punto deja luz en las dos orillas. Es la fuerza, de 0 a 1.
   */
  sideGlow?: number;
  light: Light;
  /** Cuánto tiñe la luz el canto, y si también alcanza la cara. */
  tint: number;
  tintFace?: boolean;
}

/** Devuelve una función que pinta el plástico en (x, y) y entrega la distancia al borde. */
function capShader(cap: Cap): (x: number, y: number, out: Rgb) => number {
  const { color, sides = 8, sideGlow, light, tint, tintFace } = cap;
  let { top = 4, lip = 15 } = cap;
  const [x0, yTop, x1, y1] = cap.body;
  let y0 = yTop;
  if (cap.pressed) {
    y0 += PRESS;
    lip -= 5;
    top += 1;
  }
  const body: Box = [x0, y0, x1, y1];
  const face: Box = [x0 + sides, y0 + top, x1 - sides, y1 - lip];
  const [fx0, fy0, fx1, fy1] = face;
  const cx = (x0 + x1) / 2;
  const [cr, cg, cb] = toRgb(color);
  const clear = (0.2126 * cr + 0.7152 * cg + 0.0722 * cb) / 255;
  const ramp = plasticRamp(color);
  const at = (k: number) => clamp(Math.round((k - RAMP_LOW) * 100), 0, RAMP_STEPS - 1) * 3;
  const side = 0.52 + 0.12 * clear;
  const curve = x1 - x0 < 200 ? 0.035 : 0.014;
  const edge = 0.1 + 0.12 * (1 - clear) + 0.18 * clear;
  const rim = 0.13 + 0.1 * clear;

  return (x, y, out) => {
    const d = boxDistance(x, y, body, 13);
    const f = boxDistance(x, y, face, 13);
    const inFace = smooth(-f, -1, 1);
    const v = (y - y0) / (y1 - y0);
    const u = clamp((x - cx) / ((x1 - x0) / 2), -1, 1);

    // Costado: más claro arriba, más oscuro en el labio de abajo.
    const low = y > fy1 - 4 ? smooth(y, fy1 - 6, fy1 + 4) : 0;
    const skin = at(
      (side + 0.2) * (1 - low) +
        (side - 0.02 - 0.1 * smooth(y, fy1, y1)) * low -
        0.1 * u ** 6
    );
    // Cara mate, apenas cóncava.
    const t = clamp((y - fy0) / (fy1 - fy0), 0, 1);
    const uu = clamp((x - (fx0 + fx1) / 2) / ((fx1 - fx0) / 2), -1, 1);
    let shade = 0.955 + 0.055 * t - curve * uu * uu;
    if (cap.pressed) shade *= 0.93;
    const center = at(shade);

    const shine = gauss(f, 0.9) * (1 - smooth(t, 0, 0.55)) * edge;
    const foot = 1 - gauss(f - 1.2, 1.5) * smooth(t, 0.75, 1) * 0.16;
    const crest = gauss(d + 0.8, 0.8) * (1 - smooth(v, 0, 0.12)) * 0.16;
    // Doble borde: filete de la placa y surco entre la placa y la cara.
    const fillet = gauss(d + 1.1, 0.75) * rim * (1 - 0.55 * v);
    const groove = 1 - gauss(f - 1.5, 1.1) * 0.13;
    const rimGlow = Math.exp(-Math.max(-d, 0) / 3.2) * tint * (tintFace ? 1 : 1 - inFace);
    const reach = (x1 - x0) / 2 - Math.abs(x - cx);
    const glow = sideGlow
      ? Math.max(rimGlow, sideGlow * Math.exp(-Math.max(reach, 0) / SIDE_REACH) * inFace)
      : rimGlow;
    const L = light(x, y);
    for (let k = 0; k < 3; k++) {
      let c = ramp[skin + k] * (1 - inFace) + ramp[center + k] * inFace;
      c += (255 - c) * shine;
      c *= foot;
      c += (255 - c) * crest;
      c += (255 - c) * fillet;
      c *= groove;
      out[k] = c * (1 - glow) + L[k] * glow;
    }
    return d;
  };
}

/** Hueco a `d` px de la tecla: tubo de luz que se apaga hacia el chasis. */
function gapColor(d: number, L: Rgb, chassis: Rgb, out: Rgb): void {
  const g = Math.exp(-((Math.max(d - 3, 0) / 7) ** 1.2));
  const n = 0.36 * gauss(d - 3, 2.2);
  for (let k = 0; k < 3; k++) {
    const c = chassis[k] * (1 - g) + L[k] * g;
    out[k] = c + (255 - c) * n;
  }
}

function ramp1d(colors: Rgb[], width: number): Light {
  const last = colors.length - 1;
  return (x) => {
    const p = clamp(x / width, 0, 1) * last;
    const i = Math.min(Math.floor(p), last - 1);
    const t = p - i;
    return [0, 1, 2].map((k) => colors[i][k] * (1 - t) + colors[i + 1][k] * t) as Rgb;
  };
}

/** Luz alrededor de cada pieza. Arriba y abajo lleva el mismo color: las filas casan. */
function lightFor(p: MechPalette, kind: MechKeyKind | 'barra', yc: number): Light {
  const lights = p.luces.map(toRgb);
  if (lights.length === 1) return () => lights[0];
  if (kind === 'espacio') return ramp1d(lights.slice(4), 408);
  if (kind === 'barra') return ramp1d(lights.slice(4), 1080);
  const edge = lights[0];
  const center = lights[kind === 'tecla' ? 1 : kind === 'enter' ? 3 : 2];
  return (_x, y) => {
    const s = smooth(Math.abs(y - yc) / 59, 0.15, 0.95);
    return [0, 1, 2].map((k) => center[k] + (edge[k] - center[k]) * s) as Rgb;
  };
}

/** Ruido repetible, casi normal, para que el plástico no salga plano. */
function createGrain(): () => number {
  let seed = 133742;
  const next = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  return () => (next() + next() + next() - 1.5) * 2.2;
}

interface Piece {
  /** Imagen exportada. Las de letras y funciones son más altas que su celda. */
  image: [number, number];
  body: Box;
  sides?: number;
  lip?: number;
  sideGlow?: boolean;
}

/**
 * Gboard centra las imágenes sin escala y recorta lo que sobra de la celda, así que
 * letras y funciones llevan luz de sobra arriba y abajo para las filas altas de ?123.
 */
const PIECES: Record<MechKeyKind, Piece> = {
  tecla: { image: [102, 176], body: [3, 29, 99, 147] },
  mod: { image: [153, 176], body: [3.5, 29, 149.5, 147], lip: 12, sideGlow: true },
  // Solo para la vista previa: lo que Gboard deja ver de `mod` en la coma y el punto.
  coma: { image: [102, 176], body: [-22, 29, 124, 147], lip: 12, sideGlow: true },
  espacio: { image: [408, 142], body: [3, 12, 405, 130], sides: 9 },
  enter: { image: [153, 133], body: [3, 12, 150, 130] },
};

function pieceColor(p: MechPalette, kind: MechKeyKind, pressed: boolean): string {
  if (kind === 'tecla') return pressed ? p.hundida : p.letra;
  if (kind === 'espacio' || kind === 'enter') return p[kind];
  return p.mod;
}

/** La fuerza del resplandor, rebajada si el rótulo ?123 dejara de leerse encima. */
function sideGlowFor(p: MechPalette): number {
  const ink = hexToRgb(p.tinta);
  const key = toRgb(p.mod);
  const light = toRgb(p.luces.length === 1 ? p.luces[0] : p.luces[2]);
  // El rótulo llega a unos 24 px del costado.
  const at = Math.exp(-24 / SIDE_REACH);
  const ratio = (s: number) => {
    const [r, g, b] = key.map((v, i) => v + (light[i] - v) * s * at);
    return getContrastRatio(ink, { r, g, b });
  };
  const need = Math.min(ratio(0) * 0.9, 4.5);
  let glow = SIDE_GLOW;
  while (glow > 0.01 && ratio(glow) < need) glow *= 0.8;
  return glow;
}

/** Pinta una pieza. `crop` recorta la imagen (x0, y0, x1, y1) para la vista previa. */
function renderPiece(
  p: MechPalette,
  kind: MechKeyKind,
  pressed: boolean,
  samples: number,
  crop?: Box
): HTMLCanvasElement {
  const { image, body, sides, lip, sideGlow } = PIECES[kind];
  const [ox, oy, ex, ey] = crop ?? [0, 0, ...image];
  const w = ex - ox;
  const h = ey - oy;
  const light = lightFor(p, kind, (body[1] + body[3]) / 2);
  const shader = capShader({
    body,
    color: pieceColor(p, kind, pressed),
    sides,
    lip,
    sideGlow: sideGlow ? sideGlowFor(p) : 0,
    pressed,
    light,
    tint: 0.55,
  });
  // Al pulsar, la tecla se hunde y la luz la sigue.
  const lit: Box = [body[0], body[1] + (pressed ? PRESS : 0), body[2], body[3]];
  const chassis = toRgb(p.huecos);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const img = ctx.createImageData(w, h);
  const grain = createGrain();
  const cap: Rgb = [0, 0, 0];
  const gap: Rgb = [0, 0, 0];
  const total = samples * samples;
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let solid = 0;
      for (let sy = 0; sy < samples; sy++) {
        const y = oy + py + (sy + 0.5) / samples;
        for (let sx = 0; sx < samples; sx++) {
          const x = ox + px + (sx + 0.5) / samples;
          const d = shader(x, y, cap);
          const a = smooth(-d, -0.45, 0.45);
          if (a < 1) {
            // Por debajo la luz se apaga antes: la imagen de Enter termina 9 px antes que su celda.
            const yy = y + 2 * Math.max(y - body[3] - 3, 0);
            gapColor(boxDistance(x, yy, lit, 13), light(x, y), chassis, gap);
          }
          r += cap[0] * a + gap[0] * (1 - a);
          g += cap[1] * a + gap[1] * (1 - a);
          b += cap[2] * a + gap[2] * (1 - a);
          solid += a;
        }
      }
      const n = (grain() * solid) / total;
      const i = (py * w + px) * 4;
      img.data[i] = Math.round(r / total + n);
      img.data[i + 1] = Math.round(g / total + n);
      img.data[i + 2] = Math.round(b / total + n);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export function renderMechKeyFile(
  p: MechPalette,
  kind: Exclude<MechKeyKind, 'coma'>,
  pressed: boolean
): HTMLCanvasElement {
  // Los números del teclado numérico miden 238 px: la imagen sigue a los lados con el hueco.
  return renderPiece(p, kind, pressed, 4, kind === 'tecla' ? [-79, 0, 181, 176] : undefined);
}

/** La tecla con el filo de su luz y sin el hueco, para las vistas previas. */
export function renderMechKeyPreview(
  p: MechPalette,
  kind: MechKeyKind,
  pressed: boolean
): HTMLCanvasElement {
  const { image, body } = PIECES[kind];
  const x0 = Math.max(0, Math.round(body[0] - 3));
  const x1 = Math.min(image[0], Math.round(body[2] + 3));
  return renderPiece(p, kind, pressed, 1, [x0, body[1] - 3, x1, Math.min(image[1], body[3] + 3)]);
}

/** Color del resplandor de una tecla en las vistas previas. */
export function mechGlow(p: MechPalette, kind: MechKeyKind): string {
  const arc = p.luces.length > 1;
  return kind === 'espacio' && arc ? p.luces[4 + Math.floor((p.luces.length - 4) / 2)] : p.luces[0];
}

/** Zona de la barra de sugerencias en el lienzo de 1080 px. */
const BAR = { top: 290, bottom: 433 };
/** Una tecla por botón redondo y una larga al centro: ninguna división cruza el texto. */
const BAR_KEYS: Box[] = [
  [34.5, 314.5, 169.5, 424.5],
  [175.5, 314.5, 903.5, 424.5],
  [909.5, 314.5, 1046.5, 424.5],
];
/** Columnas que ocupa el bloque de teclas. */
const BLOCK: [number, number] = [31, 1049];

/**
 * Fondo de 1080x1080. Los menús de Gboard lo dejan ver bajo la barra, así que solo
 * lleva las teclas de la barra de sugerencias. Con una carcasa de otro color que los
 * huecos, el resto es carcasa: lo tapan las teclas y solo asoma en orillas y menús.
 */
export function drawMechBackdrop(
  ctx: CanvasRenderingContext2D,
  p: MechPalette,
  samples: number
): void {
  const size = 1080;
  const framed = p.carcasa !== p.huecos;
  ctx.fillStyle = p.huecos;
  ctx.fillRect(0, 0, size, size);

  const h = BAR.bottom - BAR.top;
  const strip = document.createElement('canvas');
  strip.width = size;
  strip.height = h;
  const sctx = strip.getContext('2d');
  if (!sctx) return;
  const img = sctx.createImageData(size, h);
  const light = lightFor(p, 'barra', 0);
  const chassis = toRgb(p.huecos);
  const grain = createGrain();
  const caps = BAR_KEYS.map((body, i) =>
    capShader({ body, color: i === 1 ? p.barra : p.botones, lip: 13, light, tint: 0.4, tintFace: true })
  );
  const cap: Rgb = [0, 0, 0];
  const gap: Rgb = [0, 0, 0];
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < size; px++) {
      const sum = [0, 0, 0];
      for (let s = 0; s < samples * samples; s++) {
        const x = px + ((s % samples) + 0.5) / samples;
        const y = BAR.top + py + (Math.floor(s / samples) + 0.5) / samples;
        const i = x < 172.5 ? 0 : x < 906.5 ? 1 : 2;
        const d = boxDistance(x, y, BAR_KEYS[i], 13);
        const a = smooth(-d, -0.45, 0.45);
        if (a > 0) caps[i](x, y, cap);
        if (a < 1) {
          gapColor(d, light(x, y), chassis, gap);
          const keep = 1 - smooth(y, 425, BAR.bottom);
          for (let k = 0; k < 3; k++) gap[k] = chassis[k] * (1 - keep) + gap[k] * keep;
        }
        for (let k = 0; k < 3; k++) sum[k] += cap[k] * a + gap[k] * (1 - a);
      }
      const n = grain();
      const at = (py * size + px) * 4;
      for (let k = 0; k < 3; k++) img.data[at + k] = Math.round(sum[k] / (samples * samples) + n);
      img.data[at + 3] = 255;
    }
  }
  sctx.putImageData(img, 0, 0);
  ctx.drawImage(strip, 0, BAR.top);

  if (framed) {
    ctx.fillStyle = p.carcasa;
    ctx.fillRect(0, 0, BLOCK[0], size);
    ctx.fillRect(BLOCK[1], 0, size - BLOCK[1], size);
    // El filo de abajo tapa los dos huecos que deja la imagen de Enter.
    ctx.fillRect(0, BAR.bottom + 1, size, 1071 - BAR.bottom - 1);
  }
}

/** La barra de sugerencias sola, para las vistas previas. */
export function renderMechBar(p: MechPalette): HTMLCanvasElement {
  const full = document.createElement('canvas');
  full.width = 1080;
  full.height = 1080;
  const ctx = full.getContext('2d');
  const canvas = document.createElement('canvas');
  canvas.width = 1040;
  canvas.height = 122;
  const out = canvas.getContext('2d');
  if (ctx && out) {
    drawMechBackdrop(ctx, p, 1);
    out.drawImage(full, -20, -309);
  }
  return canvas;
}

const SCROLL_HOLDERS = ['.keytop', '.keytop.dark'].flatMap((key) =>
  ['', '.for-numpad'].flatMap((place) =>
    ['', ':pressed'].map((state) => `${key}.for-scrollable-key-holder${place}${state}`)
  )
);

/** En el teclado numérico, + - * / van dentro de otra tecla: se deja invisible. */
export const SCROLL_HOLDER_CSS = [
  `${SCROLL_HOLDERS.join(',\n')} {`,
  '  background_color: #00000000;',
  '  background_image_ref: "";',
  '}',
];

/**
 * Reglas para style_sheet_md2_border.css. Letras y funciones van a tamaño nativo;
 * espacio y Enter se ajustan a su tecla, que no cambia de tamaño en ?123.
 */
export function mechKeyCss(p: MechPalette): string[] {
  const keys = [
    '.keytop',
    '.keytop.dark',
    '.keytop.for-space-bar',
    '.keytop.for-action-key',
    '.keytop.for-action-key.for-action-default-key',
  ];
  const rule = (selectors: string[], file: string, fit: boolean) => [
    `${selectors.join(',\n')} {`,
    `  background_image_ref: "${file}.png";`,
    ...(fit ? ['  background_image_scale_mode: fill_horizontal|fill_vertical;'] : []),
    '}',
  ];
  const pair = (selectors: string[], file: string, fit = false) => [
    ...rule(selectors, file, fit),
    ...rule(selectors.map((s) => `${s}:pressed`), `${file}_p`, fit),
  ];
  const ink = (selectors: string[], color: string) => [
    `${selectors.join(',\n')} {`,
    `  color: ${color};`,
    '  alpha: 1;',
    '}',
  ];
  // Comparten .keytop pero no son teclas del teclado: siguen sin imagen.
  const pressable = [
    '.keytop.for-candidate-key',
    '.keytop.for-dashboard-key',
    '.keytop.for-category-key',
    '.keytop.for-numpad-big-panel',
  ];
  const others = [
    ...pressable,
    '.keytop.for-prime-header-tab',
    '.keytop.for-candidates-expansion-key',
    '.keytop.for-numpad-big-panel-holder',
    ...pressable.map((s) => `${s}:pressed`),
  ];
  const actionIcons = [
    '.icon.for-action-key',
    '.icon.for-action-key.for-action-default-key',
    '.keytop.pill-shaped > .icon.for-action-key',
    '.keytop.pill-shaped > .icon.for-action-key.for-action-default-key',
  ];
  return [
    '/* begin of mechanical keys */',
    `${[...keys, ...keys.map((s) => `${s}:pressed`)].join(',\n')} {`,
    '  background_color: #00000000;',
    '  background_corner_radius: 0;',
    '  edge_width: 0;',
    '  padding_ratio_left: 0;',
    '  padding_ratio_top: 0;',
    '  padding_ratio_right: 0;',
    '  padding_ratio_bottom: 0;',
    '}',
    ...pair(['.keytop'], 'tecla'),
    ...pair(['.keytop.dark'], 'mod'),
    ...pair(['.keytop.for-space-bar'], 'espacio', true),
    ...pair(keys.slice(3), 'enter', true),
    `${others.join(',\n')} {`,
    '  background_image_ref: "";',
    '}',
    ...SCROLL_HOLDER_CSS,
    ...ink(
      [...actionIcons, ...actionIcons.slice(0, 2).map((s) => `${s}:pressed`)],
      p.flechaEnter
    ),
    ...ink(['.icon.for-shift-key', '.icon.active.for-shift-key'], mechShiftInk(p)),
    ...ink(['.label.for-space-key', '.icon.for-space-branding'], mechSpaceInk(p)),
    '/* end of mechanical keys */',
  ];
}
