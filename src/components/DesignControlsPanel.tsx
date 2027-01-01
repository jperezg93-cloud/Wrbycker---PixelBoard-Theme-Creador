import React, { useState } from 'react';
import {
  Camera,
  ChevronDown,
  ImagePlus,
  Layers,
  RotateCcw,
  Upload,
  Wand2,
} from 'lucide-react';
import {
  BorderWidthOption,
  ColorToken,
  KeyShape,
  ThemeColors,
  ThemeConfig,
} from '../types/theme';
import { tokenToCssRgba } from '../utils/color';
import { mechColorLabels } from '../utils/mechKey';
import { PATTERN_SIZE, isKnownPattern } from '../utils/patterns';
import { COLOR_FIELDS_META, getCornerRadiusDp } from '../utils/rboard';
import { ColorControlRow } from './ColorControlRow';

export type DesignSectionFilter = 'all' | 'design' | 'color' | 'background';

interface DesignControlsPanelProps {
  config: ThemeConfig;
  texturePreviewUrl: string;
  sectionFilter?: DesignSectionFilter;
  customWallpaperUrl?: string | null;
  onUploadWallpaper?: (url: string) => void;
  onExtractPaletteFromWallpaper?: (imageUrl: string) => void;
  onExportShowcaseCard?: () => void;
  isExportingCard?: boolean;
  onUpdateConfig: (patch: Partial<ThemeConfig>) => void;
  onUpdateColor: (key: keyof ThemeColors, next: ColorToken) => void;
  onUpdateTexture: (patch: Partial<ThemeConfig['texture']>) => void;
  onGenerateFromSeed: (seedHex: string, translucent: boolean) => void;
  onResetCurrent: () => void;
  onImportZip: (file: File) => void;
}

const BORDER_WIDTHS: BorderWidthOption[] = [
  '0dp',
  '0.5dp',
  '1dp',
  '1.5dp',
  '2dp',
];

const KEY_SHAPES: Array<{ value: KeyShape; label: string; technical?: boolean }> = [
  { value: 'rounded', label: 'Material 3', technical: true },
  { value: 'rectangular', label: 'Rectangular' },
  { value: 'expressive', label: 'Expresivo' },
];

const QUICK_SEED_SWATCHES = [
  '#7239FC',
  '#75EBCB',
  '#D71920',
  '#0A84FF',
  '#F59E0B',
  '#34D399',
  '#FF2A85',
  '#94A3B8',
] as const;

type ColorGroupName = 'Superficies' | 'Teclas' | 'Tipografía y Bordes';

const DEFAULT_WALLPAPER = './wallpapers/aurora.jpg';

