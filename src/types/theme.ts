export type KeyShape = 'rounded' | 'rectangular' | 'expressive';

export type BorderWidthOption = '0dp' | '0.5dp' | '1dp' | '1.5dp' | '2dp';

export type PresetCategory =
  | 'Todos'
  | 'Premium'
  | 'Exclusivos'
  | 'Mecánicos'
  | 'Glass'
  | 'Sólido'
  | 'Metálico'
  | 'Neón'
  | 'Pastel'
  | 'OS'
  | 'Expressive'
  | 'Liquid';

export interface ColorToken {
  hex: string; // #RRGGBB uppercase
  alpha: number; // 0 to 100
}

export interface ThemeColors {
  color_base_bg: ColorToken;
  color_bar_bg: ColorToken;
  color_key_bg: ColorToken;
  color_key_pressed: ColorToken;
  color_key_action: ColorToken;
  color_accent: ColorToken;
  color_popup_bg: ColorToken;
  color_panel_bg: ColorToken;
  color_text: ColorToken;
  color_text_sec: ColorToken;
  color_border: ColorToken;
}

export type ThemePatternId =
  | 'tinta'
  | 'esquirlas'
  | 'plancton'
  | 'eclipse'
  | 'orquidea'
  | 'barro'
  | 'talavera'
  | 'cempasuchil'
  | 'maiz'
  | 'nopal'
  | 'zen'
  | 'semitono'
  | 'terrazo'
  | 'helechos'
  | 'cotas'
  | 'chicle'
  | 'limonada'
  | 'ondas'
  | 'formas'
  | 'abanicos'
  | 'papelpicado'
  | 'barrooaxaca'
  | 'chaquira'
  | 'alebrijes'
  | 'maicitos'
  | 'mecanico';

export interface ThemePatternConfig {
  id: ThemePatternId;
  colors: string[]; // #RRGGBB
}

export interface ThemeTextureConfig {
  enabled: boolean;
  topColor: string; // #RRGGBB
  topAlpha: number; // 0-100
  bottomColor: string; // #RRGGBB
  bottomAlpha: number; // 0-100
  noiseIntensity: number; // 0-100
  sheenIntensity: number; // 0-100
  /** Dibujo mate opaco sobre el degradado; solo lo usan los temas Exclusivos. */
  pattern?: ThemePatternConfig;
}

export interface ThemeConfig {
  name: string;
  author?: string;
  is_light_theme: boolean;
  prefer_key_border: boolean;
  lock_key_border: boolean;
  keyShape: KeyShape;
  exportCornerRadius?: boolean;
  borderWidth: BorderWidthOption;
  colors: ThemeColors;
  texture: ThemeTextureConfig;
}

export type ThemeFileKey =
  | 'metadata'
  | 'variables'
  | 'styleSheetMd2'
  | 'styleSheetMd2Border'
  | 'roundedKeysPatch';

export interface ManualOverrides {
  metadata?: string;
  variables?: string;
  styleSheetMd2?: string;
  styleSheetMd2Border?: string;
  roundedKeysPatch?: string;
}

export interface SavedTheme {
  uid: string;
  savedAt: number;
  config: ThemeConfig;
  manualOverrides?: ManualOverrides;
}

export interface ThemePreset {
  id: string;
  name: string;
  category: Exclude<PresetCategory, 'Todos'>;
  isPremium?: boolean;
  subtitle: string;
  config: ThemeConfig;
}

export type AuditStatus = 'pass' | 'warn' | 'fail';

export interface AuditCheck {
  id: string;
  title: string;
  detail: string;
  status: AuditStatus;
  category: 'Metadatos' | 'Colores Hex' | 'CSS Nativo' | 'Selectores' | 'Estructura ZIP' | 'Contraste';
}

export interface ColorFieldMeta {
  key: keyof ThemeColors;
  label: string;
  hint: string;
  group: 'Superficies' | 'Teclas' | 'Tipografía y Bordes';
}
