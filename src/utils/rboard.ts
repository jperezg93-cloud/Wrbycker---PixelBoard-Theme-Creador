import JSZip from 'jszip';
import {
  AuditCheck,
  ColorFieldMeta,
  KeyShape,
  ManualOverrides,
  SavedTheme,
  ThemeConfig,
} from '../types/theme';
import {
  argbToToken,
  compositeTokenOverBg,
  getContrastRatio,
  getReadableOnColor,
  hexToRgb,
  makeToken,
  tokenToARGB,
} from './color';
import { generateBgTextureBlob } from './texture';

export const MANDATORY_SELECTORS = [
  '.background',
  '.keyboard-base-area',
  '.keyboard-body-area',
  '.candidates-area',
  '.header-area',
  '.strip-area',
  '.key',
  '.key:pressed',
  '.key.spacebar',
  '.key.spacebar:pressed',
  '.key.dark',
  '.key.dark:pressed',
  '.key.action',
  '.popup',
  '.popup-item',
  '.popup-item:pressed',
  '.emoji-picker',
  '.clipboard-area',
  '.label',
  '.icon',
  '.label.secondary',
  '.divider',
] as const;

export const ENHANCED_PIXELBOARD_SELECTORS = [
  '.key.action:pressed',
  '.icon.action',
  '.label.action',
  '.label.spacebar',
  '.gesture-overlay',
  '.header-tab:selected',
  '.emoji-category:selected',
  '.background.for-preview',
] as const;

export const COLOR_FIELDS_META: ColorFieldMeta[] = [
  {
    key: 'color_base_bg',
    label: 'Fondo general del teclado',
    hint: 'Base principal detrás de las filas',
    group: 'Superficies',
  },
  {
    key: 'color_bar_bg',
    label: 'Barra superior de sugerencias',
    hint: 'Herramientas y texto predictivo',
    group: 'Superficies',
  },
  {
    key: 'color_panel_bg',
    label: 'Paneles de Emojis y Portapapeles',
    hint: 'Fondos internos de selectores',
    group: 'Superficies',
  },
  {
    key: 'color_popup_bg',
    label: 'Popup emergente de tecla',
    hint: 'Burbuja al mantener presionada una tecla',
    group: 'Superficies',
  },
  {
    key: 'color_key_bg',
    label: 'Teclas normales',
    hint: 'Letras, números y barra espaciadora',
    group: 'Teclas',
  },
  {
    key: 'color_key_pressed',
    label: 'Teclas al presionar',
    hint: 'Estado activo :pressed al tocar',
    group: 'Teclas',
  },
  {
    key: 'color_key_action',
    label: 'Teclas de función',
    hint: 'Shift, Borrar, ?123 y controles',
    group: 'Teclas',
  },
  {
    key: 'color_accent',
    label: 'Tecla Enter / Acento principal',
    hint: 'Botón de acción y énfasis visual',
    group: 'Teclas',
  },
  {
    key: 'color_text',
    label: 'Texto e iconos principales',
    hint: 'Etiquetas primarias y símbolos',
    group: 'Tipografía y Bordes',
  },
  {
    key: 'color_text_sec',
    label: 'Caracteres secundarios / hints',
    hint: 'Sub-etiquetas numéricas y divisores',
    group: 'Tipografía y Bordes',
  },
  {
    key: 'color_border',
    label: 'Color de bordes',
    hint: 'Aplicado mediante borders.css',
    group: 'Tipografía y Bordes',
  },
];

export function getCornerRadiusDp(shape: KeyShape): {
  key: string;
  action: string;
  popup: string;
} {
  if (shape === 'rectangular') {
    return { key: '2dp', action: '2dp', popup: '3dp' };
  }
  if (shape === 'expressive') {
    return { key: '14dp', action: '22dp', popup: '14dp' };
  }
  return { key: '8dp', action: '10dp', popup: '10dp' };
}

