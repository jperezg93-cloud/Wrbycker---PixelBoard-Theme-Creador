import type { CSSProperties } from 'react';
import { ThemeConfig, ThemePatternConfig, ThemeTextureConfig } from '../types/theme';
import { normalizeHex6 } from './color';
import {
  GARLAND,
  PAPER_SHADE,
  PATTERN_SIZE,
  drawPattern,
  isKnownPattern,
  scallopedSheet,
  shadedPaper,
} from './patterns';

/**
 * Teclas con forma propia (Serie Mexicana). Cada tecla exporta una plantilla:
 * negra por fuera, calada en los huecos y transparente donde hay papel. El color
 * llega del bg_texture.png, que lleva una franja por fila, porque el CSS de
 * Gboard no distingue filas. Así la forma sigue a la tecla real en ?123.
 */
type Ctx = CanvasRenderingContext2D;
export type KeyArtKind = 'tecla' | 'mod' | 'espacio' | 'enter';

const BLACK = '#000000';
const CENTER_PRESSED = 0.86;

interface Sheet {
  /** Imagen exportada, en px de un Moto G85 (1080 de ancho). */
  image: [number, number];
  /** Hoja de papel centrada en la imagen. */
  paper: [number, number];
}

/**
 * Gboard escala la imagen hasta cubrir la tecla y recorta lo que sobra. Letras y
 * espacio son más altas que cualquier tecla: siempre se ajustan al ancho y el
 * papel no cambia de tamaño. `mod` sirve a Shift, borrar y ?123 (151 px) y a la
 * coma y el punto (102 px); con 140 de alto conserva el dentado en todas.
 * Los lados de la coma y el punto los termina el fondo (ver papelpicado).
 */
const SHEETS: Record<KeyArtKind, Sheet> = {
  tecla: { image: [102, 216], paper: [92, 108] },
  mod: { image: [153, 140], paper: [120, 108] },
  espacio: { image: [408, 216], paper: [396, 108] },
  enter: { image: [153, 133], paper: [142, 110] },
};

const KEY_ART_KINDS = Object.keys(SHEETS) as KeyArtKind[];

export function getKeyArt(texture: ThemeTextureConfig): ThemePatternConfig | null {
  const { enabled, pattern } = texture;
  return enabled && isKnownPattern(pattern) && pattern.id === 'papelpicado'
    ? pattern
    : null;
}

function diamond(path: Path2D, x: number, y: number, rx: number, ry: number): void {
  path.moveTo(x, y - ry);
  path.lineTo(x + rx, y);
  path.lineTo(x, y + ry);
  path.lineTo(x - rx, y);
  path.closePath();
}

function dot(path: Path2D, x: number, y: number, r: number): void {
  path.moveTo(x + r, y);
  path.arc(x, y, r, 0, Math.PI * 2);
}

function flower(path: Path2D, x: number, y: number, r: number): void {
  dot(path, x, y, r * 0.2);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const d = r * 0.66;
    const px = x + Math.cos(a) * d;
    const py = y + Math.sin(a) * d;
    path.moveTo(px + Math.cos(a) * r * 0.34, py + Math.sin(a) * r * 0.34);
    path.ellipse(px, py, r * 0.34, r * 0.17, a, 0, Math.PI * 2);
  }
}

