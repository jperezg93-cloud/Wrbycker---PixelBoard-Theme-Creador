import React, { useState } from 'react';
import { Layers, RotateCcw, Upload, Wand2 } from 'lucide-react';
import {
  BorderWidthOption,
  ColorToken,
  KeyShape,
  ThemeColors,
  ThemeConfig,
} from '../types/theme';
import { COLOR_FIELDS_META, getCornerRadiusDp } from '../utils/rboard';
import { ColorControlRow } from './ColorControlRow';

interface DesignControlsPanelProps {
  config: ThemeConfig;
  texturePreviewUrl: string;
  onUpdateConfig: (patch: Partial<ThemeConfig>) => void;
  onUpdateColor: (key: keyof ThemeColors, next: ColorToken) => void;
  onUpdateTexture: (patch: Partial<ThemeConfig['texture']>) => void;
  onGenerateFromSeed: (seedHex: string, translucent: boolean) => void;
  onResetCurrent: () => void;
  onImportZip: (file: File) => void;
}

const BORDER_WIDTHS: BorderWidthOption[] = ['0dp', '0.5dp', '1dp', '1.5dp', '2dp'];

const KEY_SHAPES: Array<{ value: KeyShape; label: string }> = [
  { value: 'rounded', label: 'Material 3' },
  { value: 'rectangular', label: 'Rectangular' },
  { value: 'expressive', label: 'Expressive' },
];

