import type { CSSProperties } from 'react';
import { ThemeConfig, ThemePatternConfig, ThemeTextureConfig } from '../types/theme';
import { normalizeHex6 } from './color';
import { craftNavColor, isCraft, renderCraftKey, renderCraftPreview } from './craftKey';
import {
  MechKeyKind,
  getMechPalette,
  mechGlow,
  mechKeyCss,
  mechShiftInk,
  renderMechBar,
  renderMechKeyFile,
  renderMechKeyPreview,
} from './mechKey';
import {
  GARLAND,
  PAPER_SHADE,
  PATTERN_SIZE,
  centerPanel,
  cut,
  drawPattern,
  isKnownPattern,
  scallopedSheet,
  shadedPaper,
} from './patterns';

/**
 * Teclas con forma propia. Este archivo elige la técnica: los teclados mecánicos
 * (mechKey.ts) y las artesanías (craftKey.ts) pintan la tecla completa, y Papel
 * picado usa lo que sigue. Cada tecla exporta una plantilla:
 * negra por fuera, calada en los huecos y transparente donde hay papel. El color
 * llega del bg_texture.png, que lleva una franja por fila, porque el CSS de
 * Gboard no distingue filas. Así la forma sigue a la tecla real en ?123.
 */
type Ctx = CanvasRenderingContext2D;
export type KeyArtKind = 'tecla' | 'mod' | 'espacio' | 'enter';
/** En las vistas previas, la coma y el punto se piden aparte. */
export type KeyArtPreviewKind = MechKeyKind;

const BLACK = '#000000';
const CENTER_PRESSED = 0.86;

interface Sheet {
  /** Imagen exportada, en px de un Moto G85 (1080 de ancho). */
  image: [number, number];
  /** Hoja de papel centrada en la imagen. */
  paper: [number, number];
}

/**
 * Las letras salen a tamaño nativo, centradas y recortadas a la tecla: la imagen mide
 * más que cualquiera (238x168 en el teclado numérico) y el papel no cambia de tamaño.
 * Las demás se escalan hasta cubrir la tecla y se recorta lo que sobra. `mod` sirve a Shift, borrar y ?123 (151 px) y a la
 * coma y el punto (102 px): es una hoja como la de las letras con un listón a cada
 * lado, y el recorte de la coma y el punto cae en el hueco entre hoja y listón.
 */
const SHEETS: Record<KeyArtKind, Sheet> = {
  tecla: { image: [260, 216], paper: [92, 100] },
  mod: { image: [153, 150], paper: [131, 101] },
  espacio: { image: [408, 216], paper: [396, 100] },
  enter: { image: [153, 133], paper: [142, 102] },
};

/** Hoja central de `mod`: en la coma y el punto queda del ancho de una letra. */
const MOD_SHEET = 98;
/** Listones de `mod`: ancho y número de ondas. */
const RIBBON = 11;
const RIBBON_BEADS = 9;

/** Hoja de papel de cada tecla, centrada en (0, 0). */
function sheetPath(kind: KeyArtKind): Path2D {
  const [w, h] = SHEETS[kind].paper;
  if (kind !== 'mod') return scallopedSheet(0, 0, w, h);
  const path = scallopedSheet(0, 0, MOD_SHEET, h);
  const rx = RIBBON / 2;
  const ry = h / RIBBON_BEADS / 2;
  for (const x of [rx - w / 2, w / 2 - rx]) {
    path.rect(x - 2.5, ry - h / 2, 5, h - ry * 2);
    for (let i = 0; i < RIBBON_BEADS; i++) {
      const y = ry * (2 * i + 1) - h / 2;
      path.moveTo(x + rx, y);
      path.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    }
  }
  return path;
}

const KEY_ART_KINDS = Object.keys(SHEETS) as KeyArtKind[];

export function getKeyArt(texture: ThemeTextureConfig): ThemePatternConfig | null {
  const { enabled, pattern } = texture;
  return enabled &&
    isKnownPattern(pattern) &&
    (pattern.id === 'papelpicado' || pattern.id === 'mecanico' || isCraft(pattern.id))
    ? pattern
    : null;
}

