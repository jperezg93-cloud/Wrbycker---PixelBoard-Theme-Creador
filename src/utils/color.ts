import { ColorToken } from '../types/theme';

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function normalizeHex6(input: string, fallback = '#000000'): string {
  const cleaned = input.trim().replace(/^#/, '').toUpperCase();
  if (/^[0-9A-F]{3}$/.test(cleaned)) {
    return (
      '#' +
      cleaned
        .split('')
        .map((c) => c + c)
        .join('')
    );
  }
  if (/^[0-9A-F]{6}$/.test(cleaned)) {
    return '#' + cleaned;
  }
  if (/^[0-9A-F]{8}$/.test(cleaned)) {
    return '#' + cleaned.slice(2);
  }
  return fallback.toUpperCase();
}

export function alphaPercentToHex(alphaPercent: number): string {
  const a = Math.round((clamp(alphaPercent, 0, 100) / 100) * 255);
  return a.toString(16).padStart(2, '0').toUpperCase();
}

export function hexAlphaToPercent(alphaHex: string): number {
  const val = parseInt(alphaHex, 16);
  if (Number.isNaN(val)) return 100;
  return Math.round((clamp(val, 0, 255) / 255) * 100);
}

/**
 * Formats a ColorToken strictly as 8-digit uppercase ARGB (#AARRGGBB).
 */
export function tokenToARGB(token: ColorToken): string {
  const hex6 = normalizeHex6(token.hex, '#000000').slice(1);
  const aa = alphaPercentToHex(token.alpha);
  return `#${aa}${hex6}`;
}

/**
 * Formats a ColorToken for Gboard / PixelBoard Rboard v3 stylesheets:
 * literal #RRGGBB when opaque (100%) and #AARRGGBB when translucent (<100%).
 */
export function tokenToGboardHex(token: ColorToken): string {
  const hex6 = normalizeHex6(token.hex, '#000000');
  if (clamp(Math.round(token.alpha), 0, 100) >= 100) {
    return hex6;
  }
  const aa = alphaPercentToHex(token.alpha);
  return `#${aa}${hex6.slice(1)}`;
}

export function argbToToken(argb: string): ColorToken | null {
  const cleaned = argb.trim().replace(/^#/, '').toUpperCase();
  if (/^[0-9A-F]{8}$/.test(cleaned)) {
    return {
      alpha: hexAlphaToPercent(cleaned.slice(0, 2)),
      hex: '#' + cleaned.slice(2),
    };
  }
  if (/^[0-9A-F]{6}$/.test(cleaned)) {
    return {
      alpha: 100,
      hex: '#' + cleaned,
    };
  }
  return null;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const h = normalizeHex6(hex, '#000000').slice(1);
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
  };
}

export function tokenToCssRgba(token: ColorToken): string {
  const { r, g, b } = hexToRgb(token.hex);
  const a = +(clamp(token.alpha, 0, 100) / 100).toFixed(3);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

export function compositeTokenOverBg(
  fg: ColorToken,
  bgHex: string
): { r: number; g: number; b: number } {
  const fgRgb = hexToRgb(fg.hex);
  const bgRgb = hexToRgb(bgHex);
  const a = clamp(fg.alpha, 0, 100) / 100;
  return {
    r: Math.round(fgRgb.r * a + bgRgb.r * (1 - a)),
    g: Math.round(fgRgb.g * a + bgRgb.g * (1 - a)),
    b: Math.round(fgRgb.b * a + bgRgb.b * (1 - a)),
  };
}

function relativeLuminance(rgb: { r: number; g: number; b: number }): number {
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(rgb.r) + 0.7152 * toLinear(rgb.g) + 0.0722 * toLinear(rgb.b);
}

export function getContrastRatio(
  rgb1: { r: number; g: number; b: number },
  rgb2: { r: number; g: number; b: number }
): number {
  const l1 = relativeLuminance(rgb1);
  const l2 = relativeLuminance(rgb2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function makeToken(hex: string, alpha: number): ColorToken {
  return {
    hex: normalizeHex6(hex),
    alpha: clamp(Math.round(alpha), 0, 100),
  };
}

/**
 * Generates a readable accent foreground (dark or light) based on luminance.
 */
export function getReadableOnColor(hex: string): string {
  const bg = hexToRgb(hex);
  const darkRatio = getContrastRatio(hexToRgb('#121216'), bg);
  const lightRatio = getContrastRatio(hexToRgb('#FFFFFF'), bg);
  return darkRatio >= lightRatio ? '#121216' : '#FFFFFF';
}
