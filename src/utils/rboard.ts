import JSZip from 'jszip';
import {
  AuditCheck,
  ColorFieldMeta,
  KeyShape,
  ManualOverrides,
  SavedTheme,
  ThemeConfig,
  ThemePatternId,
} from '../types/theme';
import {
  compositeTokenOverBg,
  getContrastRatio,
  getReadableOnColor,
  hexToRgb,
  makeToken,
  normalizeHex6,
  rgbaHexToToken,
  tokenToGboardHex,
} from './color';
import {
  KEY_ART_FILES,
  getKeyArt,
  getKeyArtNavColor,
  getMech,
  keyArtCss,
  renderKeyArtFiles,
} from './keyArt';
import { mechSpaceInk } from './mechKey';
import { isKnownPattern } from './patterns';
import { canvasToPngBlob, generateBgTextureBlob, getPatternHeader, hasActivePattern } from './texture';

export const MANDATORY_MD2_SELECTORS = [
  '.keyboard-body-area',
  '.keyboard-base-area',
  '.keyboard-header-area',
  '.candidates-area',
  '.navbar',
  '.keytop',
  '.keytop:pressed',
  '.keytop.dark',
  '.keytop.dark:pressed',
  '.keytop.for-space-bar',
  '.keytop.for-space-bar:pressed',
  '.keytop.for-action-key',
  '.keytop.for-action-key:pressed',
  '.space_bar',
  '.label',
  '.label.secondary',
  '.icon',
  '.icon.for-action-key',
  '.popup',
  '.popup_v2',
  '.popup-item',
  '.popup-item:pressed',
  '.track.for-gesture',
] as const;

export const ENHANCED_MD2_SELECTORS = [
  '.keyboard-body-area.for-preview',
  '.keytop.pill-shaped > .keytop.for-action-key',
  '.keytop.pill-shaped > .icon.for-action-key',
  '.keytop.pill-shaped > .keytop.for-space-bar',
  '.background-icon.for-action-key',
  '.keyboard-footer-area',
  '.keyboard-clipboard-item',
  '.access-points-panel',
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
    hint: 'Sincronizada con el fondo salvo cambio manual',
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
    hint: 'Letras, numeros y barra espaciadora',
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
    label: 'Teclas de funcion',
    hint: 'Shift, Borrar, ?123 y controles',
    group: 'Teclas',
  },
  {
    key: 'color_accent',
    label: 'Tecla Enter / Acento principal',
    hint: 'Boton de accion y enfasis visual',
    group: 'Teclas',
  },
  {
    key: 'color_text',
    label: 'Texto e iconos principales',
    hint: 'Etiquetas primarias y simbolos',
    group: 'Tipografía y Bordes',
  },
  {
    key: 'color_text_sec',
    label: 'Caracteres secundarios / hints',
    hint: 'Sub-etiquetas numericas y divisores',
    group: 'Tipografía y Bordes',
  },
  {
    key: 'color_border',
    label: 'Color de bordes',
    hint: 'Aplicado mediante edge_color en style_sheet_md2_border.css',
    group: 'Tipografía y Bordes',
  },
];

export interface GeneratedThemeFiles {
  metadata: string;
  variables: string;
  styleSheetMd2: string;
  styleSheetMd2Border: string;
  roundedKeysPatch: string;
}

export function normalizeLf(input: string): string {
  return input.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
}

function toUtf8BytesNoBom(text: string): Uint8Array {
  return new TextEncoder().encode(normalizeLf(text));
}

export function getCornerRadiusNum(shape: KeyShape): number {
  if (shape === 'rectangular') return 2;
  if (shape === 'expressive') return 15;
  return 8;
}

export function getCornerRadiusDp(shape: KeyShape): {
  key: string;
  action: string;
  popup: string;
} {
  const num = getCornerRadiusNum(shape);
  if (shape === 'rectangular') {
    return { key: String(num), action: '2', popup: '3' };
  }
  if (shape === 'expressive') {
    return { key: String(num), action: '15', popup: '15' };
  }
  return { key: String(num), action: '8', popup: '8' };
}

function parseEdgeWidthNum(config: ThemeConfig): number {
  if (config.colors.color_border.alpha <= 0) return 0;
  const parsed = parseFloat(config.borderWidth);
  if (Number.isNaN(parsed) || parsed < 0) return 0;
  return parsed;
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
    ? `patcher_${Date.now()}_${uniqueSuffix}`
    : `patcher_${Date.now()}`;
}

/**
 * Generates a slightly shifted pressed variant of the accent color in literal Gboard hex.
 */