/** Colores de un teclado mecánico, o null si el tema usa otra técnica. */
export function getMech(config: ThemeConfig) {
  const art = getKeyArt(config.texture);
  return art?.id === 'mecanico' ? getMechPalette(config.colors, art) : null;
}

/** Huecos cargados hacia orillas y esquinas; el centro queda para la letra. */
function cutouts(kind: KeyArtKind, w: number, h: number): Path2D {
  const path = new Path2D();
  const mirror = (x: number, y: number, draw: (x: number, y: number) => void) => {
    for (const sx of x === 0 ? [1] : [-1, 1]) {
      for (const sy of y === 0 ? [1] : [-1, 1]) draw(x * sx, y * sy);
    }
  };
  const R = w / 2;
  const B = h / 2;
  if (kind === 'tecla' || kind === 'mod') {
    const r = (kind === 'mod' ? MOD_SHEET : w) / 2;
    mirror(r - 9.5, B - 15.5, (x, y) => cut.diamond(path, x, y, 5.5, 7));
    mirror(r - 18, B - 6.5, (x, y) => cut.hole(path, x, y, 3.8));
    mirror(r - 7.5, B - 29, (x, y) => cut.hole(path, x, y, 2.8));
    mirror(0, B - 8.5, (x, y) => cut.diamond(path, x, y, 8, 3.8));
    if (kind === 'tecla') mirror(r - 7.5, 0, (x, y) => cut.diamond(path, x, y, 3.2, 8));
    else {
      const step = h / RIBBON_BEADS;
      for (const i of [0, 2, 4]) mirror(R - RIBBON / 2, i * step, (x, y) => cut.hole(path, x, y, 2.5));
    }
  } else if (kind === 'espacio') {
    const step = (w - 20) / 6;
    for (let i = 0; i < 6; i++) cut.flower(path, -w / 2 + 10 + step * (i + 0.5), 0, 25);
    for (let i = 1; i < 6; i++) {
      const x = -w / 2 + 10 + step * i;
      cut.diamond(path, x, 0, 5, 11);
      mirror(x, B - 20, (px, py) => cut.diamond(path, px, py, 7, 8));
    }
    for (let i = 0; i < 6; i++) {
      const x = -w / 2 + 10 + step * (i + 0.5);
      for (const dx of [-13, 0, 13]) {
        for (const s of [-1, 1]) cut.hole(path, x + dx, s * (B - 12), 3);
      }
    }
    for (const s of [-1, 1]) {
      cut.diamond(path, s * (R - 10), 0, 4, 9);
      for (const t of [-1, 1]) cut.diamond(path, s * (R - 14), t * (B - 18), 6, 8);
    }
  }
  return path;
}

/**
 * Dibuja la tecla centrada en el lienzo. Sin `paper` deja el papel transparente
 * (plantilla exportada); con `paper` la pinta completa para la vista previa.
 */
function drawKeyArt(
  ctx: Ctx,
  kind: KeyArtKind,
  pressed: boolean,
  paper: string | null
): void {
  const { width, height } = ctx.canvas;
  const [w, h] = SHEETS[kind].paper;
  ctx.fillStyle = BLACK;
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.translate(width / 2, height / 2);
  const sheet = sheetPath(kind);
  if (paper) {
    ctx.fillStyle = paper;
    ctx.fill(sheet);
  } else {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fill(sheet);
    ctx.globalCompositeOperation = 'source-over';
  }
  const shade = pressed ? CENTER_PRESSED : PAPER_SHADE;
  if (kind === 'tecla') {
    ctx.fillStyle = `rgba(0, 0, 0, ${shade})`;
    ctx.fill(centerPanel(0, 0, 34, 39, 2.8));
  } else if (kind === 'mod') {
    // Más amplio que en las letras: «?123» ocupa toda la hoja y Gboard baja la coma.
    ctx.save();
    ctx.clip(scallopedSheet(0, 0, MOD_SHEET, h));
    ctx.fillStyle = `rgba(0, 0, 0, ${shade})`;
    ctx.fill(centerPanel(0, 0, 53, 44.5, 3.2));
    ctx.restore();
  } else if (pressed) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fill(sheet);
  }
  ctx.fillStyle = BLACK;
  ctx.fill(cutouts(kind, w, h));
  ctx.restore();
}