export const DesignControlsPanel: React.FC<DesignControlsPanelProps> = ({
  config,
  texturePreviewUrl,
  onUpdateConfig,
  onUpdateColor,
  onUpdateTexture,
  onGenerateFromSeed,
  onResetCurrent,
  onImportZip,
}) => {
  const [seedHex, setSeedHex] = useState(config.colors.color_accent.hex);

  const groups: Array<'Superficies' | 'Teclas' | 'Tipografía y Bordes'> = [
    'Superficies',
    'Teclas',
    'Tipografía y Bordes',
  ];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportZip(file);
    }
    e.target.value = '';
  };

  const exportRadius = config.exportCornerRadius !== false;
  const radii = getCornerRadiusDp(config.keyShape);

  return (
    <aside className="flex flex-col border-b border-white/8 lg:border-b-0 lg:border-r bg-[#101218] lg:h-[calc(100vh-116px)] lg:overflow-y-auto">
      {/* Metadatos del Tema */}
      <section className="p-5 border-b border-white/8">
        <div className="flex items-center justify-between gap-2 mb-4">
          <h2 className="text-sm font-semibold text-white">
            Metadatos del tema
          </h2>
          <div className="flex items-center gap-1.5">
            <label
              className="flex items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Importar un tema .zip existente para editarlo"
            >
              <Upload className="h-3 w-3" />
              Importar .zip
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
              className="flex items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2 py-1 text-[11px] font-medium text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer shrink-0"
              title="Restablecer valores"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>
        </div>

        <div className="space-y-4">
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
                placeholder="Ej. Nothing Glass Dark"
                className="w-full rounded-lg border border-white/12 bg-[#0B0C10] px-3 py-2 text-xs text-white placeholder:text-slate-600 focus:border-violet-500 focus:outline-none"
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
                className="w-full rounded-lg border border-white/12 bg-[#0B0C10] px-3 py-2 text-xs text-white placeholder:text-slate-600 focus:border-violet-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() =>
                onUpdateConfig({ is_light_theme: !config.is_light_theme })
              }
              className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                config.is_light_theme
                  ? 'border-violet-500/60 bg-violet-500/12 text-white'
                  : 'border-white/10 bg-[#0B0C10] text-slate-300 hover:border-white/20'
              }`}
            >
              <span className="text-xs font-medium truncate">
                {config.is_light_theme ? 'Tema Claro' : 'Tema Oscuro'}
              </span>
              <span className="font-mono text-[10px] text-slate-400 ml-1 shrink-0">
                {config.is_light_theme ? 'true' : 'false'}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                onUpdateConfig({ prefer_key_border: !config.prefer_key_border })
              }
              className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                config.prefer_key_border
                  ? 'border-violet-500/60 bg-violet-500/12 text-white'
                  : 'border-white/10 bg-[#0B0C10] text-slate-300 hover:border-white/20'
              }`}
            >
              <span className="text-xs font-medium truncate">
                Bordes activos
              </span>
              <span className="font-mono text-[10px] text-slate-400 ml-1 shrink-0">
                {config.prefer_key_border ? 'sí' : 'no'}
              </span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="min-w-0 flex-1 text-xs leading-snug text-slate-400 break-words">
              Bloquear cambio de bordes{' '}
              <span className="font-mono text-[10px] text-slate-500">
                lock_key_border
              </span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={config.lock_key_border}
              onClick={() =>
                onUpdateConfig({ lock_key_border: !config.lock_key_border })
              }
              className={`relative h-5 w-9 rounded-full transition-colors cursor-pointer shrink-0 ${
                config.lock_key_border ? 'bg-violet-600' : 'bg-white/15'
              }`}
            >
              <span
                className={`absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white transition-transform ${
                  config.lock_key_border ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Shape selector + native rounded key export */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium text-slate-400">
                Forma de teclas (redondeo)
              </span>
              <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                {radii.key} / {radii.action}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#0B0C10] p-1 border border-white/8">
              {KEY_SHAPES.map((shape) => (
                <button
                  key={shape.value}
                  type="button"
                  onClick={() => onUpdateConfig({ keyShape: shape.value })}
                  className={`rounded-md py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    config.keyShape === shape.value
                      ? 'bg-white/14 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {shape.label}
                </button>
              ))}
            </div>
            <div className="mt-2.5 flex items-center justify-between gap-3">
              <span className="min-w-0 flex-1 text-[11px] leading-snug text-slate-400 break-words">
                Exportar{' '}
                <span className="font-mono text-slate-300 break-all">
                  background_corner_radius
                </span>{' '}
                en CSS
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={exportRadius}
                onClick={() =>
                  onUpdateConfig({ exportCornerRadius: !exportRadius })
                }
                className={`relative h-5 w-9 rounded-full transition-colors cursor-pointer shrink-0 ${
                  exportRadius ? 'bg-violet-600' : 'bg-white/15'
                }`}
              >
                <span
                  className={`absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white transition-transform ${
                    exportRadius ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Border width selector */}
          <div>
            <span className="block text-xs font-medium text-slate-400 mb-1.5">
              Grosor de borde en <span className="font-mono">borders.css</span>
            </span>
            <div className="grid grid-cols-5 gap-1 rounded-lg bg-[#0B0C10] p-1 border border-white/8">
              {BORDER_WIDTHS.map((bw) => (
                <button
                  key={bw}
                  type="button"
                  onClick={() => onUpdateConfig({ borderWidth: bw })}
                  className={`rounded-md py-1.5 font-mono text-[11px] tabular-nums transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    config.borderWidth === bw
                      ? 'bg-violet-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {bw}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Generador Automático 1-Color (Material You) */}
      <section className="px-5 py-4 border-b border-white/8">
        <div className="flex items-center gap-2 mb-2.5">
          <Wand2 className="h-3.5 w-3.5 text-violet-400 shrink-0" />
          <h2 className="text-xs font-semibold text-white">
            Generador rápido desde 1 color
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="color"
            value={seedHex}
            onChange={(e) => setSeedHex(e.target.value.toUpperCase())}
            className="h-8 w-8 shrink-0 rounded-md border border-white/15 bg-transparent cursor-pointer"
            aria-label="Color base para generar paleta"
          />
          <button
            type="button"
            onClick={() => onGenerateFromSeed(seedHex, true)}
            className="flex-1 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
          >
            Auto Glass
          </button>
          <button
            type="button"
            onClick={() => onGenerateFromSeed(seedHex, false)}
            className="flex-1 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
          >
            Auto Sólido
          </button>
        </div>
        <p className="mt-1.5 text-[11px] text-slate-500">
          Calcula los 11 colores en modo {config.is_light_theme ? 'claro' : 'oscuro'} con contraste AA.
        </p>
      </section>

      {/* Textura Canvas PNG (Renderizado Android sin backdrop-filter) */}
      <section className="p-5 border-b border-white/8">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Layers className="h-4 w-4 text-teal-300 shrink-0" />
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-semibold text-white">
                Vidrio esmerilado nativo (PNG)
              </h2>
              <p className="text-[11px] text-slate-500 break-words">
                Genera <span className="font-mono">bg_texture.png</span> sin{' '}
                <span className="font-mono">backdrop-filter</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={config.texture.enabled}
            onClick={() =>
              onUpdateTexture({ enabled: !config.texture.enabled })
            }
            className={`relative h-5 w-9 rounded-full transition-colors cursor-pointer shrink-0 mt-0.5 ${
              config.texture.enabled ? 'bg-teal-500' : 'bg-white/15'
            }`}
          >
            <span
              className={`absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white transition-transform ${
                config.texture.enabled ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {config.texture.enabled && (
          <div className="mt-4 space-y-3">
            <div className="relative h-20 w-full overflow-hidden rounded-lg border border-white/10 alpha-checker">
              <img
                src={texturePreviewUrl}
                alt="Vista previa de bg_texture.png"
                className="h-full w-full object-cover"
              />
              <span className="absolute bottom-1.5 right-2 rounded bg-black/65 px-1.5 py-0.5 font-mono text-[10px] text-slate-200">
                540×360 PNG
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-[11px] text-slate-400">Superior</span>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="color"
                    value={config.texture.topColor}
                    onChange={(e) =>
                      onUpdateTexture({ topColor: e.target.value.toUpperCase() })
                    }
                    className="h-7 w-7 rounded border border-white/15 bg-transparent cursor-pointer shrink-0"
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
                  />
                  <span className="font-mono text-[10px] tabular-nums text-slate-400 w-7 text-right">
                    {config.texture.topAlpha}%
                  </span>
                </div>
              </div>

              <div>
                <span className="text-[11px] text-slate-400">Inferior</span>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="color"
                    value={config.texture.bottomColor}
                    onChange={(e) =>
                      onUpdateTexture({
                        bottomColor: e.target.value.toUpperCase(),
                      })
                    }
                    className="h-7 w-7 rounded border border-white/15 bg-transparent cursor-pointer shrink-0"
                  />
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={config.texture.bottomAlpha}
                    onChange={(e) =>
                      onUpdateTexture({ bottomAlpha: Number(e.target.value) })
                    }
                    className="studio-slider flex-1 min-w-0"
                  />
                  <span className="font-mono text-[10px] tabular-nums text-slate-400 w-7 text-right">
                    {config.texture.bottomAlpha}%
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                  <span>Micro-ruido</span>
                  <span className="font-mono tabular-nums">
                    {config.texture.noiseIntensity}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={config.texture.noiseIntensity}
                  onChange={(e) =>
                    onUpdateTexture({ noiseIntensity: Number(e.target.value) })
                  }
                  className="studio-slider w-full"
                />
              </div>
              <div>
                <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                  <span>Brillo cristal</span>
                  <span className="font-mono tabular-nums">
                    {config.texture.sheenIntensity}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={config.texture.sheenIntensity}
                  onChange={(e) =>
                    onUpdateTexture({ sheenIntensity: Number(e.target.value) })
                  }
                  className="studio-slider w-full"
                />
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Los 11 Controles de Color ARGB */}
      {groups.map((group) => {
        const fields = COLOR_FIELDS_META.filter((f) => f.group === group);
        return (
          <section
            key={group}
            className="px-5 py-4 border-b border-white/8 last:border-b-0"
          >
            <h3 className="text-xs font-semibold text-slate-300 mb-1">
              {group}
            </h3>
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
    </aside>
  );
};
