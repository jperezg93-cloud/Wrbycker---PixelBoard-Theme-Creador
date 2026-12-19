import { ThemeConfig } from '../types/theme';

const HASH_PREFIX = '#theme=';

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(encoded: string): string {
  const padded =
    encoded.replace(/-/g, '+').replace(/_/g, '/') +
    '==='.slice((encoded.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function buildShareableThemeUrl(config: ThemeConfig): string {
  const payload = JSON.stringify(config);
  const encoded = toBase64Url(payload);
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}${HASH_PREFIX}${encoded}`;
}

export function readSharedThemeFromUrl(): ThemeConfig | null {
  try {
    const hash = window.location.hash;
    if (!hash || !hash.startsWith(HASH_PREFIX)) return null;
    const encoded = hash.slice(HASH_PREFIX.length);
    if (!encoded) return null;
    const json = fromBase64Url(encoded);
    const parsed = JSON.parse(json) as ThemeConfig;
    if (
      parsed &&
      typeof parsed.name === 'string' &&
      parsed.colors &&
      parsed.colors.color_base_bg &&
      parsed.texture
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}