function createCanvas(w: number, h: number): [HTMLCanvasElement, Ctx | null] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return [canvas, canvas.getContext('2d')];
}

export function keyArtFileName(kind: KeyArtKind, pressed: boolean): string {
  return `${kind}${pressed ? '_p' : ''}.png`;
}

export const KEY_ART_FILES = KEY_ART_KINDS.flatMap((kind) => [
  keyArtFileName(kind, false),
  keyArtFileName(kind, true),
]);

/** Las ocho imágenes que acompañan a bg_texture.png en el .zip. */
export function renderKeyArtFiles(
  config: ThemeConfig
): Array<{ name: string; canvas: HTMLCanvasElement }> {
  const mech = getMech(config);
  if (mech) {
    return KEY_ART_KINDS.flatMap((kind) =>
      [false, true].map((pressed) => ({
        name: keyArtFileName(kind, pressed),
        canvas: renderMechKeyFile(mech, kind, pressed),
      }))
    );
  }
  const art = getKeyArt(config.texture);
  if (art && isCraft(art.id)) {
    return KEY_ART_KINDS.flatMap((kind) =>
      [false, true].map((pressed) => ({
        name: keyArtFileName(kind, pressed),
        canvas: renderCraftKey(config.colors, art, kind, pressed, renderBackdrop(art)),
      }))
    );
  }
  return KEY_ART_KINDS.flatMap((kind) =>
    [false, true].map((pressed) => {
      const [canvas, ctx] = createCanvas(...SHEETS[kind].image);
      // Enter es sólido: su color no depende de la fila en que caiga.
      const paper = kind === 'enter' ? normalizeHex6(config.colors.color_accent.hex) : null;
      if (ctx) drawKeyArt(ctx, kind, pressed, paper);
      return { name: keyArtFileName(kind, pressed), canvas };
    })
  );
}

const previewCache = new Map<string, HTMLCanvasElement>();

function cachedPreview(id: string, render: () => HTMLCanvasElement): HTMLCanvasElement {
  const cached = previewCache.get(id);
  if (cached) return cached;
  const canvas = render();
  if (previewCache.size > 200) previewCache.clear();
  previewCache.set(id, canvas);
  return canvas;
}

/** El fondo completo, para recortar de él en las vistas previas. */
function renderBackdrop(art: ThemePatternConfig): HTMLCanvasElement {
  return cachedPreview(`fondo ${art.id} ${art.colors.join()}`, () => {
    const [canvas, ctx] = createCanvas(PATTERN_SIZE, PATTERN_SIZE);
    if (ctx) drawPattern(ctx, art);
    return canvas;
  });
}

/**
 * Tecla ya coloreada y sin el margen, para las vistas previas, o null si el tema usa
 * teclas normales. `row` cuenta desde la fila de números, que las vistas no muestran.
 */
