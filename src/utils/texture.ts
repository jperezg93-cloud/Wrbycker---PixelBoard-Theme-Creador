import { ThemeColors, ThemeConfig, ThemeTextureConfig } from '../types/theme';
import { clamp, getContrastRatio, getReadableOnColor, hexToRgb } from './color';
import { isCraft } from './craftKey';
import { drawMechBackdrop, getMechPalette } from './mechKey';
import { PATTERN_SIZE, drawPattern, isKnownPattern } from './patterns';

const FROSTED_WIDTH = 540;
const FROSTED_HEIGHT = 360;
// Resolución del dibujo en pantalla; el archivo exportado usa PATTERN_SIZE.
const PATTERN_PREVIEW_SIZE = 720;

export function hasActivePattern(config: ThemeTextureConfig): boolean {
  return config.enabled && isKnownPattern(config.pattern);
}

/** Fondo de las sugerencias y color de texto que se lee encima. */
export interface PatternHeader {
  ground: string;
  text: string;
  /** Colores del tema, para los dibujos que dependen de ellos. */
  colors: ThemeColors;
}

/**
 * Con un dibujo no hay barra pintada: el color de la barra superior es el tono
 * al que se acerca el dibujo detrás de las sugerencias. El texto sale de las
 * letras del tema, o del color de sus teclas cuando el fondo es el contrario.
 */
export function getPatternHeader(config: ThemeConfig): PatternHeader | undefined {
  if (!hasActivePattern(config.texture)) return undefined;
  const c = config.colors;
  const ground = c.color_bar_bg.hex;
  const over = (hex: string) => getContrastRatio(hexToRgb(hex), hexToRgb(ground));
  if (over(c.color_text.hex) >= 4.5) return { ground, text: c.color_text.hex, colors: c };
  if (over(c.color_key_bg.hex) >= 6) return { ground, text: c.color_key_bg.hex, colors: c };
  return { ground, text: getReadableOnColor(ground), colors: c };
}

// Alto de la zona de sugerencias en el dibujo, medido en un Moto G85 (Gboard a
// 1080 px): termina en 415 con fila de números y en 535 sin ella.
const HEADER_STOPS: Array<[number, number]> = [
  [0, 4.6],
  [425, 4.6],
  [540, 3],
  [660, 1],
];

function headerContrastAt(y: number): number {
  for (let i = 1; i < HEADER_STOPS.length; i++) {
    const [y0, c0] = HEADER_STOPS[i - 1];
    const [y1, c1] = HEADER_STOPS[i];
    if (y <= y1) return c0 + ((c1 - c0) * (y - y0)) / (y1 - y0);
  }
  return 1;
}

/**
 * Acerca al tono de fondo solo los píxeles que taparían las sugerencias, lo
 * justo para que el texto se lea, y se desvanece hacia abajo sin dejar borde.
 */