const MintToggle: React.FC<{
  checked: boolean;
  onToggle: () => void;
  ariaLabel: string;
}> = ({ checked, onToggle, ariaLabel }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    onClick={onToggle}
    className="flex min-h-[44px] min-w-[52px] items-center justify-end cursor-pointer shrink-0"
  >
    <span
      className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${
        checked ? 'bg-[#75EBCB]' : 'bg-[#262B3A]'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 rounded-full transition-transform ${
          checked
            ? 'translate-x-6 bg-[#0B0E19]'
            : 'translate-x-1 bg-slate-200'
        }`}
      />
    </span>
  </button>
);

export const DesignControlsPanel: React.FC<DesignControlsPanelProps> = ({
  config,
  texturePreviewUrl,
  sectionFilter = 'all',
  customWallpaperUrl,
  onUploadWallpaper,
  onExtractPaletteFromWallpaper,
  onExportShowcaseCard,
  isExportingCard,
  onUpdateConfig,
  onUpdateColor,
  onUpdateTexture,
  onGenerateFromSeed,
  onResetCurrent,
  onImportZip,
}) => {
  const [seedHex, setSeedHex] = useState(config.colors.color_accent.hex);
  const [openColorGroups, setOpenColorGroups] = useState<
    Record<ColorGroupName, boolean>
  >({
    Superficies: true,
    Teclas: false,
    'Tipografía y Bordes': false,
  });

  const groups: ColorGroupName[] = [
    'Superficies',
    'Teclas',
    'Tipografía y Bordes',
  ];

  const toggleColorGroup = (group: ColorGroupName) => {
    setOpenColorGroups((prev) => ({ ...prev, [group]: !prev[group] }));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportZip(file);
    }
    e.target.value = '';
  };

  const handleWallpaperUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onUploadWallpaper) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUploadWallpaper(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const exportRadius = config.exportCornerRadius !== false;
  const radii = getCornerRadiusDp(config.keyShape);
  const isMobileSlice = sectionFilter !== 'all';
  const showDesign = sectionFilter === 'all' || sectionFilter === 'design';
  const showColor = sectionFilter === 'all' || sectionFilter === 'color';
  const pattern = isKnownPattern(config.texture.pattern)
    ? config.texture.pattern
    : null;
  const patternLabels =
    pattern?.id === 'mecanico' ? mechColorLabels(pattern.colors.length) : null;
  const showBackground =
    sectionFilter === 'all' || sectionFilter === 'background';

  const cardClass = isMobileSlice
    ? 'rounded-2xl border border-[#1E2538] bg-[#121626] p-4'
    : 'p-5 border-b border-[#1E2538] last:border-b-0';

  const wrapperClass = isMobileSlice
    ? 'flex flex-col gap-4'
    : 'flex flex-col border-b border-[#1E2538] lg:border-b-0 lg:border-r bg-[#121626] lg:h-[calc(100vh-120px)] lg:overflow-y-auto';

  const activeWallpaper = customWallpaperUrl || DEFAULT_WALLPAPER;

  return (
    <aside className={wrapperClass}>
      {/* ======================================================
          DISEÑO DE TECLAS Y METADATOS
         ====================================================== */}
      {showDesign && (
        <>
          <section className={cardClass}>
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="text-sm font-semibold text-white">
                Diseño de teclas
              </h2>
              <span
                translate="no"
                className="notranslate font-mono text-[11px] text-slate-400 tabular-nums"
              >
                {radii.key} / {radii.action}
              </span>
            </div>

            <div className="space-y-4">
              {/* Key Shape Segmented Control */}
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#0B0E19] p-1 border border-[#1E2538]">
                {KEY_SHAPES.map((shape) => (
                  <button
                    key={shape.value}
                    type="button"
                    onClick={() => onUpdateConfig({ keyShape: shape.value })}
                    className={`flex min-h-[44px] lg:min-h-[36px] items-center justify-center rounded-lg px-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      config.keyShape === shape.value
                        ? 'bg-[#262B3A] text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span
                      translate={shape.technical ? 'no' : undefined}
                      className={shape.technical ? 'notranslate' : undefined}
                    >
                      {shape.label}
                    </span>
                  </button>
                ))}
              </div>

              {/* Border Width Selector */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-1 mb-2">
                  <span className="text-xs font-medium text-slate-300">
                    Ancho de borde
                  </span>
                  <span
                    translate="no"
                    className="notranslate font-mono text-[10px] text-slate-500"
                  >
                    style_sheet_md2_border.css
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1 rounded-xl bg-[#0B0E19] p-1 border border-[#1E2538]">
                  {BORDER_WIDTHS.map((bw) => (
                    <button
                      key={bw}
                      type="button"
                      onClick={() => onUpdateConfig({ borderWidth: bw })}
                      className={`flex min-h-[44px] lg:min-h-[34px] items-center justify-center rounded-lg font-mono text-xs lg:text-[11px] tabular-nums transition-colors whitespace-nowrap cursor-pointer ${
                        config.borderWidth === bw
                          ? 'bg-[#7239FC] text-white font-semibold'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <span translate="no" className="notranslate">
                        {bw}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Primary Switches with #75EBCB active state */}
              <div className="divide-y divide-[#1E2538] border-t border-[#1E2538] pt-1">
                <div className="flex items-center justify-between gap-3 py-1.5">
                  <div className="min-w-0 flex-1">
                    <span className="block text-[13px] font-medium text-slate-100">
                      Bordes activos
                    </span>
                    <span className="block text-[11px] text-slate-400">
                      Muestra contorno por defecto en las teclas
                    </span>
                  </div>
                  <MintToggle
                    checked={config.prefer_key_border}
                    onToggle={() =>
                      onUpdateConfig({
                        prefer_key_border: !config.prefer_key_border,
                      })
                    }
                    ariaLabel="Activar o desactivar bordes de tecla"
                  />
                </div>

                <div className="flex items-center justify-between gap-3 py-1.5">
                  <div className="min-w-0 flex-1">
                    <span className="block text-[13px] font-medium text-slate-100">
                      Tema claro
                    </span>
                    <span className="block text-[11px] text-slate-400">
                      {config.is_light_theme
                        ? 'Modo día activo para superficies claras'
                        : 'Modo noche activo para superficies oscuras'}
                    </span>
                  </div>
                  <MintToggle
                    checked={config.is_light_theme}
                    onToggle={() =>
                      onUpdateConfig({
                        is_light_theme: !config.is_light_theme,
                      })
                    }
                    ariaLabel="Alternar entre tema claro y tema oscuro"
                  />
                </div>

                <div className="flex items-center justify-between gap-3 py-1.5">
                  <div className="min-w-0 flex-1">
                    <span className="block text-[13px] font-medium text-slate-100">
                      Bloquear cambio de bordes
                    </span>
                    <span
                      translate="no"
                      className="notranslate block font-mono text-[10px] text-slate-500"
                    >
                      lock_key_border
                    </span>
                  </div>
                  <MintToggle
                    checked={config.lock_key_border}
                    onToggle={() =>
                      onUpdateConfig({
                        lock_key_border: !config.lock_key_border,
                      })
                    }
                    ariaLabel="Bloquear cambio de bordes"
                  />
                </div>

                <div className="flex items-center justify-between gap-3 pt-1.5">
                  <div className="min-w-0 flex-1">
                    <span className="block text-[13px] font-medium text-slate-100">
                      Exportar esquinas redondeadas
                    </span>
                    <span
                      translate="no"
                      className="notranslate block font-mono text-[10px] text-slate-500 break-all"
                    >
                      background_corner_radius
                    </span>
                  </div>
                  <MintToggle
                    checked={exportRadius}
                    onToggle={() =>
                      onUpdateConfig({ exportCornerRadius: !exportRadius })
                    }
                    ariaLabel="Exportar radio de esquinas en CSS"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Metadatos del Tema */}
          <section className={cardClass}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h2 className="text-sm font-semibold text-white">
                Metadatos del tema
              </h2>
              <div className="flex items-center gap-2">
                <label
                  className="flex min-h-[44px] lg:min-h-[32px] items-center gap-1.5 rounded-xl lg:rounded-lg border border-[#1E2538] bg-[#0B0E19] px-3 text-xs font-medium text-slate-200 hover:bg-white/8 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  title="Importar un tema .zip existente para editarlo"
                >
                  <Upload className="h-3.5 w-3.5 text-[#75EBCB]" />
                  <span>
                    Importar{' '}
                    <span translate="no" className="notranslate font-mono">
                      .zip
                    </span>
                  </span>
                  <input
                    type="file"
                    accept=".zip"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>
                <button
                  type="button"
                  onClick={onResetCurrent}
                  className="flex h-11 w-11 lg:h-8 lg:w-8 items-center justify-center rounded-xl lg:rounded-lg border border-[#1E2538] bg-[#0B0E19] text-slate-300 hover:bg-white/8 hover:text-white transition-colors cursor-pointer shrink-0"
                  title="Restablecer valores"
                  aria-label="Restablecer valores"
                >
                  <RotateCcw className="h-4 w-4 lg:h-3.5 lg:w-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="theme-name-input"
                  className="block text-xs font-medium text-slate-400 mb-1.5"
                >
                  Nombre del tema
                </label>
                <input
                  id="theme-name-input"
                  type="text"
                  value={config.name}
                  onChange={(e) => onUpdateConfig({ name: e.target.value })}
                  placeholder="Ej. Mi teclado oscuro"
                  className="h-11 lg:h-9 w-full rounded-xl lg:rounded-lg border border-[#1E2538] bg-[#0B0E19] px-3 text-sm lg:text-xs text-white placeholder:text-slate-600 focus:border-[#7239FC] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="theme-author-input"
                  className="block text-xs font-medium text-slate-400 mb-1.5"
                >
                  Autor / firma (opcional)
                </label>
                <input
                  id="theme-author-input"
                  type="text"
                  value={config.author || ''}
                  onChange={(e) => onUpdateConfig({ author: e.target.value })}
                  placeholder="Ej. @wrbycker"
                  className="h-11 lg:h-9 w-full rounded-xl lg:rounded-lg border border-[#1E2538] bg-[#0B0E19] px-3 text-sm lg:text-xs text-white placeholder:text-slate-600 focus:border-[#7239FC] focus:outline-none"
                />
              </div>
            </div>
          </section>
        </>
      )}

      {/* ======================================================
          COLORES Y GENERADOR AUTOMÁTICO
         ====================================================== */}
      {showColor && (
        <>
          <section className={cardClass}>
            <div className="flex items-center gap-2 mb-3">
              <Wand2 className="h-4 w-4 text-[#7239FC] shrink-0" />
              <h2 className="text-sm font-semibold text-white">
                Generador rápido desde 1 color
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={seedHex}
                onChange={(e) => setSeedHex(e.target.value.toUpperCase())}
                className="h-11 w-11 lg:h-9 lg:w-9 shrink-0 rounded-xl lg:rounded-lg border border-[#1E2538] bg-transparent cursor-pointer"
                aria-label="Color base para generar paleta"
              />
              <button
                type="button"
                onClick={() => onGenerateFromSeed(seedHex, true)}
                className="flex min-h-[44px] lg:min-h-[36px] flex-1 items-center justify-center rounded-xl lg:rounded-lg border border-[#1E2538] bg-[#0B0E19] px-3 text-xs font-medium text-slate-100 hover:border-[#7239FC]/60 hover:bg-[#7239FC]/15 transition-colors cursor-pointer whitespace-nowrap"
              >
                Estilo cristal
              </button>
              <button
                type="button"
                onClick={() => onGenerateFromSeed(seedHex, false)}
                className="flex min-h-[44px] lg:min-h-[36px] flex-1 items-center justify-center rounded-xl lg:rounded-lg border border-[#1E2538] bg-[#0B0E19] px-3 text-xs font-medium text-slate-100 hover:border-[#7239FC]/60 hover:bg-[#7239FC]/15 transition-colors cursor-pointer whitespace-nowrap"
              >
                Estilo sólido
              </button>
            </div>

            {/* 8 Quick 1-tap Seed Swatches */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              {QUICK_SEED_SWATCHES.map((hex) => {
                const isSelected = seedHex.toUpperCase() === hex;
                return (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => {
                      setSeedHex(hex);
                      onGenerateFromSeed(
                        hex,
                        config.colors.color_base_bg.alpha < 95
                      );
                    }}
                    title={hex}
                    aria-label={`Generar paleta desde ${hex}`}
                    className={`h-7 w-7 rounded-full border border-white/15 transition-transform hover:scale-110 active:scale-95 cursor-pointer shrink-0 ${
                      isSelected
                        ? 'ring-2 ring-white/80 ring-offset-2 ring-offset-[#121626]'
                        : ''
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                );
              })}
            </div>

            <p className="mt-2.5 text-xs text-slate-400">
              Calcula los 11 colores en modo{' '}
              {config.is_light_theme ? 'claro' : 'oscuro'} con contraste
              accesible.
            </p>
          </section>

          {groups.map((group) => {
            const fields = COLOR_FIELDS_META.filter((f) => f.group === group);
            const isOpen = isMobileSlice ? openColorGroups[group] : true;

            if (isMobileSlice) {
              return (
                <section key={group} className={cardClass}>
                  <button
                    type="button"
                    onClick={() => toggleColorGroup(group)}
                    aria-expanded={isOpen}
                    className="flex min-h-[44px] w-full items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <h3 className="text-sm font-semibold text-white">
                      {group}
                    </h3>
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="flex items-center gap-1">
                        {fields.map((field) => (
                          <span
                            key={field.key}
                            className="h-3.5 w-3.5 rounded-full border border-white/15 shrink-0"
                            style={{
                              backgroundColor: tokenToCssRgba(
                                config.colors[field.key]
                              ),
                            }}
                          />
                        ))}
                      </div>
                      <ChevronDown
                        className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-[#75EBCB]' : ''
                        }`}
                      />
                    </div>
                  </button>
                  {isOpen && (
                    <div className="mt-2 border-t border-[#1E2538]">
                      {fields.map((field) => (
                        <ColorControlRow
                          key={field.key}
                          label={field.label}
                          hint={field.hint}
                          tokenKey={field.key}
                          value={config.colors[field.key]}
                          onChange={(next) => onUpdateColor(field.key, next)}
                        />
                      ))}
                    </div>
                  )}
                </section>
              );
            }

            return (
              <section key={group} className={cardClass}>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <h3 className="text-sm font-semibold text-white">{group}</h3>
                  <div className="flex items-center gap-1 shrink-0">
                    {fields.map((field) => (
                      <span
                        key={field.key}
                        className="h-3.5 w-3.5 rounded-full border border-white/15 shrink-0"
                        style={{
                          backgroundColor: tokenToCssRgba(
                            config.colors[field.key]
                          ),
                        }}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  {fields.map((field) => (
                    <ColorControlRow
                      key={field.key}
                      label={field.label}
                      hint={field.hint}
                      tokenKey={field.key}
                      value={config.colors[field.key]}
                      onChange={(next) => onUpdateColor(field.key, next)}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </>
      )}

      {/* ======================================================
          FONDO, TEXTURA PNG Y EXTRACCIÓN DE PALETA
         ====================================================== */}
      {showBackground && (
        <>
          <section className={cardClass}>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <Layers className="h-4 w-4 text-[#75EBCB] shrink-0" />
                <div className="min-w-0 flex-1">
                  <h2 className="text-sm font-semibold text-white">
                    {pattern ? 'Dibujo de fondo' : 'Vidrio esmerilado nativo'}{' '}
                    (
                    <span translate="no" className="notranslate">
                      PNG
                    </span>
                    )
                  </h2>
                  <p className="text-xs text-slate-400 break-words mt-0.5">
                    Genera{' '}
                    <span
                      translate="no"
                      className="notranslate font-mono text-slate-300"
                    >
                      bg_texture.png
                    </span>{' '}
                    sin{' '}
                    <span
                      translate="no"
                      className="notranslate font-mono text-slate-300"
                    >
                      backdrop-filter
                    </span>
                  </p>
                </div>
              </div>
              <MintToggle
                checked={config.texture.enabled}
                onToggle={() =>
                  onUpdateTexture({ enabled: !config.texture.enabled })
                }
                ariaLabel={
                  pattern
                    ? 'Activar dibujo de fondo PNG'
                    : 'Activar textura esmerilada PNG'
                }
              />
            </div>

            {config.texture.enabled && (
              <div className="mt-4 space-y-4">
                <div className="relative h-24 w-full overflow-hidden rounded-xl border border-[#1E2538] alpha-checker">
                  <img
                    src={texturePreviewUrl}
                    alt="Vista previa de bg_texture.png"
                    className={`h-full w-full object-cover ${
                      // En los mecánicos solo hay dibujo en la barra de sugerencias.
                      patternLabels ? 'object-[50%_27%]' : pattern ? 'object-bottom' : ''
                    }`}
                  />
                  <span
                    translate="no"
                    className="notranslate absolute bottom-2 right-2 rounded-md bg-black/70 px-2 py-0.5 font-mono text-[10px] text-slate-200"
                  >
                    {pattern
                      ? `${PATTERN_SIZE}×${PATTERN_SIZE}`
                      : '540×360'}{' '}
                    PNG
                  </span>
                </div>

                {pattern ? (
                  <fieldset>
                    <legend className="text-xs font-medium text-slate-300">
                      Colores del dibujo
                    </legend>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      {pattern.colors.map((color, index) => (
                        <label key={index} className={patternLabels ? 'w-[68px]' : ''}>
                          <input
                            type="color"
                            value={color}
                            onChange={(e) =>
                              onUpdateTexture({
                                pattern: {
                                  ...pattern,
                                  colors: pattern.colors.map((prev, i) =>
                                    i === index
                                      ? e.target.value.toUpperCase()
                                      : prev
                                  ),
                                },
                              })
                            }
                            className="h-11 w-11 rounded-lg border border-[#1E2538] bg-transparent cursor-pointer"
                            aria-label={patternLabels?.[index] ?? `Color ${index + 1} del dibujo`}
                          />
                          {patternLabels && (
                            <span className="mt-1 block text-[11px] leading-tight text-slate-400">
                              {patternLabels[index]}
                            </span>
                          )}
                        </label>
                      ))}
                    </div>
                    {patternLabels && (
                      <p className="mt-2 text-xs text-slate-400">
                        Las letras, Shift, Enter, la barra y la carcasa se cambian en los
                        colores del tema.
                      </p>
                    )}
                  </fieldset>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <span className="text-xs font-medium text-slate-300">
                          Tono superior
                        </span>
                        <div className="mt-1.5 flex min-h-[44px] items-center gap-2.5">
                          <input
                            type="color"
                            value={config.texture.topColor}
                            onChange={(e) =>
                              onUpdateTexture({
                                topColor: e.target.value.toUpperCase(),
                              })
                            }
                            className="h-10 w-10 lg:h-8 lg:w-8 rounded-lg border border-[#1E2538] bg-transparent cursor-pointer shrink-0"
                            aria-label="Color superior de textura"
                          />
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={config.texture.topAlpha}
                            onChange={(e) =>
                              onUpdateTexture({ topAlpha: Number(e.target.value) })
                            }
                            className="studio-slider flex-1 min-w-0"
                            aria-label="Opacidad superior de textura"
                          />
                          <span className="font-mono text-xs tabular-nums text-slate-300 w-9 text-right shrink-0">
                            {config.texture.topAlpha}%
                          </span>
                        </div>
                      </div>

                      <div>
                        <span className="text-xs font-medium text-slate-300">
                          Tono inferior
                        </span>
                        <div className="mt-1.5 flex min-h-[44px] items-center gap-2.5">
                          <input
                            type="color"
                            value={config.texture.bottomColor}
                            onChange={(e) =>
                              onUpdateTexture({
                                bottomColor: e.target.value.toUpperCase(),
                              })
                            }
                            className="h-10 w-10 lg:h-8 lg:w-8 rounded-lg border border-[#1E2538] bg-transparent cursor-pointer shrink-0"
                            aria-label="Color inferior de textura"
                          />
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={config.texture.bottomAlpha}
                            onChange={(e) =>
                              onUpdateTexture({
                                bottomAlpha: Number(e.target.value),
                              })
                            }
                            className="studio-slider flex-1 min-w-0"
                            aria-label="Opacidad inferior de textura"
                          />
                          <span className="font-mono text-xs tabular-nums text-slate-300 w-9 text-right shrink-0">
                            {config.texture.bottomAlpha}%
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                      <div>
                        <div className="flex justify-between text-xs text-slate-300 mb-2">
                          <span>Micro-ruido</span>
                          <span className="font-mono tabular-nums text-slate-400">
                            {config.texture.noiseIntensity}%
                          </span>
                        </div>
                        <div className="flex min-h-[36px] items-center">
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={config.texture.noiseIntensity}
                            onChange={(e) =>
                              onUpdateTexture({
                                noiseIntensity: Number(e.target.value),
                              })
                            }
                            className="studio-slider w-full"
                            aria-label="Intensidad de micro-ruido"
                          />
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between text-xs text-slate-300 mb-2">
                          <span>Brillo cristal</span>
                          <span className="font-mono tabular-nums text-slate-400">
                            {config.texture.sheenIntensity}%
                          </span>
                        </div>
                        <div className="flex min-h-[36px] items-center">
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={config.texture.sheenIntensity}
                            onChange={(e) =>
                              onUpdateTexture({
                                sheenIntensity: Number(e.target.value),
                              })
                            }
                            className="studio-slider w-full"
                            aria-label="Intensidad de brillo cristal"
                          />
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
          </section>

          {/* Mobile-only Fondo wallpaper & showcase card utilities */}
          {isMobileSlice &&
            onUploadWallpaper &&
            onExtractPaletteFromWallpaper &&
            onExportShowcaseCard && (
              <section className={cardClass}>
                <h2 className="text-sm font-semibold text-white">
                  Fondo de pantalla y presentación
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  Prueba la transparencia real sobre tu propio fondo, extrae su
                  paleta automáticamente o descarga una tarjeta lista para
                  compartir.
                </p>

                <div className="mt-4 flex flex-col gap-2.5">
                  <label className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#1E2538] bg-[#0B0E19] px-4 text-xs font-medium text-slate-100 hover:border-[#75EBCB]/50 transition-colors cursor-pointer">
                    <ImagePlus className="h-4 w-4 text-[#75EBCB]" />
                    Subir mi fondo de pantalla
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleWallpaperUpload}
                      className="sr-only"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() =>
                      onExtractPaletteFromWallpaper(activeWallpaper)
                    }
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#1E2538] bg-[#0B0E19] px-4 text-xs font-medium text-slate-100 hover:border-[#7239FC]/60 transition-colors cursor-pointer"
                  >
                    <Wand2 className="h-4 w-4 text-[#7239FC]" />
                    Extraer paleta del fondo actual
                  </button>

                  <button
                    type="button"
                    disabled={isExportingCard}
                    onClick={onExportShowcaseCard}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#1E2538] bg-[#0B0E19] px-4 text-xs font-medium text-slate-100 hover:bg-white/6 disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <Camera className="h-4 w-4 text-slate-300" />
                    Descargar tarjeta{' '}
                    <span translate="no" className="notranslate font-mono">
                      PNG
                    </span>
                  </button>
                </div>
              </section>
            )}
        </>
      )}
    </aside>
  );
};
