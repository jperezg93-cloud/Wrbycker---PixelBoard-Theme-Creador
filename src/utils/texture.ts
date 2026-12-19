import { ThemeTextureConfig } from '../types/theme';
import { clamp, hexToRgb } from './color';

const TEXTURE_WIDTH = 540;
const TEXTURE_HEIGHT = 360;

/**
 * Renders a deterministic vertical gradient + frosted micro-noise + soft vertical sheen
 * onto an HTML5 Canvas so Android gets a frosted look without CSS backdrop-filter.
 */
export function renderBgTextureCanvas(config: ThemeTextureConfig): HTMLCanvasElement {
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

export function generateBgTextureDataUrl(config: ThemeTextureConfig): string {
  const canvas = renderBgTextureCanvas(config);
  return canvas.toDataURL('image/png');
}

export function generateBgTextureBlob(config: ThemeTextureConfig): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const canvas = renderBgTextureCanvas(config);
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('No se pudo generar bg_texture.png'));
      },
      'image/png',
      1.0
    );
  });
}