export function renderKeyArtPreview(
  config: ThemeConfig,
  kind: KeyArtPreviewKind,
  row: number,
  pressed = false
): HTMLCanvasElement | null {
  const art = getKeyArt(config.texture);
  if (!art) return null;
  const mech = getMech(config);
  if (mech) {
    const color =
      kind === 'tecla'
        ? pressed
          ? mech.hundida
          : mech.letra
        : kind === 'espacio' || kind === 'enter'
          ? mech[kind]
          : mech.mod;
    return cachedPreview(
      `mecanico ${kind} ${pressed} ${color} ${mech.tinta} ${mech.huecos} ${mech.luces.join()}`,
      () => renderMechKeyPreview(mech, kind, pressed)
    );
  }
  if (isCraft(art.id)) {
    const { color_key_bg, color_key_pressed, color_key_action, color_accent, color_base_bg } =
      config.colors;
    const colors = [color_key_bg, color_key_pressed, color_key_action, color_accent, color_base_bg]
      .map((token) => token.hex)
      .concat(art.colors)
      .join();
    return cachedPreview(`${art.id} ${kind} ${row} ${pressed} ${colors}`, () =>
      renderCraftPreview(config.colors, art, kind, row, pressed, () => renderBackdrop(art))
    );
  }
  // La coma y el punto enseñan la hoja central, igual a una tecla de letras.
  const shape: KeyArtKind = kind === 'coma' ? 'tecla' : kind;
  const paper = normalizeHex6(
    shape === 'enter' ? config.colors.color_accent.hex : art.colors[row % art.colors.length]
  );
  return cachedPreview(`${shape} ${paper} ${pressed}`, () => {
    const [w, h] = SHEETS[shape].paper;
    const [canvas, ctx] = createCanvas(w + 2, h + 2);
    if (ctx) drawKeyArt(ctx, shape, pressed, paper);
    return canvas;
  });
}

const urlCache = new WeakMap<HTMLCanvasElement, string>();

function toCachedUrl(canvas: HTMLCanvasElement): string {
  let url = urlCache.get(canvas);
  if (!url) {
    url = canvas.toDataURL('image/png');
    urlCache.set(canvas, url);
  }
  return url;
}

/** Color liso de la barra de navegación: el de la guirnalda o el de la carcasa. */
export function getKeyArtNavColor(config: ThemeConfig): string {
  const mech = getMech(config);
  if (mech) return mech.carcasa;
  const art = config.texture.pattern!;
  return isCraft(art.id) ? craftNavColor(art) : shadedPaper(art.colors[2]);
}

/** Fondo detrás de las teclas en las vistas previas, o null si es el del tema. */
export function getKeyArtBackdrop(config: ThemeConfig): string | null {
  const mech = getMech(config);
  if (!mech) return null;
  const { carcasa, huecos } = mech;
  return `linear-gradient(90deg, ${carcasa} 4px, ${huecos} 4px calc(100% - 4px), ${carcasa} calc(100% - 4px))`;
}

/** La barra de sugerencias dibujada (guirnalda o teclas), para las vistas previas. */
export function renderGarlandPreview(config: ThemeConfig): HTMLCanvasElement | null {
  const art = getKeyArt(config.texture);
  if (!art) return null;
  const mech = getMech(config);
  if (mech) {
    const { huecos, carcasa, barra, botones, luces } = mech;
    return cachedPreview(`barra ${[huecos, carcasa, barra, botones, ...luces].join()}`, () =>
      renderMechBar(mech)
    );
  }
  return cachedPreview(`guirnalda ${art.id} ${art.colors.join()}`, () => {
    const height = GARLAND.bottom - GARLAND.top;
    const [canvas, ctx] = createCanvas(PATTERN_SIZE, height);
    ctx?.drawImage(renderBackdrop(art), 0, -GARLAND.top);
    return canvas;
  });
}

export function getGarlandStyle(config: ThemeConfig): CSSProperties | null {
  const garland = renderGarlandPreview(config);
  return garland
    ? {
        backgroundImage: `url(${toCachedUrl(garland)})`,
        backgroundSize: '100% 100%',
      }
    : null;
}

/** Resplandor de la tecla en las vistas previas, o null si no lleva luz. */
export function getKeyArtGlow(config: ThemeConfig, kind: KeyArtPreviewKind): string | null {
  const mech = getMech(config);
  return mech ? mechGlow(mech, kind) : null;
}

/** Color del rótulo, o null si es el de las letras. `row` 4 es la de ?123. */
export function getKeyArtInk(
  config: ThemeConfig,
  kind: KeyArtPreviewKind,
  row: number
): string | null {
  const mech = getMech(config);
  if (!mech) return null;
  if (kind === 'enter') return mech.flechaEnter;
  // ?123 lleva el color de las letras; Gboard no deja darle otro.
  return kind === 'coma' || (kind === 'mod' && row === 3) ? mechShiftInk(mech) : null;
}