export function sanitizeFileName(name: string): string {
  const clean = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return clean || 'PixelBoard_Theme';
}

export function generateThemeId(uniqueSuffix?: number): string {
  return uniqueSuffix !== undefined
    ? `custom_pb_${Date.now()}_${uniqueSuffix}`
    : `custom_pb_${Date.now()}`;
}

export function generateMetadataJson(
  config: ThemeConfig,
  customId?: string
): string {
  const obj = {
    format_version: 3,
    id: customId || generateThemeId(),
    name: config.name.trim() || 'Mi Tema PixelBoard',
    prefer_key_border: Boolean(config.prefer_key_border),
    lock_key_border: Boolean(config.lock_key_border),
    is_light_theme: Boolean(config.is_light_theme),
    style_sheets: ['style_sheet.css'],
    flavors: [
      {
        type: 'BORDER',
        style_sheets: ['borders.css'],
      },
    ],
  };
  return JSON.stringify(obj, null, 2);
}

/**
 * Generates a slightly darker/lighter pressed variant of the accent color in strict 8-digit ARGB.
 */
function deriveAccentPressedARGB(config: ThemeConfig): string {
  const accent = config.colors.color_accent;
  const { r, g, b } = hexToRgb(accent.hex);
  const onColor = getReadableOnColor(accent.hex);
  const delta = onColor === '#121216' ? -28 : 24;
  const clampByte = (v: number) => Math.max(0, Math.min(255, v));
  const hex =
    '#' +
    [clampByte(r + delta), clampByte(g + delta), clampByte(b + delta)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
  return tokenToARGB(makeToken(hex, Math.min(100, Math.max(72, accent.alpha))));
}

/**
 * Ensures preview tile inside Gboard -> Theme -> Custom themes is always visible
 * even when the base background is very translucent.
 */
function derivePreviewBgARGB(config: ThemeConfig): string {
  const base = config.colors.color_base_bg;
  const minPreviewAlpha = Math.max(base.alpha, 78);
  return tokenToARGB(makeToken(base.hex, minPreviewAlpha));
}

export function generateStyleSheetCss(config: ThemeConfig): string {
  const c = config.colors;
  const accentTextHex = getReadableOnColor(c.color_accent.hex);
  const accentTextARGB = tokenToARGB(makeToken(accentTextHex, 100));
  const accentPressedARGB = deriveAccentPressedARGB(config);
  const previewBgARGB = derivePreviewBgARGB(config);
  const gestureTrailARGB = tokenToARGB(
    makeToken(c.color_accent.hex, Math.max(68, c.color_accent.alpha))
  );

  const exportRadius = config.exportCornerRadius !== false;
  const radii = getCornerRadiusDp(config.keyShape);
  const authorLine = config.author?.trim()
    ? `/* Author: ${config.author.trim()} · Created with PixelBoard Studio by wrbycker */`
    : '/* Created with PixelBoard Studio by wrbycker */';

  const lines: string[] = [
    '/* PixelBoard / Gboard Rboard v3 - style_sheet.css */',
    authorLine,
    `@def color_base_bg ${tokenToARGB(c.color_base_bg)};`,
    `@def color_bar_bg ${tokenToARGB(c.color_bar_bg)};`,
    `@def color_key_bg ${tokenToARGB(c.color_key_bg)};`,
    `@def color_key_pressed ${tokenToARGB(c.color_key_pressed)};`,
    `@def color_key_action ${tokenToARGB(c.color_key_action)};`,
    `@def color_accent ${tokenToARGB(c.color_accent)};`,
    `@def color_state_action @color_accent;`,
    `@def color_action_key_background @color_accent;`,
    `@def color_accent_pressed ${accentPressedARGB};`,
    `@def color_accent_text ${accentTextARGB};`,
    `@def color_gesture_trail ${gestureTrailARGB};`,
    `@def color_preview_bg ${previewBgARGB};`,
    `@def color_popup_bg ${tokenToARGB(c.color_popup_bg)};`,
    `@def color_panel_bg ${tokenToARGB(c.color_panel_bg)};`,
    `@def color_text ${tokenToARGB(c.color_text)};`,
    `@def color_text_sec ${tokenToARGB(c.color_text_sec)};`,
    `@def color_border ${tokenToARGB(c.color_border)};`,
    '',
    '.background {',
    ...(config.texture.enabled
      ? [
          '  background_color: #00000000;',
          '  background_image: @bg_texture;',
          '  background_image_tile_mode: none;',
          '  background_image_scale_mode: fill_horizontal;',
          '  background_image_gravity: bottom;',
        ]
      : ['  background_color: @color_base_bg;']),
    '}',
    '',
    '.background.for-preview {',
    ...(config.texture.enabled
      ? [
          '  background_color: @color_preview_bg;',
          '  background_image: @bg_texture;',
          '  background_image_scale_mode: fill_horizontal;',
          '  background_image_gravity: center;',
        ]
      : ['  background_color: @color_preview_bg;']),
    '}',
    '',
    '.keyboard-base-area {',
    '  background_color: @color_base_bg;',
    '}',
    '',
    '.keyboard-body-area {',
    '  background_color: #00000000;',
    '}',
    '',
    '.candidates-area {',
    '  background_color: @color_bar_bg;',
    '}',
    '',
    '.header-area {',
    '  background_color: @color_bar_bg;',
    '}',
    '',
    '.strip-area {',
    '  background_color: @color_bar_bg;',
    '}',
    '',
    '.header-tab:selected {',
    '  color: @color_accent;',
    '}',
    '',
    '.emoji-category:selected {',
    '  color: @color_accent;',
    '}',
    '',
    '.key {',
    '  background_color: @color_key_bg;',
    ...(exportRadius ? [`  background_corner_radius: ${radii.key};`] : []),
    '}',
    '',
    '.key:pressed {',
    '  background_color: @color_key_pressed;',
    ...(exportRadius ? [`  background_corner_radius: ${radii.key};`] : []),
    '}',
    '',
    '.key.spacebar {',
    '  background_color: @color_key_bg;',
    ...(exportRadius ? [`  background_corner_radius: ${radii.key};`] : []),
    '}',
    '',
    '.key.spacebar:pressed {',
    '  background_color: @color_key_pressed;',
    ...(exportRadius ? [`  background_corner_radius: ${radii.key};`] : []),
    '}',
    '',
    '.key.dark {',
    '  background_color: @color_key_action;',
    ...(exportRadius ? [`  background_corner_radius: ${radii.action};`] : []),
    '}',
    '',
    '.key.dark:pressed {',
    '  background_color: @color_key_pressed;',
    ...(exportRadius ? [`  background_corner_radius: ${radii.action};`] : []),
    '}',
    '',
    '.key.action, .key.action:not(:pressed) {',
    '  background_color: @color_accent;',
    ...(exportRadius ? [`  background_corner_radius: ${radii.action};`] : []),
    '}',
    '',
    '.key.action:pressed {',
    '  background_color: @color_accent_pressed;',
    ...(exportRadius ? [`  background_corner_radius: ${radii.action};`] : []),
    '}',
    '',
    '.popup {',
    '  background_color: @color_popup_bg;',
    '  border_color: @color_border;',
    `  border_width: ${config.borderWidth};`,
    ...(exportRadius ? [`  background_corner_radius: ${radii.popup};`] : []),
    '}',
    '',
    '.popup-item {',
    '  background_color: @color_popup_bg;',
    '}',
    '',
    '.popup-item:pressed {',
    '  background_color: @color_key_pressed;',
    '}',
    '',
    '.emoji-picker {',
    '  background_color: @color_panel_bg;',
    '}',
    '',
    '.clipboard-area {',
    '  background_color: @color_panel_bg;',
    '}',
    '',
    '.label {',
    '  color: @color_text;',
    '}',
    '',
    '.label.action {',
    '  color: @color_accent_text;',
    '}',
    '',
    '.label.spacebar {',
    '  color: @color_text_sec;',
    '}',
    '',
    '.icon {',
    '  color: @color_text;',
    '}',
    '',
    '.icon.action {',
    '  color: @color_accent_text;',
    '}',
    '',
    '.key.action .icon {',
    '  color: @color_accent_text;',
    '}',
    '',
    '.label.secondary {',
    '  color: @color_text_sec;',
    '}',
    '',
    '.gesture-overlay {',
    '  color: @color_gesture_trail;',
    '}',
    '',
    '.divider {',
    '  background_color: @color_border;',
    '}',
    '',
  ];
  return lines.join('\n');
}

export function generateBordersCss(config: ThemeConfig): string {
  const borderCol = tokenToARGB(config.colors.color_border);
  const bw = config.borderWidth;
  const exportRadius = config.exportCornerRadius !== false;
  const radii = getCornerRadiusDp(config.keyShape);
  const authorLine = config.author?.trim()
    ? `/* Author: ${config.author.trim()} · PixelBoard Studio */`
    : '/* PixelBoard / Gboard Rboard v3 - borders.css (BORDER flavor) */';

  return [
    authorLine,
    `@def border_color_val ${borderCol};`,
    `@def border_width_val ${bw};`,
    '',
    '.key {',
    '  border_color: @border_color_val;',
    '  border_width: @border_width_val;',
    ...(exportRadius ? [`  background_corner_radius: ${radii.key};`] : []),
    '}',
    '',
    '.key.spacebar {',
    '  border_color: @border_color_val;',
    '  border_width: @border_width_val;',
    ...(exportRadius ? [`  background_corner_radius: ${radii.key};`] : []),
    '}',
    '',
    '.key.dark {',
    '  border_color: @border_color_val;',
    '  border_width: @border_width_val;',
    ...(exportRadius ? [`  background_corner_radius: ${radii.action};`] : []),
    '}',
    '',
    '.key.action {',
    '  border_color: @border_color_val;',
    '  border_width: @border_width_val;',
    ...(exportRadius ? [`  background_corner_radius: ${radii.action};`] : []),
    '}',
    '',
    '.popup {',
    '  border_color: @border_color_val;',
    '  border_width: @border_width_val;',
    ...(exportRadius ? [`  background_corner_radius: ${radii.popup};`] : []),
    '}',
    '',
  ].join('\n');
}

function injectFreshId(metadataText: string, freshId: string): string {
  try {
    const parsed = JSON.parse(metadataText);
    parsed.id = freshId;
    return JSON.stringify(parsed, null, 2);
  } catch {
    return metadataText;
  }
}

export async function buildThemeZipBlob(
  config: ThemeConfig,
  overrides?: ManualOverrides,
  uniqueSuffix?: number
): Promise<Blob> {
  const zip = new JSZip();
  const freshId = generateThemeId(uniqueSuffix);

  const rawMetadata = overrides?.metadata ?? generateMetadataJson(config, freshId);
  const metadata = injectFreshId(rawMetadata, freshId);
  const styleSheet = overrides?.styleSheet ?? generateStyleSheetCss(config);
  const borders = overrides?.borders ?? generateBordersCss(config);

  // Strictly root-level files (zero subfolders)
  zip.file('metadata.json', metadata);
  zip.file('style_sheet.css', styleSheet);
  zip.file('borders.css', borders);

  const needsTexture =
    config.texture.enabled || styleSheet.includes('@bg_texture');
  if (needsTexture) {
    const pngBlob = await generateBgTextureBlob(config.texture);
    zip.file('bg_texture.png', pngBlob);
  }

  return zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}

export async function buildCollectionPackBlob(
  themes: SavedTheme[]
): Promise<Blob> {
  const packZip = new JSZip();
  const usedNames = new Map<string, number>();

  for (let i = 0; i < themes.length; i++) {
    const item = themes[i];
    const baseName = sanitizeFileName(item.config.name);
    const count = usedNames.get(baseName) ?? 0;
    usedNames.set(baseName, count + 1);
    const finalName =
      count === 0 ? `${baseName}.zip` : `${baseName}_${count + 1}.zip`;

    const themeZipBlob = await buildThemeZipBlob(
      item.config,
      item.manualOverrides,
      i
    );
    packZip.file(finalName, themeZipBlob);
  }

  return packZip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Audits metadata.json, style_sheet.css, borders.css, texture links and contrast
 * against strict PixelBoard / Gboard Rboard v3 rules.
 */
export function auditRboardTheme(
  config: ThemeConfig,
  metadataText: string,
  styleSheetText: string,
  bordersText: string
): AuditCheck[] {
  const checks: AuditCheck[] = [];

  // 1. Metadata JSON validity & required fields
  let parsedMeta: Record<string, unknown> | null = null;
  try {
    parsedMeta = JSON.parse(metadataText);
    const okVersion = parsedMeta?.format_version === 3;
    const okId =
      typeof parsedMeta?.id === 'string' && parsedMeta.id.startsWith('custom_pb_');
    const okName =
      typeof parsedMeta?.name === 'string' && parsedMeta.name.trim().length > 0;
    const flavors = Array.isArray(parsedMeta?.flavors) ? parsedMeta.flavors : [];
    const okFlavor = flavors.some(
      (f: { type?: string; style_sheets?: string[] }) =>
        f?.type === 'BORDER' &&
        Array.isArray(f?.style_sheets) &&
        f.style_sheets.includes('borders.css')
    );

    checks.push({
      id: 'meta-json',
      category: 'Metadatos',
      title: 'Esquema metadata.json v3 válido',
      detail:
        okVersion && okName && okFlavor
          ? 'format_version: 3 · flavor BORDER vinculado a borders.css'
          : 'Falta format_version: 3, nombre o flavor BORDER en metadata.json.',
      status: okVersion && okName && okFlavor ? 'pass' : 'fail',
    });

    checks.push({
      id: 'meta-id',
      category: 'Metadatos',
      title: 'ID único anti-caché con timestamp',
      detail: okId
        ? `Prefijo válido (${String(parsedMeta?.id)}). Se regenerará al exportar.`
        : 'El campo id debe empezar por "custom_pb_" seguido de timestamp.',
      status: okId ? 'pass' : 'warn',
    });
  } catch (e) {
    checks.push({
      id: 'meta-json',
      category: 'Metadatos',
      title: 'JSON de metadata.json corrupto',
      detail:
        e instanceof Error
          ? `Error de sintaxis: ${e.message}`
          : 'No se pudo parsear metadata.json.',
      status: 'fail',
    });
  }

  // 2. Strictly 8-digit ARGB colors (#AARRGGBB)
  const combinedCss = `${styleSheetText}\n${bordersText}`;
  const withoutComments = combinedCss.replace(/\/\*[\s\S]*?\*\//g, '');
  const hashTokens = withoutComments.match(/#[0-9a-fA-F]+/g) || [];
  const invalidHex = hashTokens.filter((h) => !/^#[0-9a-fA-F]{8}$/.test(h));
  const hasRgbaFunc = /\b(rgba?|hsla?)\s*\(/i.test(withoutComments);

  checks.push({
    id: 'argb-8digit',
    category: 'Colores ARGB',
    title: 'Colores estrictos ARGB de 8 dígitos (#AARRGGBB)',
    detail:
      invalidHex.length === 0 && !hasRgbaFunc
        ? `${hashTokens.length} valores hexadecimales verificados con canal alfa ARGB.`
        : `Detectados ${invalidHex.length} hex inválidos${invalidHex.length ? ` (${invalidHex.slice(0, 3).join(', ')})` : ''}${hasRgbaFunc ? ' y funciones rgb/rgba no soportadas' : ''}.`,
    status: invalidHex.length === 0 && !hasRgbaFunc ? 'pass' : 'fail',
  });

  // 3. Banned non-native web CSS properties
  const bannedPatterns: Array<{ label: string; regex: RegExp }> = [
    { label: 'backdrop-filter', regex: /\bbackdrop-filter\s*:/i },
    { label: 'box-shadow', regex: /\bbox-shadow\s*:/i },
    { label: 'background-color (con guion)', regex: /\bbackground-color\s*:/i },
    { label: 'border-color (con guion)', regex: /\bborder-color\s*:/i },
    { label: 'border-width (con guion)', regex: /\bborder-width\s*:/i },
    { label: 'border-radius', regex: /\bborder-radius\s*:/i },
    { label: 'opacity', regex: /\bopacity\s*:/i },
  ];
  const foundBanned = bannedPatterns
    .filter((p) => p.regex.test(withoutComments))
    .map((p) => p.label);

  checks.push({
    id: 'native-css',
    category: 'CSS Nativo',
    title: 'Propiedades nativas exclusivas de Gboard / PixelBoard',
    detail:
      foundBanned.length === 0
        ? 'Solo usa propiedades nativas (@def, background_color, background_corner_radius, border_color, border_width, background_image).'
        : `Propiedades web no compatibles detectadas: ${foundBanned.join(', ')}.`,
    status: foundBanned.length === 0 ? 'pass' : 'fail',
  });

  // 4. All 22 mandatory + 8 enhanced PixelBoard selectors present
  const missingMandatory = MANDATORY_SELECTORS.filter((sel) => {
    const escaped = sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|[\\s,])${escaped}(?=\\s*[,{])`, 'm');
    return !regex.test(withoutComments);
  });

  const presentEnhanced = ENHANCED_PIXELBOARD_SELECTORS.filter((sel) => {
    const escaped = sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|[\\s,])${escaped}(?=\\s*[,{])`, 'm');
    return regex.test(withoutComments);
  });

  checks.push({
    id: 'selectors-coverage',
    category: 'Selectores',
    title: `Selectores base (${MANDATORY_SELECTORS.length - missingMandatory.length}/${MANDATORY_SELECTORS.length}) + extras (${presentEnhanced.length}/${ENHANCED_PIXELBOARD_SELECTORS.length})`,
    detail:
      missingMandatory.length === 0
        ? 'Todos los selectores obligatorios + Enter activo, miniatura for-preview y trazo de gestos.'
        : `Faltan selectores base: ${missingMandatory.slice(0, 5).join(', ')}.`,
    status: missingMandatory.length === 0 ? 'pass' : 'warn',
  });

  // 5. Texture linkage & ZIP root structure
  const referencesTexture = /@bg_texture\b/.test(withoutComments);
  const textureStatus: AuditCheck['status'] =
    referencesTexture && !config.texture.enabled ? 'warn' : 'pass';

  checks.push({
    id: 'zip-root',
    category: 'Estructura ZIP',
    title: 'Empaquetado plano en raíz sin subcarpetas',
    detail:
      referencesTexture || config.texture.enabled
        ? 'Raíz del .zip: metadata.json, style_sheet.css, borders.css y bg_texture.png (escalado nativo).'
        : 'Raíz del .zip: metadata.json, style_sheet.css y borders.css.',
    status: textureStatus,
  });

  // 6. WCAG Contrast check (key label + Enter accent icon)
  const refBackdrop = config.is_light_theme ? '#E8ECF2' : '#12141A';
  const baseComposite = compositeTokenOverBg(
    config.colors.color_base_bg,
    refBackdrop
  );
  const keyRgb = compositeTokenOverBg(
    config.colors.color_key_bg,
    `#${baseComposite.r.toString(16).padStart(2, '0')}${baseComposite.g.toString(16).padStart(2, '0')}${baseComposite.b.toString(16).padStart(2, '0')}`
  );
  const textRgb = compositeTokenOverBg(
    config.colors.color_text,
    `#${keyRgb.r.toString(16).padStart(2, '0')}${keyRgb.g.toString(16).padStart(2, '0')}${keyRgb.b.toString(16).padStart(2, '0')}`
  );
  const ratio = getContrastRatio(textRgb, keyRgb);

  const accentHex = config.colors.color_accent.hex;
  const accentTextHex = getReadableOnColor(accentHex);
  const accentRatio = getContrastRatio(
    hexToRgb(accentTextHex),
    hexToRgb(accentHex)
  );

  const contrastStatus: AuditCheck['status'] =
    ratio >= 4.5 ? 'pass' : ratio >= 3.0 ? 'warn' : 'fail';

  checks.push({
    id: 'wcag-contrast',
    category: 'Contraste',
    title: `Legibilidad teclas (${ratio.toFixed(2)}:1) · Enter (${accentRatio.toFixed(2)}:1)`,
    detail:
      ratio >= 4.5
        ? `Cumple WCAG AA en teclas y auto-contraste en .icon.action (${accentTextHex}).`
        : ratio >= 3.0
          ? 'Contraste aceptable para texto grande; considera oscurecer la base o aclarar el texto.'
          : 'Contraste bajo: las etiquetas podrían ser difíciles de leer sobre el fondo.',
    status: contrastStatus,
  });

  return checks;
}

/**
 * Attempts to import an existing Rboard v3 .zip file into a ThemeConfig + overrides.
 */
export async function importThemeFromZip(file: File): Promise<{
  config: Partial<ThemeConfig>;
  overrides: ManualOverrides;
}> {
  const zip = await JSZip.loadAsync(file);
  const readText = async (name: string) => {
    const entry =
      zip.file(name) ||
      Object.values(zip.files).find(
        (f) => !f.dir && f.name.toLowerCase().endsWith(`/${name.toLowerCase()}`)
      );
    return entry ? entry.async('text') : undefined;
  };

  const metadataText = await readText('metadata.json');
  const styleSheetText = await readText('style_sheet.css');
  const bordersText = await readText('borders.css');

  const config: Partial<ThemeConfig> = {};
  const overrides: ManualOverrides = {};

  if (metadataText) {
    try {
      const meta = JSON.parse(metadataText);
      if (typeof meta.name === 'string') config.name = meta.name;
      if (typeof meta.is_light_theme === 'boolean')
        config.is_light_theme = meta.is_light_theme;
      if (typeof meta.prefer_key_border === 'boolean')
        config.prefer_key_border = meta.prefer_key_border;
      if (typeof meta.lock_key_border === 'boolean')
        config.lock_key_border = meta.lock_key_border;
    } catch {
      overrides.metadata = metadataText;
    }
  }

  if (styleSheetText) {
    overrides.styleSheet = styleSheetText;
    const defRegex = /@def\s+(color_[a-z_]+)\s+(#[0-9a-fA-F]{6,8})\s*;/g;
    const parsedColors: Partial<ThemeConfig['colors']> = {};
    const validColorKeys = new Set<string>(
      COLOR_FIELDS_META.map((f) => f.key)
    );
    let m: RegExpExecArray | null;
    while ((m = defRegex.exec(styleSheetText)) !== null) {
      if (validColorKeys.has(m[1])) {
        const key = m[1] as keyof ThemeConfig['colors'];
        const tok = argbToToken(m[2]);
        if (tok) parsedColors[key] = tok;
      }
    }
    if (Object.keys(parsedColors).length > 0) {
      config.colors = parsedColors as ThemeConfig['colors'];
    }
  }

  if (bordersText) {
    overrides.borders = bordersText;
  }

  return { config, overrides };
}