function deriveAccentPressedHex(config: ThemeConfig): string {
  const accent = config.colors.color_accent;
  const { r, g, b } = hexToRgb(accent.hex);
  const onColor = getReadableOnColor(accent.hex);
  const delta = onColor === '#121216' ? 24 : -24;
  const clampByte = (v: number) => Math.max(0, Math.min(255, v));
  const hex =
    '#' +
    [clampByte(r + delta), clampByte(g + delta), clampByte(b + delta)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
  return tokenToGboardHex(makeToken(hex, accent.alpha));
}

function rgbToHex6(rgb: { r: number; g: number; b: number }): string {
  return (
    '#' +
    [rgb.r, rgb.g, rgb.b]
      .map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function toSolidOpaqueHex(
  token: { hex: string; alpha: number },
  backdropHex: string
): string {
  if (token.alpha >= 100) {
    return tokenToGboardHex(token);
  }
  return rgbToHex6(compositeTokenOverBg(token, backdropHex));
}

/**
 * En los teclados mecánicos Enter es una imagen con su propio color, y el acento del
 * CSS solo pinta iconos y realces: los botones redondos van sobre el color de las
 * letras, donde el de Enter podría no leerse.
 */
function withPanelAccent(config: ThemeConfig): ThemeConfig {
  const mech = getMech(config);
  return mech
    ? { ...config, colors: { ...config.colors, color_accent: makeToken(mech.acento, 100) } }
    : config;
}

function resolvePalette(source: ThemeConfig) {
  const config = withPanelAccent(source);
  const c = config.colors;
  const isSolidTheme = c.color_base_bg.alpha >= 100;
  const solidBackdrop = tokenToGboardHex(makeToken(c.color_base_bg.hex, 100));

  const formatSurface = (tok: { hex: string; alpha: number }) =>
    isSolidTheme ? toSolidOpaqueHex(tok, solidBackdrop) : tokenToGboardHex(tok);

  const baseBg = formatSurface(c.color_base_bg);
  const rawBarBg = formatSurface(c.color_bar_bg);
  const hasTwoToneHeader =
    c.color_bar_bg.hex.toUpperCase() !== c.color_base_bg.hex.toUpperCase() ||
    c.color_bar_bg.alpha !== c.color_base_bg.alpha;
  const barBg = hasTwoToneHeader ? rawBarBg : baseBg;
  const useTexture = Boolean(config.texture.enabled);
  // Prevent double-alpha darkening and bg_texture seam when header is unified with keyboard base
  const headerBgValue = hasTwoToneHeader
    ? '@color_header'
    : useTexture || !isSolidTheme
      ? 'transparent'
      : '@color_base';
  const headerTabBgValue =
    !hasTwoToneHeader && (useTexture || !isSolidTheme)
      ? 'transparent'
      : '@web_color_bg';

  const panelBg = formatSurface(c.color_panel_bg);
  const popupBg = formatSurface(c.color_popup_bg);
  // Sobre un dibujo, las teclas conservan su alfa para que el trazo siga por debajo.
  const formatKey = hasActivePattern(config.texture)
    ? tokenToGboardHex
    : formatSurface;
  const keyBg = formatKey(c.color_key_bg);
  const keyPressed = formatSurface(c.color_key_pressed);
  const keyAction = formatKey(c.color_key_action);
  const accent = formatSurface(c.color_accent);
  const accentPressed = isSolidTheme
    ? toSolidOpaqueHex(
        makeToken(deriveAccentPressedHex(config).slice(0, 7), c.color_accent.alpha),
        solidBackdrop
      )
    : deriveAccentPressedHex(config);
  const text = formatSurface(c.color_text);
  const textSec = formatSurface(c.color_text_sec);
  const border = formatSurface(c.color_border);
  const accentOnColor = getReadableOnColor(c.color_accent.hex);

  // Ensure sticker icon always contrasts strongly against sticker button background (keyBg)
  const keyBgComp = rgbToHex6(compositeTokenOverBg(c.color_key_bg, solidBackdrop));
  const textOverKeyRatio = getContrastRatio(
    hexToRgb(c.color_text.hex),
    hexToRgb(keyBgComp)
  );
  const stickerIcon =
    textOverKeyRatio >= 4.5 ? text : getReadableOnColor(keyBgComp);

  // Emoji bottom corpus selector active pill: guarantee high contrast with icon (@color_label / @web_color_label)
  const keyPressedComp = rgbToHex6(
    compositeTokenOverBg(c.color_key_pressed, solidBackdrop)
  );
  const corpusTextOverPressed = getContrastRatio(
    hexToRgb(c.color_text.hex),
    hexToRgb(keyPressedComp)
  );
  const corpusActiveBg =
    corpusTextOverPressed >= 4.5
      ? keyPressed
      : textOverKeyRatio >= 4.5
        ? keyBg
        : panelBg;

  // Header & expression secondary icons (voice/AI, menu, stickers / GIF / inactive tabs):
  // Guarantee crisp contrast against the effective (unified or two-tone) barBg / panelBg.
  const effectiveBarToken = hasTwoToneHeader ? c.color_bar_bg : c.color_base_bg;
  const barComp = rgbToHex6(compositeTokenOverBg(effectiveBarToken, solidBackdrop));
  const panelComp = rgbToHex6(compositeTokenOverBg(c.color_panel_bg, solidBackdrop));
  const textOverBar = getContrastRatio(hexToRgb(c.color_text.hex), hexToRgb(barComp));
  const patternHeader = getPatternHeader(config);
  const headerIcon = patternHeader
    ? tokenToGboardHex(makeToken(patternHeader.text, 100))
    : textOverBar >= 4.5
      ? text
      : getReadableOnColor(barComp);
  // Con un dibujo, este color se usa sobre teclas y paneles, no sobre la barra.
  const secOverBar = getContrastRatio(
    hexToRgb(c.color_text_sec.hex),
    hexToRgb(patternHeader ? solidBackdrop : barComp)
  );
  const secOverPanel = getContrastRatio(
    hexToRgb(c.color_text_sec.hex),
    hexToRgb(panelComp)
  );
  const headerInactive =
    secOverBar >= 5.5 && secOverPanel >= 5.5
      ? textSec
      : patternHeader
        ? text
        : headerIcon;
  const candidateText = patternHeader ? headerIcon : text;
  const candidateSeparator = patternHeader ? headerIcon : headerInactive;

  const accentOverPanel = getContrastRatio(
    hexToRgb(c.color_accent.hex),
    hexToRgb(panelComp)
  );
  const gifCategoryText = accentOverPanel >= 5.0 ? accent : text;

  return {
    baseBg,
    barBg,
    headerBgValue,
    headerTabBgValue,
    headerIcon,
    panelBg,
    popupBg,
    keyBg,
    keyPressed,
    keyAction,
    accent,
    accentPressed,
    text,
    textSec,
    border,
    accentOnColor,
    stickerIcon,
    corpusActiveBg,
    headerInactive,
    candidateText,
    candidateSeparator,
    gifCategoryText,
  };
}

/**
 * Exact metadata.json schema verified on PixelBoard v1.4.2 (Gboard v18.8.3).
 */
export function generateMetadataJson(
  config: ThemeConfig,
  customId?: string
): string {
  const includeRoundedPatch = config.exportCornerRadius !== false;
  const borderSheets = includeRoundedPatch
    ? ['style_sheet_md2_border.css', 'roundedkeys_patch_border.css']
    : ['style_sheet_md2_border.css'];

  const obj = {
    flavors: [
      {
        style_sheets: borderSheets,
        type: 'BORDER',
      },
    ],
    format_version: 3,
    id: customId || generateThemeId(),
    is_light_theme: Boolean(config.is_light_theme),
    lock_key_border: Boolean(config.lock_key_border),
    name: config.name.trim() || 'Mi Tema PixelBoard',
    prefer_key_border: Boolean(config.prefer_key_border),
    style_sheets: ['variables.css', 'style_sheet_md2.css'],
  };
  return normalizeLf(JSON.stringify(obj, null, 2) + '\n');
}

/**
 * Exact variables.css schema (8 base @def variables, literal hex only).
 */
export function generateVariablesCss(config: ThemeConfig): string {
  const p = resolvePalette(config);
  const lines = [
    `@def web_color_bg ${p.baseBg};`,
    `@def web_color_label ${p.text};`,
    `@def web_color_accent ${p.accent};`,
    `@def web_color_accent_pressed ${p.accentPressed};`,
    `@def web_color_key_bg ${p.keyBg};`,
    `@def web_color_key_bg_pressed ${p.keyPressed};`,
    `@def web_color_secondary_key_bg ${p.keyAction};`,
    `@def web_color_secondary_key_bg_pressed ${p.keyPressed};`,
    '',
  ];
  return normalizeLf(lines.join('\n'));
}

/**
 * El dibujo va en .keyboard-background, detrás de todo el teclado, y las capas
 * que lo tapan quedan transparentes. Gboard solo carga la imagen con
 * background_image_ref; background_image no tiene efecto. El comentario final
 * permite recuperar el dibujo al volver a importar el .zip.
 */
function patternBackgroundCss(config: ThemeConfig): string[] {
  const art = getKeyArt(config.texture);
  const base = art
    ? getKeyArtNavColor(config)
    : tokenToGboardHex(config.colors.color_base_bg);
  const bar = tokenToGboardHex(config.colors.color_bar_bg);
  const pattern = config.texture.pattern!;
  return [
    '/* begin of full keyboard artwork */',
    '.keyboard-background {',
    `  background_color: ${base};`,
    '  background_image_ref: "bg_texture.png";',
    '  background_image_gravity: bottom;',
    '  background_image_scale_mode: fill_horizontal|fill_vertical;',
    '}',
    '.keyboard-body-area,',
    '.keyboard-body-area.for-preview,',
    '.keyboard-base-area,',
    '.keyboard-header-area,',
    '.keyboard-header-area.for-handwriting,',
    '.keyboard-header-view,',
    '.candidates-area,',
    '.keytop.for-candidate-key,',
    '.keytop.for-prime-header-tab {',
    '  background_color: #00000000;',
    '}',
    // Desplegadas, las sugerencias ocupan el teclado y necesitan fondo liso.
    '.candidates-area.expanded {',
    `  background_color: ${bar};`,
    '}',
    '.keyboard-clipboard-offoverlay {',
    `  background_color: ${base};`,
    '}',
    ...(art
      ? [
          '.navbar,',
          '.navbar.for-one-handed,',
          '.navbar-overlay {',
          `  background_color: ${base};`,
          '}',
        ]
      : []),
    '/* end of full keyboard artwork */',
    `/* pixelboard-pattern ${pattern.id} ${pattern.colors
      .map((color) => normalizeHex6(color).slice(1))
      .join(' ')} */`,
    ...(getMech(config)
      ? [`/* pixelboard-enter ${normalizeHex6(config.colors.color_accent.hex).slice(1)} */`]
      : []),
  ];
}

/**
 * Textura de degradado (metálicos, cristal, líquidos): misma técnica que los
 * dibujos. Debajo va el color base liso; sin él, Gboard pinta el gris de su
 * tema por defecto detrás de las zonas translúcidas. Una barra superior de otro
 * color sigue tapando la textura. El comentario final permite recuperarla al
 * volver a importar el .zip.
 */
function gradientBackgroundCss(
  config: ThemeConfig,
  p: ReturnType<typeof resolvePalette>
): string[] {
  const base = tokenToGboardHex(makeToken(config.colors.color_base_bg.hex, 100));
  const unifiedHeader = p.headerBgValue === 'transparent';
  const t = config.texture;
  const colorAlpha = (hex: string, alpha: number) =>
    `${normalizeHex6(hex).slice(1)}/${alpha}`;
  return [
    '/* begin of full keyboard texture */',
    '.keyboard-background {',
    `  background_color: ${base};`,
    '  background_image_ref: "bg_texture.png";',
    '  background_image_gravity: bottom;',
    '  background_image_scale_mode: fill_horizontal|fill_vertical;',
    '}',
    ...(unifiedHeader
      ? [
          '.keyboard-base-area,',
          '.keyboard-header-area,',
          '.keyboard-header-area.for-handwriting,',
          '.keyboard-header-view,',
          '.candidates-area,',
          '.keytop.for-candidate-key,',
          '.keytop.for-prime-header-tab,',
        ]
      : []),
    '.keyboard-body-area,',
    '.keyboard-body-area.for-preview {',
    '  background_color: #00000000;',
    '}',
    ...(unifiedHeader
      ? [
          // Desplegadas, las sugerencias ocupan el teclado y necesitan fondo liso.
          '.candidates-area.expanded,',
          '.keyboard-clipboard-offoverlay {',
          `  background_color: ${base};`,
          '}',
        ]
      : []),
    '/* end of full keyboard texture */',
    `/* pixelboard-texture ${colorAlpha(t.topColor, t.topAlpha)} ${colorAlpha(
      t.bottomColor,
      t.bottomAlpha
    )} ${t.noiseIntensity} ${t.sheenIntensity} */`,
  ];
}

/**
 * Literal Catppuccin PixelBoard v1.4.2 style_sheet_md2.css rules and selectors,
 * replacing only @def hex values (strictly #RRGGBB when 100% opaque and #RRGGBBAA
 * when translucent, zero chained @def, plain ASCII comments, LF line endings).
 */
export function generateStyleSheetMd2Css(config: ThemeConfig): string {
  const p = resolvePalette(config);
  const cornerRadius = getCornerRadiusNum(config.keyShape);
  const hasPattern = hasActivePattern(config.texture);
  const useTexture = Boolean(config.texture.enabled) && !hasPattern;

  const lines: string[] = [
    `@def color_header ${p.barBg};`,
    `@def color_header_icon ${p.headerIcon};`,
    `@def color_base ${p.baseBg};`,
    `@def color_icon_action ${p.accentOnColor};`,
    `/* This value is not used for action key background, since it is special on material theme. */`,
    `@def color_state_action_pressed ${p.accentPressed};`,
    `/* This value is not used for action key background, since it is special on material theme. */`,
    `@def color_state_action ${p.accent};`,
    `@def color_state_action_popup_pressed ${p.accentPressed};`,
    `@def color_state_action_popup ${p.accent};`,
    `@def color_keyboard_editing_button_background ${p.text};`,
    `@def color_action_default ${p.text};`,
    `@def color_icon ${p.text};`,
    `@def color_label ${p.text};`,
    `@def color_emoji_handwriting_hint_label ${p.headerInactive};`,
    `@def color_label_secondary ${p.headerInactive};`,
    `/* Undocumented */`,
    `@def color_label_dynamic ${p.text};`,
    `@def color_label_header_active ${p.text};`,
    `@def color_label_header_inactive ${p.headerInactive};`,
    `/* Undocumented */`,
    `@def color_state_label_candidate_selected ${p.accentOnColor};`,
    `/* Undocumented */`,
    `@def color_state_label_candidate ${p.candidateText};`,
    `@def color_popup_label ${p.text};`,
    `@def color_state_popup_label_pressed ${p.accentOnColor};`,
    `@def default_popup_item_color_pressed ${p.accent};`,
    `@def color_label_left_panel ${p.text};`,
    `@def color_label_function_key ${p.text};`,
    `@def color_label_space_key ${p.headerInactive};`,
    `@def color_icon_more_candidates_background ${p.text};`,
    `@def color_state_key_pressed ${p.keyPressed};`,
    `@def color_state_key ${p.baseBg};`,
    `@def color_state_key_dark_pressed ${p.keyPressed};`,
    `@def color_state_key_dark ${p.baseBg};`,
    `@def color_state_key_transparent_pressed ${p.keyAction};`,
    `@def color_state_key_transparent ${p.baseBg};`,
    `@def color_state_space_bar_pressed ${p.keyPressed};`,
    `@def color_state_space_bar ${p.keyBg};`,
    `/* Undocumented */`,
    `@def color_state_dashboard_mask_pressed ${p.keyPressed};`,
    `/* Undocumented */`,
    `@def color_state_dashboard_mask ${p.keyBg};`,
    `@def color_keyboard_separator ${p.baseBg};`,
    `@def color_keyboard_separator_numpad ${p.baseBg};`,
    `@def color_keyboard_top_separator ${p.barBg};`,
    `/* Undocumented */`,
    `@def color_candidate_separator ${p.candidateSeparator};`,
    `/* Undocumented */`,
    `@def color_candidate_panel_separator ${p.baseBg};`,
    `@def color_key_paging_scrollbar ${p.keyBg};`,
    `@def color_key_paging_scrollbar_background ${p.baseBg};`,
    `/* Revisit */`,
    `@def color_state_popup_item_pressed ${p.accent};`,
    `@def color_popup_background ${p.popupBg};`,
    `@def color_state_access_point_item_background ${p.keyBg};`,
    `@def color_access_points_menu_background ${p.panelBg};`,
    `/* Revisit */`,
    `@def color_generic_extension_background_activated ${p.keyAction};`,
    `@def color_generic_extension_background ${p.keyAction};`,
    `@def color_access_point_panel_item_background ${p.keyBg};`,
    `@def color_access_points_panel_background ${p.panelBg};`,
    `@def color_background_text_editing_body ${p.baseBg};`,
    `@def color_background_text_editing_separator ${p.headerInactive};`,
    `/* Undocumented */`,
    `@def color_label_text_editing_unactivate_key ${p.headerInactive};`,
    `@def color_keyboard_editing_overlay ${p.panelBg};`,
    `@def color_keyboard_editing_button ${p.keyBg};`,
    `@def color_keyboard_editing_edge_disabled ${p.headerInactive};`,
    `@def color_state_prime_header_tab_pressed ${p.keyPressed};`,
    `@def color_notice_text ${p.headerInactive};`,
    `/* Override pre-defined variable definition */`,
    `@def default_background_corner_radius ${cornerRadius};`,
    `/* GIF rules */`,
    `@def color_state_gif_category_text_selected ${p.gifCategoryText};`,
    `@def color_state_gif_category_text ${p.gifCategoryText};`,
    `@def color_expression_category_inactive ${p.headerInactive};`,
    `@def color_state_gif_category_background_selected ${p.keyBg};`,
    `@def color_state_gif_category_background ${p.panelBg};`,
    `@def color_gif_search_bar_query ${p.text};`,
    `@def color_gif_search_bar_query_hint ${p.headerInactive};`,
    `/* Sticker */`,
    `@def color_sticker_btn_background ${p.keyBg};`,
    `@def color_sticker_icon ${p.stickerIcon};`,
    `@def color_sticker_accent_icon ${p.accentOnColor};`,
    `@def color_expression_footer_background ${p.panelBg};`,
    `@def color_expression_corpus_selector_background_active ${p.corpusActiveBg};`,
    `@def internal_space_branding_color ${p.headerInactive};`,
    `/* begin of pill shaped key colors */`,
    `@def default_action_key_background_color ${p.accent};`,
    `@def default_action_key_background_color_pressed ${p.accentPressed};`,
    `@def default_pill_shaped_key_color ${p.keyAction};`,
    `@def default_pill_shaped_key_color_pressed ${p.keyPressed};`,
    `@def default_pill_shaped_key_label_color ${p.text};`,
    `@def default_pill_shaped_key_label_color_pressed ${p.text};`,
    `@def default_borderless_space_bar_color ${p.keyBg};`,
    `@def default_borderless_space_bar_color_pressed ${p.keyPressed};`,
    `@def default_pill_shaped_key_icon_color ${p.accentOnColor};`,
    `@def default_pill_shaped_key_icon_color_pressed ${p.accentOnColor};`,
    '',
    '.space_bar:pressed {',
    '  background_color: @default_borderless_space_bar_color_pressed;',
    `  background_corner_radius: ${config.keyShape === 'expressive' ? 30 : cornerRadius};`,
    '}',
    '.space_bar {',
    '  background_color: @default_borderless_space_bar_color;',
    `  background_corner_radius: ${config.keyShape === 'expressive' ? 30 : cornerRadius};`,
    '}',
    '/* end of pill shaped key colors */',
    '.keyboard-body-area.for-floating-keyboard-handle {',
    '  background_color: @color_base;',
    '  background_shape: square;',
    '}',
    '.keyboard-footer-area {',
    '  background_color: @color_expression_footer_background;',
    '  background_shape: rectangle;',
    '}',
    '.translate.language.header {',
    '  color: @web_color_accent;',
    '}',
    '.translate.language.bg {',
    '  background_color: @web_color_key_bg;',
    '}',
    '.translate.queryholder {',
    '  background_color: @web_color_bg;',
    '  color: @web_color_accent;',
    '}',
    '.translate-query {',
    '  background_color: @web_color_label;',
    '}',
    '.translate.language_entry.indicator {',
    '  color: @web_color_label;',
    '}',
    '.translate.language-selection.background {',
    '  background_color: @web_color_key_bg;',
    '}',
    '.translate.language.separator {',
    '  background_color: @web_color_accent;',
    '}',
    '.translate.language_entry {',
    '  background_color: @web_color_accent;',
    '  color: @color_icon_action;',
    '}',
    '.bitmoji-logo-text {',
    '  color: @web_color_label;',
    '  alpha: 1;',
    '}',
    '.icon.clipboard-item-check-filled {',
    '  color: @web_color_accent;',
    '  alpha: 1;',
    '}',
    '.icon.clipboard-item-check-inner {',
    '  color: @color_icon_action;',
    '  alpha: 1;',
    '}',
    '.tooltip.positive_button {',
    '  background_color: @web_color_accent;',
    '  color: @color_icon_action;',
    '  alpha: 1;',
    '}',
    '.keyboard-clipboard-item {',
    '  background_color: @web_color_key_bg;',
    '  alpha: 1;',
    '}',
    '.keyboard-clipboard-popup {',
    '  background_color: @web_color_key_bg;',
    '  alpha: 1;',
    '}',
    '.keyboard-clipboard-tooltip {',
    '  background_color: @web_color_key_bg;',
    '  alpha: 1;',
    '}',
    '.bitmoji-card-action-btn,',
    '.bitmoji-card-secondary-text {',
    '  background_color: @web_color_accent;',
    '  color: @color_icon_action;',
    '  alpha: 1;',
    '}',
    '.sticker-pack-btn.for-remove,',
    '.error-card-btn {',
    '  background_color: @web_color_bg;',
    '  edge_color: @web_color_accent;',
    '  color: @web_color_label;',
    '  alpha: 1;',
    '}',
    '.sticker-pack-browse-add-btn {',
    '  background_color: @web_color_bg;',
    '  color: @web_color_label;',
    '  alpha: 1;',
    '}',
    '.sticker-pack-browse-add-btn:selected {',
    '  background_color: @web_color_accent;',
    '  color: @color_icon_action;',
    '  alpha: 1;',
    '}',
    '.progress-bar {',
    '  color: @web_color_accent;',
    '}',
    '.icon.for-emojify-key:pressed,',
    '.icon.for-emojify-key {',
    '  background_color: @web_color_key_bg;',
    '  color: @web_color_label;',
    '}',
    '.background.text-editing-selected-key,',
    '.label.text-editing-selected-key {',
    '  background_color: @web_color_accent;',
    '  color: @color_icon_action;',
    '  alpha: 1;',
    '}',
    '.icon.for-category-key.with-underline,',
    '.icon.for-corpus-selector.deactive {',
    '  color: @web_color_label;',
    '  background_color: @web_color_label;',
    '  alpha: 1;',
    '}',
    '.keyboard-spellchecker-text,',
    '.keyboard-spellchecker-text.highlight,',
    '.background-icon.inline-suggestion-tooltip-chip-ripple {',
    '  color: @web_color_label;',
    '  alpha: 1;',
    '}',
    '.background-icon.clipboard-item-suggestion-ripple {',
    '  background_color: @web_color_accent;',
    '  alpha: 1;',
    '}',
    '.background-icon.spellchecker-suggestion {',
    '  color: @web_color_key_bg;',
    '  alpha: 1;',
    '}',
    '.background-icon.spellchecker-suggestion-border {',
    '  color: @web_color_key_bg;',
    '  alpha: 1;',
    '}',
    '.background-icon.spellchecker-suggestion.highlight {',
    '  color: @web_color_secondary_key_bg;',
    '  alpha: 1;',
    '}',
    '.background.text-editing-separator {',
    '  color: @web_color_bg;',
    '  alpha: 1;',
    '}',
    '.sticker-pack-details-add-btn,',
    '.featured-sticker-pack-pass-btn {',
    '  background_color: @web_color_accent;',
    '  color: @color_icon_action;',
    '  edge_color: @web_color_accent;',
    '  alpha: 1;',
    '}',
    '.candidate-holder:activated {',
    '  background_color: @web_color_accent;',
    '}',
    '.popup-item.for-action-popup:pressed,',
    '.popup-item.for-action-popup {',
    '  color: @color_icon_action;',
    '}',
    '.icon.for-floating-handle,',
    '.icon.floating_keyboard_editing_edge,',
    '.icon.clipboard-suggestion-paste-icon {',
    '  background_color: @web_color_accent;',
    '  color: @web_color_accent;',
    '  alpha: 1;',
    '}',
    '.icon.for-space-branding {',
    '  color: @internal_space_branding_color;',
    '  alpha: 0.3;',
    '}',
    '.background-icon.clipboard-item-suggestion {',
    '  background_color: @web_color_bg;',
    '  color: @web_color_bg;',
    '  alpha: 1;',
    '}',
    '.background-icon.clipboard-entry-suggestion {',
    '  color: @web_color_bg;',
    '  alpha: 1;',
    '}',
    '.icon.clipboard-suggestion-arrow-icon {',
    '  color: @web_color_accent;',
    '  alpha: 1;',
    '}',
    '.sticker-header-item:selected,',
    '.sticker-header-item:pressed,',
    '.icon.for-category-key.with-underline:selected,',
    '.icon.for-category-key.with-underline:pressed,',
    '.label.for-expression-search:selected,',
    '.label.for-expression-search:pressed,',
    '.expression-highlight-underline:pressed,',
    '.expression-highlight-underline:selected {',
    '  background_color: @web_color_accent;',
    '  color: @web_color_accent;',
    '  alpha: 1;',
    '}',
    '.icon.for-category-key:pressed,',
    '.icon.for-category-key:selected {',
    '  color: @color_icon_action;',
    '  alpha: 1;',
    '}',
    '.label.for-category-key.active,',
    '.label.for-category-key {',
    '  background_color: @web_color_accent;',
    '  color: @web_color_accent;',
    '  alpha: 1;',
    '}',
    '.label.for-candidate-key:selected {',
    '  color: @web_color_label;',
    '  alpha: 1;',
    '}',
    '.corpus-selector.function-key:pressed {',
    '  background_color: @web_color_key_bg;',
    '}',
    '.corpus-selector:pressed,',
    '.corpus-selector:selected {',
    '  background_color: @color_expression_corpus_selector_background_active;',
    '}',
    '/* begin of searchbar color */',
    '.expression-search-query,',
    '.expression-search-entry-hint,',
    '.expression-search-softkey-icon,',
    '.expression-query-candidate-icon,',
    '.expression-query-candidate-text,',
    '.expression-query-autofill-icon,',
    '.expression-search-result-icon,',
    '.expression-search-entry-icon,',
    '.search-highlighted-text,',
    '.expression-search-entry-icon-frame,',
    '.expression-search-entry-icon.for-sticker,',
    '.expression-search-input-text,',
    '.label.for-expression-search {',
    '  color: @color_label;',
    '  background_color: @web_color_key_bg;',
    '  hint_color: @web_color_label;',
    '  alpha: 1;',
    '}',
    '.expression-search-result-box,',
    '.expression-search-box,',
    '.search-candidate-divider,',
    '.expression-search-container {',
    '  background_color: @web_color_key_bg;',
    '  color: @web_color_label;',
    '  hint_color: @web_color_label;',
    '}',
    '.search-candidate-divider {',
    '  color: @web_color_label;',
    '  alpha: 0.3;',
    '}',
    '/* end of searchbar color */',
    '.corpus-selector,',
    '.icon.for-corpus-selector.deactive:pressed,',
    '.icon.for-corpus-selector.active {',
    '  color: @color_label;',
    '  alpha: 1;',
    '}',
    '/* Color common */',
    '.keyboard-body-area {',
    '  background_color: @color_base;',
    '  background_shape: rectangle;',
    '  background_corner_radius_top_left: 0;',
    '  background_corner_radius_top_right: 0;',
    '}',
    '.keyboard-base-area,',
    '.keyboard-header-area,',
    '.keyboard-header-view,',
    '.candidates-area,',
    '.candidates-area.expanded {',
    '  background_shape: rectangle;',
    `  background_color: ${p.headerBgValue};`,
    '  color: @color_header;',
    '}',
    '.icon.for-access-point-icon {',
    '  color: @color_header_icon;',
    '  alpha: 1;',
    '}',
    '.navbar,',
    '.navbar.for-one-handed,',
    '.navbar-overlay {',
    '  background_color: @color_base;',
    '  background_shape: rectangle;',
    '}',
    '.keyboard-body-area.for-preview {',
    '  background_color: @color_base;',
    '}',
    '.keyboard-header-area,',
    '.keyboard-header-view,',
    '.keyboard-clipboard-offoverlay,',
    '.keyboard-header-area.for-handwriting {',
    `  background_color: ${p.headerBgValue};`,
    '}',
    '.label,',
    '.label.for-dashboard-key,',
    '.label.for-dashboard-key.active,',
    '.label.for-extension,',
    '.label.for-prime-page-switch,',
    '.icon,',
    '.icon.active,',
    '.track.for-handwriting,',
    '.icon.header.inactive {',
    '  color: @color_label;',
    '  alpha: 1;',
    '}',
    '.icon.active.for-function-key {',
    '  color: @web_color_label;',
    '  alpha: 1;',
    '}',
    '.icon.active.for-shift-key {',
    '  color: @web_color_label;',
    '  alpha: 1;',
    '}',
    '.label.in-left-panel,',
    '.label.for-function-key,',
    '.icon.for-function-key {',
    '  color: @web_color_label;',
    '  alpha: 1;',
    '}',
    '.icon.for-action-key:pressed,',
    '.icon.for-action-key {',
    '  color: @color_icon_action;',
    '  background_color: @color_icon_action;',
    '  alpha: 1;',
    '}',
    '.icon.for-action-key.for-action-default-key:pressed,',
    '.icon.for-action-key.for-action-default-key {',
    '  color: @color_icon_action;',
    '  background_color: @color_icon_action;',
    '  alpha: 1;',
    '}',
    '.label.for-emoji-handwriting-hint {',
    '  color: @color_emoji_handwriting_hint_label;',
    '}',
    '.icon.action-color-bg {',
    '  background_color: @color_action_default;',
    '}',
    '.keytop.for-candidates-expansion-key {',
    '  color: @color_icon_more_candidates_background;',
    '}',
    '.background-icon.for-action-key:pressed {',
    '  color: @web_color_accent_pressed;',
    '}',
    '.background-icon.for-action-key {',
    '  color: @web_color_accent;',
    '}',
    '.popup-item.for-action-popup:pressed {',
    '  background_color: @color_state_action_pressed;',
    '}',
    '.popup-item.for-action-popup {',
    '  background_color: @color_state_action;',
    '}',
    '.label.secondary {',
    '  color: @color_label_secondary;',
    '}',
    '.label.secondary.for-sticker-pack-author,',
    '.label.emoji-inline-category {',
    '  color: @web_color_label;',
    '}',
    '.label.dynamic {',
    '  color: @color_label_dynamic;',
    '}',
    '.label.for-category-key {',
    '  color: @color_label_header_inactive;',
    '}',
    '.label.for-candidate-key:pressed {',
    '  color: @color_state_label_candidate_selected;',
    '}',
    '.label.for-candidate-key {',
    '  color: @color_state_label_candidate;',
    '}',
    '.keytop:pressed {',
    '  background_color: @color_state_key_pressed;',
    '}',
    '.keytop {',
    '  background_color: @color_state_key;',
    '}',
    '.keytop.dark:pressed {',
    '  background_color: @color_state_key_dark_pressed;',
    '}',
    '.keytop.dark {',
    '  background_color: @color_state_key_dark;',
    '}',
    '.keytop.for-numpad-big-panel:pressed {',
    '  background_color: @web_color_secondary_key_bg;',
    '}',
    '.keytop.for-candidate-key:pressed {',
    '  background_color: @web_color_accent;',
    '  alpha: 1;',
    '}',
    '.keytop.transparent:pressed {',
    '  background_color: @web_color_secondary_key_bg;',
    '}',
    '.keytop.for-numpad-big-panel {',
    '  background_color: @web_color_secondary_key_bg;',
    '}',
    '.keytop.for-candidate-key,',
    '.keytop.transparent {',
    '  background_color: @web_color_bg;',
    '}',
    '.keytop.for-prime-header-tab {',
    `  background_color: ${p.headerTabBgValue};`,
    '}',
    '.notice.for-notice-key {',
    '  color: @color_notice_text;',
    '}',
    '.label.for-popup-item {',
    '  color: @color_popup_label;',
    '}',
    '.popup-item:pressed,',
    '.keytop.for-dashboard-key.active:pressed,',
    '.label.for-dashboard-key.active:pressed {',
    '  background_color: @color_state_action_pressed;',
    '}',
    '.popup-item {',
    '  background_color: @color_popup_background;',
    '}',
    '.keytop.for-dashboard-key.active,',
    '.label.for-dashboard-key.active {',
    '  background_color: @color_state_action;',
    '}',
    '.label.for-prime-page-switch {',
    '  background_color: @color_state_space_bar;',
    '}',
    '.label.for-category-key.for-gif-keyboard:selected {',
    '  color: @web_color_accent;',
    '}',
    '.label.for-category-key.for-gif-keyboard {',
    '  color: @color_state_gif_category_text;',
    '}',
    '.keytop.for-category-key.for-gif-keyboard:selected {',
    '  background_color: @color_state_gif_category_background_selected;',
    '}',
    '.keytop.for-category-key.for-gif-keyboard {',
    '  background_color: @color_state_gif_category_background;',
    '}',
    '.icon.for-sticker-keyboard {',
    '  color: @color_sticker_icon;',
    '}',
    '.sticker-btn-background.for-sticker-keyboard {',
    '  background_color: @color_sticker_btn_background;',
    '}',
    '.sticker-accent-btn.for-sticker-keyboard {',
    '  background_color: @color_state_action;',
    '}',
    '.sticker-accent-btn.for-sticker-keyboard:pressed {',
    '  background_color: @color_state_action_pressed;',
    '}',
    '.sticker-accent-btn.for-sticker-keyboard {',
    '  color: @color_sticker_accent_icon;',
    '}',
    '.label.for-query {',
    '  color: @color_gif_search_bar_query;',
    '  hint_color: @color_gif_search_bar_query_hint;',
    '}',
    '.mask.for-dashboard-key:pressed {',
    '  background_color: @color_state_dashboard_mask_pressed;',
    '}',
    '.mask.for-dashboard-key {',
    '  background_color: @color_state_dashboard_mask;',
    '}',
    '.divider.vertical.for-side-panel,',
    '.divider.for-numpad-big-panel {',
    '  color: @color_keyboard_separator_numpad;',
    '}',
    '.divider.horizontal.top.for-keyboard-base-area {',
    '  color: @color_keyboard_top_separator;',
    '  alpha: 0;',
    '}',
    '.divider.vertical.for-candidate-key {',
    '  color: @color_candidate_separator;',
    '  alpha: 0.3;',
    '}',
    '.divider.vertical.for-candidate-side-panel {',
    '  color: @color_candidate_panel_separator;',
    '}',
    '.scrollbar.horizontal.for-key-paging {',
    '  color: @color_key_paging_scrollbar;',
    '}',
    '.scrollbar.horizontal.for-key-paging {',
    '  background_color: @color_key_paging_scrollbar_background;',
    '}',
    '.icon.access-point-item {',
    '  color: @web_color_key_bg;',
    '  alpha: 1;',
    '}',
    '.background-icon.access-points-menu {',
    '  color: @color_access_points_menu_background;',
    '}',
    '.background.access-point-panel-item {',
    '  color: @web_color_key_bg;',
    '}',
    '.background.for-extension:activated {',
    '  background_color: @color_generic_extension_background_activated;',
    '}',
    '.background.for-extension {',
    '  background_color: @color_generic_extension_background;',
    '}',
    '.icon.keyboard_editing_edge {',
    '  color: @color_keyboard_editing_edge_disabled;',
    '}',
    '.keyboard_editing_overlay {',
    '  background_color: @color_keyboard_editing_overlay;',
    '}',
    '.icon.keyboard_editing_edge:activated {',
    '  color: @color_keyboard_editing_button_background;',
    '  alpha: 1;',
    '}',
    '.icon.keyboard_editing_button {',
    '  color: @color_keyboard_editing_button;',
    '  background_color: @color_keyboard_editing_button_background;',
    '  alpha: 1;',
    '}',
    '.icon.access-points-panel-item {',
    '  background_color: @color_access_point_panel_item_background;',
    '  alpha: 1;',
    '}',
    '.access-points-panel {',
    '  background_color: @color_access_points_panel_background;',
    '  alpha: 1;',
    '}',
    '.background.text-editing-body {',
    '  background_color: @color_background_text_editing_body;',
    '}',
    '.background.selected-key {',
    '  background_color: @color_state_action;',
    '}',
    '.label.text-editing-unactivate-key {',
    '  color: @color_label_text_editing_unactivate_key;',
    '  alpha: 0.75;',
    '}',
    '.icon.extension-tab {',
    '  color: @color_state_action;',
    '  alpha: 1;',
    '}',
    '.expand-access-points-hint {',
    '  background_color: @web_color_label;',
    '}',
    '.keytop.for-prime-header-tab:pressed {',
    '  background_color: @color_state_prime_header_tab_pressed;',
    '}',
    '/* Material rules */',
    '.icon {',
    '  color: @web_color_label;',
    '  alpha: 1;',
    '}',
    '.icon.active {',
    '  color: @web_color_accent;',
    '  alpha: 1;',
    '}',
    '.label.for-space-key {',
    '  color: @color_label_space_key;',
    '}',
    '.popup-item:pressed {',
    '  background_color: @color_state_popup_item_pressed;',
    '}',
    '.popup {',
    '  background_color: @color_popup_background;',
    '}',
    '/* material specific */',
    '.keytop.for-numpad-big-panel-holder {',
    '  background_color: @web_color_secondary_key_bg;',
    '  padding_ratio_left: 0;',
    '  padding_ratio_top: 0;',
    '  padding_ratio_right: 0;',
    '  padding_ratio_bottom: 0;',
    '}',
    '.track.for-gesture {',
    '  color: @web_color_accent;',
    '}',
    '.label.for-popup-item:pressed {',
    '  color: @color_state_popup_label_pressed;',
    '}',
    '.popup-item.for-action-popup:pressed {',
    '  background_color: @color_state_action_popup_pressed;',
    '}',
    '.popup-item.for-action-popup {',
    '  background_color: @color_state_action_popup;',
    '}',
    '.keytop {',
    '  background_shape: rectangle;',
    '  background_corner_radius: @default_background_corner_radius;',
    '}',
    '.keytop.for-space-bar,',
    '.keytop.for-candidate-key,',
    '.keytop.for-dashboard-key,',
    '.keytop.for-category-key,',
    '.keytop.transparent {',
    '  background_shape: "";',
    '}',
    '.background-icon.for-action-key.for-preview {',
    '  color: @web_color_accent;',
    '}',
    '.for-google-icon-background {',
    '  google_icon_background_color: @web_color_accent;',
    '}',
    '.for-google-icon-foreground {',
    '  color: @color_icon_action;',
    '}',
    '.voiceime-mic-icon {',
    '  color: @color_header_icon;',
    '  alpha: 1;',
    '}',
    '.tooltip.icon {',
    '  color: @web_color_accent;',
    '}',
    '.popup_v2 {',
    '  background_color: @color_popup_background;',
    '}',
    '/* begin of pill shaped key */',
    '.keytop.for-space-bar {',
    '  background_shape: rectangle;',
    '}',
    '.keytop.pill-shaped > .icon.for-action-key,',
    '.keytop.pill-shaped > .icon.for-action-key.for-action-default-key {',
    '  color: @default_pill_shaped_key_icon_color;',
    '}',
    '.keytop.pill-shaped > .icon.for-action-key:pressed,',
    '.keytop.pill-shaped > .icon.for-action-key.for-action-default-key:pressed {',
    '  color: @default_pill_shaped_key_icon_color_pressed;',
    '}',
    '.keytop.pill-shaped > .keytop.for-space-bar,',
    '.keytop.pill-shaped-tall {',
    '  background_color: @default_borderless_space_bar_color;',
    '}',
    '.keytop.pill-shaped > .keytop.for-space-bar:pressed,',
    '.keytop.pill-shaped-tall:pressed {',
    '  background_color: @default_borderless_space_bar_color_pressed;',
    '}',
    '/* end of pill shaped key */',
    ...(hasPattern ? patternBackgroundCss(config) : []),
    ...(useTexture ? gradientBackgroundCss(config, p) : []),
    '',
  ];

  return normalizeLf(lines.join('\n'));
}

/**
 * Literal Catppuccin PixelBoard v1.4.2 style_sheet_md2_border.css (BORDER flavor),
 * replacing only @def hex values (all resolved directly to literal hex, zero chained @def).
 */
export function generateStyleSheetMd2BorderCss(config: ThemeConfig): string {
  const p = resolvePalette(config);
  const cornerRadius = getCornerRadiusNum(config.keyShape);
  const edgeWidth = parseEdgeWidthNum(config);
  const edgeColor = edgeWidth > 0 ? p.border : '@web_color_key_bg';
  const darkEdgeColor =
    edgeWidth > 0 ? p.border : '@web_color_secondary_key_bg';

  const lines: string[] = [
    '.keytop {',
    '  elevation: 0;',
    '  shadow_color: @web_color_key_bg;',
    '}',
    '.keytop.for-candidate-key,',
    '.keytop.for-dashboard-key,',
    '.keytop.for-category-key {',
    '  elevation: 0;',
    '  shadow_color: @web_color_key_bg;',
    '}',
    '.keytop.transparent {',
    '  elevation: 0;',
    '  shadow_color: @web_color_key_bg;',
    '  background_color: @web_color_secondary_key_bg;',
    '}',
    '.keytop.transparent:pressed {',
    '  background_color: @web_color_secondary_key_bg;',
    '  shadow_color: @web_color_secondary_key_bg;',
    '  elevation: 0;',
    '  alpha: 0.4;',
    '}',
    '/* MD2 */',
    `@def color_state_border_key_action_pressed ${p.keyPressed};`,
    `@def color_state_border_key_action ${p.keyBg};`,
    `@def color_label_space_key ${p.textSec};`,
    `@def color_state_key_pressed ${p.keyPressed};`,
    `@def color_state_key ${p.keyBg};`,
    '/* temp */',
    `@def color_state_key_dark_pressed ${p.keyPressed};`,
    `@def color_state_key_dark ${p.keyAction};`,
    `@def internal_space_branding_color ${p.textSec};`,
    `@def default_bordered_key_dark_color_pressed ${p.keyPressed};`,
    `@def default_bordered_key_dark_color ${p.keyAction};`,
    `@def default_bordered_key_color_pressed ${p.keyPressed};`,
    `@def default_bordered_key_color ${p.keyBg};`,
    '/* begin of pill shaped key */',
    `@def default_pill_shaped_key_color ${p.keyAction};`,
    `@def default_pill_shaped_key_color_pressed ${p.keyPressed};`,
    `@def default_pill_shaped_key_label_color ${p.text};`,
    `@def default_pill_shaped_key_label_color_pressed ${p.text};`,
    '/* end of pill shaped key colors */',
    '.keytop,',
    '.keytop.for-numpad-big-panel {',
    '  elevation: 0;',
    '  shadow_color: @web_color_key_bg;',
    '}',
    '.keytop.for-space-bar {',
    `  background_corner_radius: ${cornerRadius};`,
    '  background_shape: rectangle;',
    `  edge_color: ${edgeColor};`,
    '  shadow_color: @web_color_key_bg;',
    '  elevation: 0;',
    '}',
    '.keytop.for-space-bar:pressed {',
    '  background_shape: rectangle;',
    `  background_corner_radius: ${cornerRadius};`,
    `  edge_color: ${edgeColor};`,
    '  shadow_color: @web_color_key_bg;',
    '  elevation: 0;',
    '}',
    '.keytop {',
    '  padding_ratio_left: 1;',
    '  padding_ratio_top: 1;',
    '  padding_ratio_right: 1;',
    '  padding_ratio_bottom: 1;',
    '  shadow_color: @web_color_key_bg;',
    '  elevation: 0;',
    `  edge_width: ${edgeWidth};`,
    // Sin edge_color aquí, Gboard reserva el grosor pero no pinta el borde en
    // letras, números y emoji: solo lo muestran Shift, espacio, Enter, etc.
    ...(edgeWidth > 0 ? [`  edge_color: ${edgeColor};`] : []),
    '}',
    // Las superficies que comparten .keytop pero no son teclas siguen sin borde.
    ...(edgeWidth > 0
      ? [
          '.keytop.for-candidate-key,',
          '.keytop.for-candidates-expansion-key,',
          '.keytop.for-dashboard-key,',
          '.keytop.for-category-key,',
          '.keytop.for-prime-header-tab,',
          '.keytop.for-numpad-big-panel-holder,',
          '.keytop.transparent {',
          '  edge_width: 0;',
          '}',
        ]
      : []),
    '.keytop:pressed {',
    `  edge_color: ${edgeColor};`,
    '  shadow_color: @web_color_key_bg;',
    '  elevation: 0;',
    '}',
    '.keytop.dark,',
    '.keytop.for-action-key {',
    `  edge_color: ${darkEdgeColor};`,
    '  shadow_color: @web_color_secondary_key_bg;',
    '  elevation: 0;',
    '}',
    '.keytop.for-numpad-big-panel-holder {',
    '  alpha: 0;',
    '  background_color: @web_color_secondary_key_bg;',
    '  padding_ratio_left: 0;',
    '  padding_ratio_top: 0;',
    '  padding_ratio_right: 0;',
    '  padding_ratio_bottom: 0;',
    '  shadow_color: @web_color_secondary_key_bg;',
    '  elevation: 0;',
    '}',
    '.divider.for-numpad-big-panel {',
    '  visibility: gone;',
    '}',
    '.keytop.dark.for-numpad-big-panel,',
    '.keytop.for-numpad-big-panel {',
    '  shadow_color: @web_color_key_bg;',
    '  elevation: 0;',
    '  background_color: @color_state_key_dark;',
    '  background_corner_radius: @default_background_corner_radius;',
    '}',
    '.keytop.dark.for-numpad,',
    '.keytop.for-numpad {',
    '  shadow_color: @web_color_key_bg;',
    '  elevation: 0;',
    '  padding_ratio_left: 1;',
    '  padding_ratio_top: 1;',
    '  padding_ratio_right: 1;',
    '  padding_ratio_bottom: 1;',
    '}',
    '.icon.for-keyboard-bottom-left-key {',
    '  color: @web_color_label;',
    '}',
    '.keytop.dark.for-scrollable-key-holder.for-numpad,',
    '.keytop.for-scrollable-key-holder.for-numpad {',
    '  background_color: @web_color_secondary_key_bg;',
    '  shadow_color: @web_color_secondary_key_bg;',
    '  elevation: 0;',
    '}',
    '.keytop.dark.for-scrollable-key-holder.for-numpad:pressed,',
    '.keytop.for-scrollable-key-holder.for-numpad:pressed {',
    '  background_color: @web_color_secondary_key_bg;',
    '  shadow_color: @web_color_secondary_key_bg;',
    '  elevation: 0;',
    '}',
    '.icon.for-action-key:pressed,',
    '.icon.for-action-key {',
    '  color: @color_icon_action;',
    '  alpha: 1;',
    '}',
    '.icon.for-action-key.for-action-default-key:pressed,',
    '.icon.for-action-key.for-action-default-key {',
    '  color: @color_icon_action;',
    '  alpha: 1;',
    '}',
    '.keytop.for-action-key:pressed {',
    '  background_color: @web_color_accent_pressed;',
    '  shadow_color: @web_color_accent_pressed;',
    '  elevation: 0;',
    '}',
    '.keytop.for-action-key {',
    '  background_color: @web_color_accent;',
    '  shadow_color: @web_color_accent;',
    '  elevation: 0;',
    '}',
    '.keytop.for-action-key.for-action-default-key:pressed {',
    '  background_color: @web_color_accent_pressed;',
    '  shadow_color: @web_color_accent_pressed;',
    '  elevation: 0;',
    '}',
    '.keytop.for-action-key.for-action-default-key {',
    '  background_color: @web_color_accent;',
    '  shadow_color: @web_color_accent;',
    '  elevation: 0;',
    '}',
    '/* begin of pill shaped key */',
    '.keytop.pill-shaped > .keytop.for-action-key,',
    '.keytop.pill-shaped > .keytop.for-action-key.for-action-default-key {',
    '  background_color: @web_color_accent;',
    '}',
    '.keytop.pill-shaped > .keytop.for-action-key:pressed,',
    '.keytop.pill-shaped > .keytop.for-action-key.for-action-default-key:pressed {',
    '  background_color: @web_color_accent_pressed;',
    '}',
    '/* end of pill shaped key */',
    ...(getKeyArt(config.texture) ? keyArtCss(config) : []),
    '',
  ];

  return normalizeLf(lines.join('\n'));
}

/**
 * Literal Catppuccin roundedkeys_patch_border.css (BORDER flavor rounded keys patch).
 */
export function generateRoundedKeysPatchCss(config: ThemeConfig): string {
  // Una esquina redondeada recortaría la plantilla y dejaría ver la franja.
  const radius = getKeyArt(config.texture) ? 0 : getCornerRadiusNum(config.keyShape);
  const lines = [
    '.keytop.for-space-bar,',
    '.keytop {',
    `  background_corner_radius: ${radius};`,
    '}',
    '.keytop.dark.for-numpad-big-panel,',
    '.keytop.for-numpad-big-panel {',
    `  background_corner_radius: ${radius};`,
    '}',
    '',
  ];
  return normalizeLf(lines.join('\n'));
}

function injectFreshId(metadataText: string, freshId: string): string {
  try {
    const parsed = JSON.parse(metadataText);
    parsed.id = freshId;
    return normalizeLf(JSON.stringify(parsed, null, 2) + '\n');
  } catch {
    return normalizeLf(metadataText);
  }
}

export async function buildThemeZipBlob(
  config: ThemeConfig,
  overrides?: ManualOverrides,
  uniqueSuffix?: number
): Promise<Blob> {
  const zip = new JSZip();
  const freshId = generateThemeId(uniqueSuffix);
  const includeRoundedPatch = config.exportCornerRadius !== false;

  const rawMetadata = overrides?.metadata ?? generateMetadataJson(config, freshId);
  const metadata = injectFreshId(rawMetadata, freshId);
  const variables = overrides?.variables ?? generateVariablesCss(config);
  const styleSheetMd2 =
    overrides?.styleSheetMd2 ?? generateStyleSheetMd2Css(config);
  const styleSheetMd2Border =
    overrides?.styleSheetMd2Border ?? generateStyleSheetMd2BorderCss(config);
  const roundedKeysPatch =
    overrides?.roundedKeysPatch ?? generateRoundedKeysPatchCss(config);

  // Strictly root-level files (zero subfolders), UTF-8 without BOM, LF line endings
  zip.file('metadata.json', toUtf8BytesNoBom(metadata));
  zip.file('variables.css', toUtf8BytesNoBom(variables));
  zip.file('style_sheet_md2.css', toUtf8BytesNoBom(styleSheetMd2));
  zip.file('style_sheet_md2_border.css', toUtf8BytesNoBom(styleSheetMd2Border));

  if (includeRoundedPatch) {
    zip.file('roundedkeys_patch_border.css', toUtf8BytesNoBom(roundedKeysPatch));
  }

  const needsTexture =
    config.texture.enabled || styleSheetMd2.includes('bg_texture');
  if (needsTexture) {
    const pngBlob = await generateBgTextureBlob(
      config.texture,
      getPatternHeader(config)
    );
    zip.file('bg_texture.png', pngBlob);
  }
  if (getKeyArt(config.texture)) {
    for (const { name, canvas } of renderKeyArtFiles(config)) {
      zip.file(name, await canvasToPngBlob(canvas, name));
    }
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
 * Audits metadata.json, variables.css, style_sheet_md2.css, style_sheet_md2_border.css,
 * and roundedkeys_patch_border.css against verified PixelBoard v1.4.2 / Gboard v18.8.3 rules.
 */
export function auditRboardTheme(
  config: ThemeConfig,
  files: GeneratedThemeFiles
): AuditCheck[] {
  const checks: AuditCheck[] = [];
  const includeRoundedPatch = config.exportCornerRadius !== false;

  // 1. Metadata JSON validity & exact reference fields
  let parsedMeta: Record<string, unknown> | null = null;
  try {
    parsedMeta = JSON.parse(files.metadata);
    const okVersion = parsedMeta?.format_version === 3;
    const okId =
      typeof parsedMeta?.id === 'string' && parsedMeta.id.startsWith('patcher_');
    const okName =
      typeof parsedMeta?.name === 'string' && parsedMeta.name.trim().length > 0;
    const baseSheets = Array.isArray(parsedMeta?.style_sheets)
      ? (parsedMeta.style_sheets as string[])
      : [];
    const okBaseSheets =
      baseSheets.includes('variables.css') &&
      baseSheets.includes('style_sheet_md2.css');
    const flavors = Array.isArray(parsedMeta?.flavors) ? parsedMeta.flavors : [];
    const okFlavor = flavors.some(
      (f: { type?: string; style_sheets?: string[] }) =>
        f?.type === 'BORDER' &&
        Array.isArray(f?.style_sheets) &&
        f.style_sheets.includes('style_sheet_md2_border.css') &&
        (!includeRoundedPatch ||
          f.style_sheets.includes('roundedkeys_patch_border.css'))
    );
    const okFlags =
      typeof parsedMeta?.is_light_theme === 'boolean' &&
      typeof parsedMeta?.prefer_key_border === 'boolean' &&
      typeof parsedMeta?.lock_key_border === 'boolean';

    const metaValid = okVersion && okName && okBaseSheets && okFlavor && okFlags;

    checks.push({
      id: 'meta-json',
      category: 'Metadatos',
      title: 'Esquema metadata.json v3 (PixelBoard v1.4.2)',
      detail: metaValid
        ? 'format_version: 3, style_sheets [variables.css, style_sheet_md2.css] y flavor BORDER verificado.'
        : 'Falta format_version: 3, nombre, banderas booleanas, style_sheets MD2 o flavor BORDER.',
      status: metaValid ? 'pass' : 'fail',
    });

    checks.push({
      id: 'meta-id',
      category: 'Metadatos',
      title: 'ID unico anti-cache (patcher_<timestamp>)',
      detail: okId
        ? `Prefijo valido (${String(parsedMeta?.id)}). Se regenerara al exportar.`
        : 'El campo id debe iniciar por "patcher_" seguido de timestamp.',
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

  // 2. Literal hex colors (#RRGGBB for 100% opaque, #RRGGBBAA for translucent) & ZERO chained @def
  const allCssTexts = [
    files.variables,
    files.styleSheetMd2,
    files.styleSheetMd2Border,
    ...(includeRoundedPatch ? [files.roundedKeysPatch] : []),
  ];
  const combinedCss = allCssTexts.join('\n');
  const withoutComments = combinedCss.replace(/\/\*[\s\S]*?\*\//g, '');
  const hashTokens = withoutComments.match(/#[0-9a-fA-F]+/g) || [];
  const invalidHex = hashTokens.filter(
    (h) => !/^#([0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(h)
  );
  const opaque8Digit = hashTokens.filter((h) => /^#[0-9a-fA-F]{6}FF$/i.test(h));
  const isSolidTheme = config.colors.color_base_bg.alpha >= 100;
  // Con textura, las capas que van sobre la imagen llevan #00000000 a propósito.
  const solid8Digit = isSolidTheme && !hasActivePattern(config.texture)
    ? hashTokens.filter(
        (h) =>
          h.length === 9 && !(config.texture.enabled && h === '#00000000')
      )
    : [];
  const hasRgbaFunc = /\b(rgba?|hsla?)\s*\(/i.test(withoutComments);
  const chainedDefs =
    withoutComments.match(/@def\s+[a-zA-Z0-9_-]+\s+@[a-zA-Z0-9_-]+\s*;/g) || [];

  const hexOk =
    invalidHex.length === 0 &&
    opaque8Digit.length === 0 &&
    solid8Digit.length === 0 &&
    !hasRgbaFunc &&
    chainedDefs.length === 0;

  checks.push({
    id: 'hex-and-defs',
    category: 'Colores Hex',
    title: 'Hex literales (#RRGGBB opaco / #RRGGBBAA translúcido) sin @def encadenados',
    detail: hexOk
      ? `${hashTokens.length} valores hex verificados (${isSolidTheme ? '0 de 8 dígitos en tema sólido' : 'alfa al final #RRGGBBAA'}) y 0 @def encadenados.`
      : `Errores: ${invalidHex.length} hex inválidos, ${opaque8Digit.length} con FF redundante, ${solid8Digit.length} de 8 dígitos en tema sólido, ${chainedDefs.length} @def encadenados${hasRgbaFunc ? ', funciones rgb/rgba' : ''}.`,
    status: hexOk ? 'pass' : 'fail',
  });

  // 3. Strictly native Gboard MD2 properties & syntax (no web CSS, no :not(:pressed), no dp units, ASCII comments)
  const bannedPatterns: Array<{ label: string; regex: RegExp }> = [
    { label: 'backdrop-filter', regex: /\bbackdrop-filter\s*:/i },
    { label: 'box-shadow', regex: /\bbox-shadow\s*:/i },
    { label: 'background-color (guion)', regex: /\bbackground-color\s*:/i },
    { label: 'border-color (guion)', regex: /\bborder-color\s*:/i },
    { label: 'border-width (guion)', regex: /\bborder-width\s*:/i },
    { label: 'border_color (no MD2)', regex: /\bborder_color\s*:/i },
    { label: 'border_width (no MD2)', regex: /\bborder_width\s*:/i },
    { label: 'border-radius', regex: /\bborder-radius\s*:/i },
    { label: 'opacity', regex: /\bopacity\s*:/i },
    { label: ':not(:pressed)', regex: /:not\s*\(/i },
    { label: 'unidad dp', regex: /:\s*\d+(?:\.\d+)?dp\s*;/i },
  ];
  const foundBanned = bannedPatterns
    .filter((p) => p.regex.test(withoutComments))
    .map((p) => p.label);

  const comments = combinedCss.match(/\/\*[\s\S]*?\*\//g) || [];
  const hasSpecialCommentChars = comments.some((c) => /[^\x20-\x7E\n\t]/.test(c));

  checks.push({
    id: 'native-css',
    category: 'CSS Nativo',
    title: 'Sintaxis exclusiva PixelBoard / Gboard v18 MD2',
    detail:
      foundBanned.length === 0 && !hasSpecialCommentChars
        ? 'Solo propiedades y selectores verificados (background_color, edge_color, edge_width, background_corner_radius numerico, comentarios ASCII).'
        : `Sintaxis no soportada detectada: ${[
            ...foundBanned,
            ...(hasSpecialCommentChars ? ['comentarios con simbolos especiales'] : []),
          ].join(', ')}.`,
    status: foundBanned.length === 0 && !hasSpecialCommentChars ? 'pass' : 'fail',
  });

  // 4. Mandatory MD2 selectors coverage
  const missingMandatory = MANDATORY_MD2_SELECTORS.filter((sel) => {
    const escaped = sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|[\\s,])${escaped}(?=\\s*[,{])`, 'm');
    return !regex.test(withoutComments);
  });

  const presentEnhanced = ENHANCED_MD2_SELECTORS.filter((sel) => {
    const escaped = sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|[\\s,])${escaped}(?=\\s*[,{])`, 'm');
    return regex.test(withoutComments);
  });

  checks.push({
    id: 'selectors-coverage',
    category: 'Selectores',
    title: `Selectores MD2 base (${MANDATORY_MD2_SELECTORS.length - missingMandatory.length}/${MANDATORY_MD2_SELECTORS.length}) + pill/preview (${presentEnhanced.length}/${ENHANCED_MD2_SELECTORS.length})`,
    detail:
      missingMandatory.length === 0
        ? 'Todos los selectores reales (.keytop, .keytop.dark, .keytop.for-action-key, .keytop.pill-shaped, .icon.for-action-key, .popup_v2).'
        : `Faltan selectores MD2 base: ${missingMandatory.slice(0, 5).join(', ')}.`,
    status: missingMandatory.length === 0 ? 'pass' : 'warn',
  });

  // 5. ZIP root structure + UTF-8 no BOM + LF
  const allTexts = [files.metadata, ...allCssTexts];
  const hasCrlf = allTexts.some((t) => t.includes('\r'));
  const hasBom = allTexts.some((t) => t.startsWith('\uFEFF'));
  const referencesTexture = /\bbg_texture\b/.test(withoutComments);
  const rootFiles = [
    'metadata.json',
    'variables.css',
    'style_sheet_md2.css',
    'style_sheet_md2_border.css',
    ...(includeRoundedPatch ? ['roundedkeys_patch_border.css'] : []),
    ...(referencesTexture || config.texture.enabled ? ['bg_texture.png'] : []),
    ...(getKeyArt(config.texture) ? KEY_ART_FILES : []),
  ];

  checks.push({
    id: 'zip-root',
    category: 'Estructura ZIP',
    title: 'Raiz plana sin subcarpetas (UTF-8 sin BOM, LF)',
    detail:
      hasCrlf || hasBom
        ? 'Se detecto CRLF o BOM en edicion manual; se normalizara a UTF-8 sin BOM y LF al exportar.'
        : `Raiz del .zip: ${rootFiles.join(', ')}.`,
    status:
      referencesTexture && !config.texture.enabled
        ? 'warn'
        : hasCrlf || hasBom
          ? 'warn'
          : 'pass',
  });

  // 6. WCAG Contrast check (key, :pressed, popup, spacebar, Enter & accentPressed)
  const refBackdrop = config.is_light_theme ? '#E8ECF2' : '#12141A';
  const baseComposite = compositeTokenOverBg(
    config.colors.color_base_bg,
    refBackdrop
  );
  const baseHex = rgbToHex6(baseComposite);

  const keyRgb = compositeTokenOverBg(config.colors.color_key_bg, baseHex);
  const keyHex = rgbToHex6(keyRgb);
  const textRgb = compositeTokenOverBg(config.colors.color_text, keyHex);
  const ratio = getContrastRatio(textRgb, keyRgb);

  const pressedRgb = compositeTokenOverBg(
    config.colors.color_key_pressed,
    baseHex
  );
  const pressedTextRgb = compositeTokenOverBg(
    config.colors.color_text,
    rgbToHex6(pressedRgb)
  );
  const pressedRatio = getContrastRatio(pressedTextRgb, pressedRgb);

  const popupRgb = compositeTokenOverBg(config.colors.color_popup_bg, baseHex);
  const popupTextRgb = compositeTokenOverBg(
    config.colors.color_text,
    rgbToHex6(popupRgb)
  );
  const popupRatio = getContrastRatio(popupTextRgb, popupRgb);

  const spacebarTextRgb = compositeTokenOverBg(
    config.colors.color_text_sec,
    keyHex
  );
  // Con teclas mecánicas, el espacio y la flecha de Enter tienen sus propios colores.
  const mech = getMech(config);
  const spacebarRatio = mech
    ? getContrastRatio(hexToRgb(mechSpaceInk(mech)), hexToRgb(mech.espacio))
    : getContrastRatio(spacebarTextRgb, keyRgb);

  const accentHex = config.colors.color_accent.hex;
  const accentTextHex = mech ? mech.flechaEnter : getReadableOnColor(accentHex);
  const accentRgb = compositeTokenOverBg(config.colors.color_accent, baseHex);
  const accentRatio = getContrastRatio(hexToRgb(accentTextHex), accentRgb);

  const accentPressedToken = makeToken(
    deriveAccentPressedHex(config).slice(0, 7),
    config.colors.color_accent.alpha
  );
  const accentPressedRgb = compositeTokenOverBg(accentPressedToken, baseHex);
  const accentPressedRatio = getContrastRatio(
    hexToRgb(accentTextHex),
    accentPressedRgb
  );

  const primaryPairs = [
    { label: 'teclas', ratio },
    { label: 'Enter', ratio: accentRatio },
    { label: 'accentPressed', ratio: accentPressedRatio },
  ];
  const primaryMin = Math.min(...primaryPairs.map((p) => p.ratio));
  const primaryLow = primaryPairs
    .filter((p) => p.ratio < 4.5)
    .map((p) => `${p.label} (${p.ratio.toFixed(2)}:1)`);

  const contrastStatus: AuditCheck['status'] =
    primaryMin >= 4.5 ? 'pass' : primaryMin >= 3.0 ? 'warn' : 'fail';

  checks.push({
    id: 'wcag-contrast',
    category: 'Contraste',
    title: `Teclas (${ratio.toFixed(2)}:1) · Enter (${accentRatio.toFixed(2)}:1 / :pressed ${accentPressedRatio.toFixed(2)}:1)`,
    detail:
      primaryLow.length === 0
        ? `Cumple WCAG AA en teclas, Enter y accentPressed con auto-contraste (${accentTextHex}).`
        : primaryMin >= 3.0
          ? `Contraste justo (< 4.5:1) en: ${primaryLow.join(', ')}. Considera ajustar luminosidad.`
          : `Contraste bajo (< 3.0:1) en: ${primaryLow.join(', ')}. Las etiquetas pueden resultar poco legibles.`,
    status: contrastStatus,
  });

  const hasTwoToneHeader =
    config.colors.color_bar_bg.hex.toUpperCase() !==
      config.colors.color_base_bg.hex.toUpperCase() ||
    config.colors.color_bar_bg.alpha !== config.colors.color_base_bg.alpha;
  const effectiveBarToken = hasTwoToneHeader
    ? config.colors.color_bar_bg
    : config.colors.color_base_bg;
  const headerRgb = compositeTokenOverBg(effectiveBarToken, refBackdrop);
  const headerIconBase = compositeTokenOverBg(
    config.colors.color_text,
    rgbToHex6(headerRgb)
  );
  const headerTextRatio = getContrastRatio(headerIconBase, headerRgb);
  const patternHeader = getPatternHeader(config);
  const headerIconFallback = getReadableOnColor(rgbToHex6(headerRgb));
  const headerRatio = patternHeader
    ? getContrastRatio(hexToRgb(patternHeader.text), headerRgb)
    : headerTextRatio >= 4.5
      ? headerTextRatio
      : getContrastRatio(hexToRgb(headerIconFallback), headerRgb);

  const statePairs = [
    { label: ':pressed', ratio: pressedRatio },
    { label: 'popup', ratio: popupRatio },
    { label: 'spacebar', ratio: spacebarRatio },
    { label: 'header', ratio: headerRatio },
  ];
  const statesMin = Math.min(...statePairs.map((p) => p.ratio));
  const statesLow = statePairs
    .filter((p) => p.ratio < 4.5)
    .map((p) => `${p.label} (${p.ratio.toFixed(2)}:1)`);

  const statesStatus: AuditCheck['status'] =
    statesMin >= 4.5 ? 'pass' : statesMin >= 3.0 ? 'warn' : 'fail';

  checks.push({
    id: 'wcag-contrast-states',
    category: 'Contraste',
    title: `Estados :pressed (${pressedRatio.toFixed(2)}:1) · popup (${popupRatio.toFixed(2)}:1) · spacebar (${spacebarRatio.toFixed(2)}:1) · header (${headerRatio.toFixed(2)}:1)`,
    detail:
      statesLow.length === 0
        ? 'Cumple WCAG AA en teclas pulsadas (:pressed), burbuja popup, barra espaciadora e iconos de cabecera (voz/menu).'
        : statesMin >= 3.0
          ? `Contraste justo (< 4.5:1) en: ${statesLow.join(', ')}.`
          : `Contraste bajo (< 3.0:1) en: ${statesLow.join(', ')}. Ajusta fondo o texto para mantener legibilidad.`,
    status: statesStatus,
  });

  return checks;
}

/**
 * Imports an existing PixelBoard / Rboard v3 .zip file into ThemeConfig + overrides.
 * Supports both modern MD2 reference files (variables.css, style_sheet_md2*.css, roundedkeys_patch_border.css)
 * and legacy style_sheet.css fallback.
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
    return entry ? normalizeLf(await entry.async('text')) : undefined;
  };

  const metadataText = await readText('metadata.json');
  const variablesText = await readText('variables.css');
  const styleSheetMd2Text = await readText('style_sheet_md2.css');
  const styleSheetMd2BorderText = await readText('style_sheet_md2_border.css');
  const roundedKeysPatchText = await readText('roundedkeys_patch_border.css');
  const legacyStyleSheetText = await readText('style_sheet.css');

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

  const parsedColors: Partial<ThemeConfig['colors']> = {};
  const parseDefsInto = (
    css: string,
    map: Record<string, keyof ThemeConfig['colors']>
  ) => {
    const defRegex =
      /@def\s+([a-zA-Z0-9_]+)\s+(#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8}))\s*;/g;
    let m: RegExpExecArray | null;
    while ((m = defRegex.exec(css)) !== null) {
      const targetKey = map[m[1]];
      if (targetKey) {
        const tok = rgbaHexToToken(m[2]);
        if (tok) parsedColors[targetKey] = tok;
      }
    }
  };

  if (variablesText) {
    overrides.variables = variablesText;
    parseDefsInto(variablesText, {
      web_color_bg: 'color_base_bg',
      web_color_label: 'color_text',
      web_color_accent: 'color_accent',
      web_color_key_bg: 'color_key_bg',
      web_color_key_bg_pressed: 'color_key_pressed',
      web_color_secondary_key_bg: 'color_key_action',
    });
  }

  if (styleSheetMd2Text) {
    overrides.styleSheetMd2 = styleSheetMd2Text;
    const patternMatch = styleSheetMd2Text.match(
      /\/\* pixelboard-pattern ([a-z]+)((?: [0-9A-F]{6})+) \*\//
    );
    const pattern = patternMatch && {
      id: patternMatch[1] as ThemePatternId,
      colors: patternMatch[2].trim().split(' ').map((hex) => `#${hex}`),
    };
    const base = styleSheetMd2Text.match(/@def color_base (#[0-9A-F]{6})/)?.[1];
    if (pattern && base && isKnownPattern(pattern)) {
      config.texture = {
        enabled: true,
        topColor: base,
        topAlpha: 100,
        bottomColor: base,
        bottomAlpha: 100,
        noiseIntensity: 0,
        sheenIntensity: 0,
        pattern,
      };
    }
    const texture = styleSheetMd2Text.match(
      /\/\* pixelboard-texture ([0-9A-F]{6})\/(\d+(?:\.\d+)?) ([0-9A-F]{6})\/(\d+(?:\.\d+)?) (\d+(?:\.\d+)?) (\d+(?:\.\d+)?) \*\//
    );
    if (texture) {
      config.texture = {
        enabled: true,
        topColor: `#${texture[1]}`,
        topAlpha: Number(texture[2]),
        bottomColor: `#${texture[3]}`,
        bottomAlpha: Number(texture[4]),
        noiseIntensity: Number(texture[5]),
        sheenIntensity: Number(texture[6]),
      };
    }
    parseDefsInto(styleSheetMd2Text, {
      color_base: 'color_base_bg',
      color_header: 'color_bar_bg',
      color_expression_footer_background: 'color_panel_bg',
      color_popup_background: 'color_popup_bg',
      color_label: 'color_text',
      color_label_secondary: 'color_text_sec',
      color_state_action: 'color_accent',
    });
  } else if (legacyStyleSheetText) {
    const legacyMap: Record<string, keyof ThemeConfig['colors']> = {};
    for (const f of COLOR_FIELDS_META) {
      legacyMap[f.key] = f.key;
    }
    parseDefsInto(legacyStyleSheetText, legacyMap);
  }

  if (styleSheetMd2BorderText) {
    overrides.styleSheetMd2Border = styleSheetMd2BorderText;
    parseDefsInto(styleSheetMd2BorderText, {
      color_state_key: 'color_key_bg',
      color_state_key_pressed: 'color_key_pressed',
      color_state_key_dark: 'color_key_action',
    });
  }

  if (roundedKeysPatchText) {
    overrides.roundedKeysPatch = roundedKeysPatchText;
    const radiusMatch = roundedKeysPatchText.match(
      /background_corner_radius\s*:\s*(\d+)/
    );
    if (radiusMatch) {
      const num = parseInt(radiusMatch[1], 10);
      if (num <= 3) config.keyShape = 'rectangular';
      else if (num >= 12) config.keyShape = 'expressive';
      else config.keyShape = 'rounded';
    }
  }

  const enter = styleSheetMd2Text?.match(/\/\* pixelboard-enter ([0-9A-F]{6}) \*\//)?.[1];
  if (enter) parsedColors.color_accent = makeToken(`#${enter}`, 100);

  if (Object.keys(parsedColors).length > 0) {
    config.colors = parsedColors as ThemeConfig['colors'];
  }

  return { config, overrides };
}