/** Fondo CSS de una tecla en las vistas previas, o null si el tema usa teclas normales. */
export function getKeyArtStyle(
  config: ThemeConfig,
  kind: KeyArtPreviewKind,
  row: number,
  pressed = false
): CSSProperties | null {
  const canvas = renderKeyArtPreview(config, kind, row, pressed);
  if (!canvas) return null;
  const ink = getKeyArtInk(config, kind, row);
  const glow = getKeyArtGlow(config, kind);
  return {
    ...(ink ? { color: ink } : {}),
    ...(glow ? { boxShadow: `0 0 5px ${glow}` } : {}),
    backgroundColor: 'transparent',
    backgroundImage: `url(${toCachedUrl(canvas)})`,
    backgroundSize: '100% 100%',
    borderRadius: 0,
    border: 'none',
  };
}

/**
 * Reglas para style_sheet_md2_border.css. Las teclas quedan sin color ni esquinas
 * propias para que se vea la franja de atrás solo donde la plantilla lo permite.
 */
export function keyArtCss(config: ThemeConfig): string[] {
  const mech = getMech(config);
  if (mech) return mechKeyCss(mech);
  const clear = [
    '  background_color: #00000000;',
    '  background_corner_radius: 0;',
    '  edge_width: 0;',
    '  padding_ratio_left: 0;',
    '  padding_ratio_top: 0;',
    '  padding_ratio_right: 0;',
    '  padding_ratio_bottom: 0;',
  ];
  const craft = isCraft(config.texture.pattern!.id);
  const rule = (kind: KeyArtKind, pressed: boolean) => [
    `${selectors[kind].map((s) => (pressed ? `${s}:pressed` : s)).join(',\n')} {`,
    ...clear,
    `  background_image_ref: "${keyArtFileName(kind, pressed)}";`,
    ...(kind === 'tecla' || (kind === 'mod' && craft)
      ? []
      : ['  background_image_scale_mode: fill_horizontal|fill_vertical;']),
    '}',
  ];
  const selectors: Record<KeyArtKind, string[]> = {
    tecla: ['.keytop'],
    mod: ['.keytop.dark'],
    espacio: ['.keytop.for-space-bar'],
    enter: ['.keytop.for-action-key', '.keytop.for-action-key.for-action-default-key'],
  };
  // Comparten .keytop pero no son teclas del teclado: siguen sin imagen.
  const others = [
    '.keytop.for-candidate-key',
    '.keytop.for-dashboard-key',
    '.keytop.for-category-key',
    '.keytop.for-prime-header-tab',
    '.keytop.for-candidates-expansion-key',
    '.keytop.for-numpad-big-panel-holder',
  ];
  // Enter va dentro de otra .keytop, más alta, que enseñaría la imagen de las letras.
  const enterHolder = !craft ? [] : [
    '.keytop.pill-shaped,',
    '.keytop.pill-shaped:pressed {',
    '  background_image_ref: "";',
    '}',
  ];
  // La columna + - * / del teclado numérico va dentro de otra .keytop.dark.
  const scrollHolder = ['.keytop', '.keytop.dark'].flatMap((key) =>
    ['.for-scrollable-key-holder', '.for-scrollable-key-holder.for-numpad'].flatMap((holder) => [
      `${key}${holder}`,
      `${key}${holder}:pressed`,
    ])
  );
  return [
    '/* begin of key artwork */',
    ...KEY_ART_KINDS.flatMap((kind) => [
      ...rule(kind, false),
      ...rule(kind, true),
      ...(kind === 'tecla' ? enterHolder : []),
    ]),
    `${[...others, ...others.slice(0, 3).map((s) => `${s}:pressed`), ...scrollHolder].join(',\n')} {`,
    '  background_image_ref: "";',
    '}',
    '/* end of key artwork */',
  ];
}