/** Centro limpio detrás del carácter: una elipse cuadrada. */
function centerPanel(rx: number, ry: number, power: number): Path2D {
  const path = new Path2D();
  const soft = (v: number) => Math.sign(v) * Math.abs(v) ** (2 / power);
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    path.lineTo(rx * soft(Math.cos(a)), ry * soft(Math.sin(a)));
  }
  path.closePath();
  return path;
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
    // `mod` repite la tecla de letras y suma una columna de huecos por lado.
    const [r, b] = kind === 'mod' ? [48, B] : [R, B];
    mirror(r - 13.5, b - 14, (x, y) => diamond(path, x, y, 6.5, 7.5));
    mirror(r - 26, b - 9, (x, y) => dot(path, x, y, 2.8));
    mirror(r - 8.5, b - 28, (x, y) => dot(path, x, y, 2.8));
    mirror(0, b - 9.5, (x, y) => diamond(path, x, y, 8, 4));
    if (kind === 'tecla') mirror(r - 7.5, 0, (x, y) => diamond(path, x, y, 3.2, 8));
    else {
      mirror(R - 9, b - 24, (x, y) => diamond(path, x, y, 5, 8));
      mirror(R - 8, b - 9, (x, y) => dot(path, x, y, 2.8));
    }
  } else if (kind === 'espacio') {
    const step = (w - 20) / 6;
    for (let i = 0; i < 6; i++) flower(path, -w / 2 + 10 + step * (i + 0.5), 0, 25);
    for (let i = 1; i < 6; i++) {
      const x = -w / 2 + 10 + step * i;
      diamond(path, x, 0, 5, 11);
      mirror(x, B - 20, (px, py) => diamond(path, px, py, 7, 8));
    }
    for (let i = 0; i < 6; i++) {
      const x = -w / 2 + 10 + step * (i + 0.5);
      for (const dx of [-13, 0, 13]) {
        for (const s of [-1, 1]) dot(path, x + dx, s * (B - 12), 3);
      }
    }
    for (const s of [-1, 1]) {
      diamond(path, s * (R - 10), 0, 4, 9);
      for (const t of [-1, 1]) diamond(path, s * (R - 14), t * (B - 18), 6, 8);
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
  paper: string | null,
  plate = false
): void {
  const { width, height } = ctx.canvas;
  const [w, h] = SHEETS[kind].paper;
  ctx.fillStyle = BLACK;
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.translate(width / 2, height / 2);
  const sheet = scallopedSheet(0, 0, w, h);
  if (paper) {
    ctx.fillStyle = paper;
    ctx.fill(sheet);
    if (plate) {
      ctx.fillStyle = shadedPaper(paper);
      ctx.beginPath();
      ctx.roundRect(-54, -25, 108, 50, 12);
      ctx.fill();
    }
  } else {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fill(sheet);
    ctx.globalCompositeOperation = 'source-over';
  }
  const shade = pressed ? CENTER_PRESSED : PAPER_SHADE;
  if (kind === 'tecla' || kind === 'mod') {
    ctx.fillStyle = `rgba(0, 0, 0, ${shade})`;
    ctx.fill(centerPanel(kind === 'mod' ? 36 : 34, 39, 2.8));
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

/** Tecla ya coloreada y sin el margen negro, para las vistas previas. */
export function renderKeyArtPreview(
  kind: KeyArtKind,
  paper: string,
  pressed = false,
  plate = false
): HTMLCanvasElement {
  const id = `${kind} ${paper} ${pressed} ${plate}`;
  const cached = previewCache.get(id);
  if (cached) return cached;
  const [w, h] = SHEETS[kind].paper;
  const [canvas, ctx] = createCanvas(w + 2, h + 2);
  if (ctx) drawKeyArt(ctx, kind, pressed, normalizeHex6(paper), plate);
  if (previewCache.size > 200) previewCache.clear();
  previewCache.set(id, canvas);
  return canvas;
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

/** Color liso de la barra de navegación: continúa la guirnalda de arriba. */
export function getKeyArtNavColor(art: ThemePatternConfig): string {
  return shadedPaper(art.colors[2]);
}

/** La guirnalda de la barra de sugerencias, para las vistas previas. */
export function renderGarlandPreview(art: ThemePatternConfig): HTMLCanvasElement {
  const id = `guirnalda ${art.colors.join()}`;
  const cached = previewCache.get(id);
  if (cached) return cached;
  const height = GARLAND.bottom - GARLAND.top;
  const [full, fullCtx] = createCanvas(PATTERN_SIZE, PATTERN_SIZE);
  const [canvas, ctx] = createCanvas(PATTERN_SIZE, height);
  if (fullCtx && ctx) {
    drawPattern(fullCtx, art);
    ctx.drawImage(full, 0, -GARLAND.top);
  }
  previewCache.set(id, canvas);
  return canvas;
}

export function getGarlandStyle(config: ThemeConfig): CSSProperties | null {
  const art = getKeyArt(config.texture);
  return art
    ? {
        backgroundImage: `url(${toCachedUrl(renderGarlandPreview(art))})`,
        backgroundSize: '100% 100%',
      }
    : null;
}

/**
 * Fondo CSS de una tecla en las vistas previas, o null si el tema usa teclas
 * normales. `row` cuenta desde la fila de números, que las vistas no muestran.
 */
export function getKeyArtStyle(
  config: ThemeConfig,
  kind: KeyArtKind,
  row: number,
  pressed = false
): CSSProperties | null {
  const art = getKeyArt(config.texture);
  if (!art) return null;
  const canvas = renderKeyArtPreview(
    kind,
    keyArtPaper(config, art, kind, row),
    pressed,
    kind === 'mod' && row === 4
  );
  return {
    backgroundColor: 'transparent',
    backgroundImage: `url(${toCachedUrl(canvas)})`,
    backgroundSize: '100% 100%',
    borderRadius: 0,
    border: 'none',
  };
}

export function keyArtPaper(
  config: ThemeConfig,
  art: ThemePatternConfig,
  kind: KeyArtKind,
  row: number
): string {
  return kind === 'enter' ? config.colors.color_accent.hex : art.colors[row % art.colors.length];
}

/**
 * Reglas para style_sheet_md2_border.css. Las teclas quedan sin color ni esquinas
 * propias para que se vea la franja de atrás solo donde la plantilla lo permite.
 */
export function keyArtCss(): string[] {
  const clear = [
    '  background_color: #00000000;',
    '  background_corner_radius: 0;',
    '  edge_width: 0;',
    '  padding_ratio_left: 0;',
    '  padding_ratio_top: 0;',
    '  padding_ratio_right: 0;',
    '  padding_ratio_bottom: 0;',
  ];
  const rule = (selectors: string[], file: string) => [
    `${selectors.join(',\n')} {`,
    ...clear,
    `  background_image_ref: "${file}";`,
    '  background_image_scale_mode: fill_horizontal|fill_vertical;',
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
  return [
    '/* begin of key artwork */',
    ...KEY_ART_KINDS.flatMap((kind) => [
      ...rule(selectors[kind], keyArtFileName(kind, false)),
      ...rule(
        selectors[kind].map((s) => `${s}:pressed`),
        keyArtFileName(kind, true)
      ),
    ]),
    `${[...others, ...others.slice(0, 3).map((s) => `${s}:pressed`)].join(',\n')} {`,
    '  background_image_ref: "";',
    '}',
    '/* end of key artwork */',
  ];
}