function softenHeader(
  ctx: CanvasRenderingContext2D,
  size: number,
  header: PatternHeader,
  inks: string[]
): void {
  const text = hexToRgb(header.text);
  const ground = hexToRgb(header.ground);
  const need = headerContrastAt(0);
  if (inks.every((ink) => getContrastRatio(text, hexToRgb(ink)) >= need)) return;

  const scale = size / PATTERN_SIZE;
  const rows = Math.ceil(HEADER_STOPS[HEADER_STOPS.length - 1][0] * scale);
  const img = ctx.getImageData(0, 0, size, rows);
  const px = img.data;
  const cache = new Map<number, number>();
  for (let y = 0; y < rows; y++) {
    const step = Math.round(headerContrastAt(y / scale) * 20);
    const target = step / 20;
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const r = px[i];
      const g = px[i + 1];
      const b = px[i + 2];
      const key = step * 0x1000000 + ((r << 16) | (g << 8) | b);
      let mix = cache.get(key) ?? -1;
      if (mix < 0) {
        const at = (t: number) =>
          getContrastRatio(text, {
            r: r + (ground.r - r) * t,
            g: g + (ground.g - g) * t,
            b: b + (ground.b - b) * t,
          });
        mix = 0;
        if (at(0) < target) {
          let low = 0;
          mix = 1;
          for (let k = 0; k < 7; k++) {
            const mid = (low + mix) / 2;
            if (at(mid) >= target) mix = mid;
            else low = mid;
          }
        }
        cache.set(key, mix);
      }
      if (mix > 0) {
        px[i] = Math.round(r + (ground.r - r) * mix);
        px[i + 1] = Math.round(g + (ground.g - g) * mix);
        px[i + 2] = Math.round(b + (ground.b - b) * mix);
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

/**
 * Renders a deterministic vertical gradient + frosted micro-noise + soft vertical sheen
 * onto an HTML5 Canvas so Android gets a frosted look without CSS backdrop-filter.
 * Con un dibujo, el lienzo es cuadrado para cubrir el teclado entero: Gboard lo
 * ajusta al ancho y lo alinea abajo.
 */
export function renderBgTextureCanvas(
  config: ThemeTextureConfig,
  patternSize = PATTERN_SIZE,
  header?: PatternHeader
): HTMLCanvasElement {
  const pattern = isKnownPattern(config.pattern) ? config.pattern : null;
  const TEXTURE_WIDTH = pattern ? patternSize : FROSTED_WIDTH;
  const TEXTURE_HEIGHT = pattern ? patternSize : FROSTED_HEIGHT;
  const canvas = document.createElement('canvas');
  canvas.width = TEXTURE_WIDTH;
  canvas.height = TEXTURE_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const topRgb = hexToRgb(config.topColor);
  const bottomRgb = hexToRgb(config.bottomColor);
  const topA = clamp(config.topAlpha, 0, 100) / 100;
  const bottomA = clamp(config.bottomAlpha, 0, 100) / 100;

  // Base vertical gradient
  const grad = ctx.createLinearGradient(0, 0, 0, TEXTURE_HEIGHT);
  grad.addColorStop(0, `rgba(${topRgb.r}, ${topRgb.g}, ${topRgb.b}, ${topA})`);
  grad.addColorStop(1, `rgba(${bottomRgb.r}, ${bottomRgb.g}, ${bottomRgb.b}, ${bottomA})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, TEXTURE_WIDTH, TEXTURE_HEIGHT);

  if (pattern) {
    drawPattern(ctx, pattern);
    if (pattern.id === 'mecanico') {
      if (header) {
        ctx.save();
        ctx.scale(patternSize / PATTERN_SIZE, patternSize / PATTERN_SIZE);
        // Una muestra por píxel basta en pantalla y no frena el editor.
        const samples = patternSize === PATTERN_SIZE ? 2 : 1;
        drawMechBackdrop(ctx, getMechPalette(header.colors, pattern), samples);
        ctx.restore();
      }
      // Papel picado y las artesanías ya dibujan su barra de sugerencias.
    } else if (header && pattern.id !== 'papelpicado' && !isCraft(pattern.id)) {
      softenHeader(ctx, TEXTURE_WIDTH, header, [config.topColor, ...pattern.colors]);
    }
  }

  // Subtle top glass sheen highlight
  if (config.sheenIntensity > 0) {
    const sheenAlpha = (clamp(config.sheenIntensity, 0, 100) / 100) * 0.16;
    const sheen = ctx.createLinearGradient(0, 0, 0, TEXTURE_HEIGHT * 0.35);
    sheen.addColorStop(0, `rgba(255, 255, 255, ${sheenAlpha})`);
    sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, TEXTURE_WIDTH, TEXTURE_HEIGHT * 0.35);

    // Subtle diagonal ambient shimmer
    const ambient = ctx.createRadialGradient(
      TEXTURE_WIDTH * 0.22,
      TEXTURE_HEIGHT * 0.12,
      10,
      TEXTURE_WIDTH * 0.22,
      TEXTURE_HEIGHT * 0.12,
      TEXTURE_WIDTH * 0.65
    );
    ambient.addColorStop(0, `rgba(255, 255, 255, ${sheenAlpha * 0.5})`);
    ambient.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = ambient;
    ctx.fillRect(0, 0, TEXTURE_WIDTH, TEXTURE_HEIGHT);
  }

  // Deterministic micro-noise grain (LCG PRNG for stable exports)
  if (config.noiseIntensity > 0) {
    const imgData = ctx.getImageData(0, 0, TEXTURE_WIDTH, TEXTURE_HEIGHT);
    const data = imgData.data;
    const strength = (clamp(config.noiseIntensity, 0, 100) / 100) * 28;
    let seed = 133742;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let i = 0; i < data.length; i += 4) {
      const grain = (rand() - 0.5) * 2 * strength;
      data[i] = clamp(Math.round(data[i] + grain), 0, 255);
      data[i + 1] = clamp(Math.round(data[i + 1] + grain), 0, 255);
      data[i + 2] = clamp(Math.round(data[i + 2] + grain), 0, 255);
    }
    ctx.putImageData(imgData, 0, 0);
  }

  return canvas;
}

export function generateBgTextureDataUrl(
  config: ThemeTextureConfig,
  patternSize = PATTERN_PREVIEW_SIZE,
  header?: PatternHeader
): string {
  const canvas = renderBgTextureCanvas(config, patternSize, header);
  return canvas.toDataURL('image/png');
}

export function canvasToPngBlob(
  canvas: HTMLCanvasElement,
  name: string
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error(`No se pudo generar ${name}`));
      },
      'image/png',
      1.0
    );
  });
}

export function generateBgTextureBlob(
  config: ThemeTextureConfig,
  header?: PatternHeader
): Promise<Blob> {
  return canvasToPngBlob(
    renderBgTextureCanvas(config, PATTERN_SIZE, header),
    'bg_texture.png'
  );
}

/** Colocación CSS equivalente a la de Gboard: a lo ancho y alineada abajo. */
export function getTextureCssPlacement(config: ThemeTextureConfig): {
  backgroundSize: string;
  backgroundPosition: string;
} {
  return hasActivePattern(config)
    ? { backgroundSize: '100% auto', backgroundPosition: 'bottom' }
    : { backgroundSize: 'cover', backgroundPosition: 'center' };
}
