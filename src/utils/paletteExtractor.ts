import {
  ThemeConfig,
  ThemePatternConfig,
  ThemeTextureConfig,
} from '../types/theme';
import { clamp, hexToRgb, makeToken } from './color';

function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      case bn:
        h = (rn - gn) / d + 4;
        break;
    }
    h *= 60;
  }

  return { h, s: s * 100, l: l * 100 };
}

function hslToHex(h: number, s: number, l: number): string {
  const sn = clamp(s, 0, 100) / 100;
  const ln = clamp(l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = ln - c / 2;

  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  const hue = ((h % 360) + 360) % 360;

  if (hue < 60) [r1, g1, b1] = [c, x, 0];
  else if (hue < 120) [r1, g1, b1] = [x, c, 0];
  else if (hue < 180) [r1, g1, b1] = [0, c, x];
  else if (hue < 240) [r1, g1, b1] = [0, x, c];
  else if (hue < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];

  const toHex = (v: number) =>
    clamp(Math.round((v + m) * 255), 0, 255)
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();

  return `#${toHex(r1)}${toHex(g1)}${toHex(b1)}`;
}

/** Tiñe el dibujo con el matiz nuevo y conserva la luz de cada trazo. */
function tintPattern(
  pattern: ThemePatternConfig | undefined,
  hue: number
): Pick<ThemeTextureConfig, 'pattern'> {
  if (!pattern) return {};
  return {
    pattern: {
      ...pattern,
      colors: pattern.colors.map((hex) => {
        const { r, g, b } = hexToRgb(hex);
        const { s, l } = rgbToHsl(r, g, b);
        return hslToHex(hue, s, l);
      }),
    },
  };
}

/**
 * Generates a full, WCAG-legible 11-token Material You / PixelBoard theme from a single seed hex color.
 */
export function buildThemeFromSeed(
  seedHex: string,
  options: {
    light: boolean;
    translucent: boolean;
    baseConfig: ThemeConfig;
    suggestedName?: string;
  }
): ThemeConfig {
  const { r, g, b } = hexToRgb(seedHex);
  const { h, s } = rgbToHsl(r, g, b);
  const neutralSat = clamp(s * 0.28, 6, 22);
  const accentSat = clamp(Math.max(s, 58), 52, 88);

  if (options.light) {
    const baseHex = hslToHex(h, neutralSat, 93);
    const barHex = hslToHex(h, neutralSat, 96);
    const keyHex = '#FFFFFF';
    const pressedHex = hslToHex(h, neutralSat + 10, 82);
    const actionHex = hslToHex(h, neutralSat + 6, 86);
    const accentHex = hslToHex(h, accentSat, 44);
    const textHex = hslToHex(h, clamp(neutralSat, 8, 20), 12);
    const textSecHex = hslToHex(h, clamp(neutralSat, 8, 22), 34);
    const borderHex = hslToHex(h, clamp(neutralSat + 10, 12, 32), 20);

    return {
      ...options.baseConfig,
      name: options.suggestedName || options.baseConfig.name,
      is_light_theme: true,
      prefer_key_border: true,
      colors: {
        color_base_bg: makeToken(baseHex, options.translucent ? 76 : 100),
        color_bar_bg: makeToken(baseHex, options.translucent ? 76 : 100),
        color_key_bg: makeToken(keyHex, options.translucent ? 86 : 100),
        color_key_pressed: makeToken(pressedHex, options.translucent ? 88 : 100),
        color_key_action: makeToken(actionHex, options.translucent ? 82 : 100),
        color_accent: makeToken(accentHex, 100),
        color_popup_bg: makeToken('#FFFFFF', 100),
        color_panel_bg: makeToken(barHex, options.translucent ? 92 : 100),
        color_text: makeToken(textHex, 100),
        color_text_sec: makeToken(textSecHex, 100),
        color_border: makeToken(borderHex, options.translucent ? 18 : 100),
      },
      texture: {
        ...options.baseConfig.texture,
        ...tintPattern(options.baseConfig.texture.pattern, h),
        topColor: hslToHex(h, neutralSat + 8, 97),
        bottomColor: hslToHex(h, neutralSat + 12, 86),
      },
    };
  }

  // Dark palette
  const baseHex = hslToHex(h, neutralSat, 8);
  const barHex = hslToHex(h, neutralSat, 11);
  const keyHex = hslToHex(h, neutralSat + 4, 17);
  const pressedHex = hslToHex(h, neutralSat + 14, 27);
  const actionHex = hslToHex(h, neutralSat + 6, 13);
  const accentHex = hslToHex(h, accentSat, 62);
  const popupHex = hslToHex(h, neutralSat + 8, 16);
  const panelHex = hslToHex(h, neutralSat, 9);
  const textHex = hslToHex(h, 12, 97);
  const textSecHex = hslToHex(h, clamp(accentSat * 0.45, 16, 48), 78);
  const borderHex = hslToHex(h, clamp(accentSat * 0.5, 16, 55), 32);

  return {
    ...options.baseConfig,
    name: options.suggestedName || options.baseConfig.name,
    is_light_theme: false,
    prefer_key_border: options.translucent ? true : options.baseConfig.prefer_key_border,
    colors: {
      color_base_bg: makeToken(baseHex, options.translucent ? 68 : 100),
      color_bar_bg: makeToken(baseHex, options.translucent ? 68 : 100),
      color_key_bg: makeToken(keyHex, options.translucent ? 58 : 100),
      color_key_pressed: makeToken(pressedHex, options.translucent ? 78 : 100),
      color_key_action: makeToken(actionHex, options.translucent ? 70 : 100),
      color_accent: makeToken(accentHex, 100),
      color_popup_bg: makeToken(popupHex, options.translucent ? 96 : 100),
      color_panel_bg: makeToken(panelHex, options.translucent ? 88 : 100),
      color_text: makeToken(textHex, 100),
      color_text_sec: makeToken(textSecHex, 100),
      color_border: makeToken(borderHex, options.translucent ? 28 : 100),
    },
    texture: {
      ...options.baseConfig.texture,
      ...tintPattern(options.baseConfig.texture.pattern, h),
      topColor: hslToHex(h, neutralSat + 16, 22),
      bottomColor: hslToHex(h, neutralSat + 6, 7),
    },
  };
}

/**
 * Samples an image URL on a small offscreen canvas to extract its most expressive accent color.
 */
export function extractDominantHexFromImage(imageUrl: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const size = 48;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve('#7C3AED');
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        // Find weighted vibrant color bucket across 24 hue bins
        const bins: Array<{ r: number; g: number; b: number; weight: number }> =
          Array.from({ length: 24 }, () => ({ r: 0, g: 0, b: 0, weight: 0 }));

        let sumR = 0;
        let sumG = 0;
        let sumB = 0;
        let count = 0;

        for (let i = 0; i < data.length; i += 4) {
          const a = data[i + 3];
          if (a < 128) continue;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          sumR += r;
          sumG += g;
          sumB += b;
          count++;

          const { h, s, l } = rgbToHsl(r, g, b);
          // Favor mid-lightness saturated pixels for accents
          if (s > 18 && l > 14 && l < 86) {
            const binIdx = Math.floor(h / 15) % 24;
            const w = (s / 100) * (1 - Math.abs(l - 50) / 55);
            bins[binIdx].r += r * w;
            bins[binIdx].g += g * w;
            bins[binIdx].b += b * w;
            bins[binIdx].weight += w;
          }
        }

        let best = bins[0];
        for (const bin of bins) {
          if (bin.weight > best.weight) best = bin;
        }

        let outR = count > 0 ? Math.round(sumR / count) : 124;
        let outG = count > 0 ? Math.round(sumG / count) : 58;
        let outB = count > 0 ? Math.round(sumB / count) : 237;

        if (best.weight > 0.5) {
          outR = Math.round(best.r / best.weight);
          outG = Math.round(best.g / best.weight);
          outB = Math.round(best.b / best.weight);
        }

        const hex =
          '#' +
          [outR, outG, outB]
            .map((v) => clamp(v, 0, 255).toString(16).padStart(2, '0'))
            .join('')
            .toUpperCase();
        resolve(hex);
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error('No se pudo leer la imagen'));
    img.src = imageUrl;
  });
}
