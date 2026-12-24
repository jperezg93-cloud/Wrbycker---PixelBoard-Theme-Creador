import React, { useMemo, useState } from 'react';
import { PresetCategory, ThemePreset } from '../types/theme';
import { PRESET_CATEGORIES, THEME_PRESETS } from '../data/presets';
import { getReadableOnColor, tokenToCssRgba } from '../utils/color';

interface PresetRailProps {
  activePresetId: string | null;
  onSelectPreset: (preset: ThemePreset) => void;
  variant?: 'desktop' | 'mobile';
}

const CATEGORY_LABELS: Record<PresetCategory, { label: string; technical?: boolean }> = {
  Todos: { label: 'Todos' },
  Glass: { label: 'Cristal' },
  Sólido: { label: 'Sólido' },
  Metálico: { label: 'Metálico' },
  Neón: { label: 'Neón' },
  Pastel: { label: 'Pastel' },
  OS: { label: 'OS', technical: true },
  Expressive: { label: 'Expresivo' },
  Liquid: { label: 'Líquido' },
};

const MINI_ROW_1 = ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I'];
const MINI_ROW_2 = ['A', 'S', 'D', 'F', 'G', 'H', 'J'];

const MiniKeyboardThumb: React.FC<{ preset: ThemePreset }> = ({ preset }) => {
  const c = preset.config.colors;
  const baseBg = tokenToCssRgba(c.color_base_bg);
  const keyBg = tokenToCssRgba(c.color_key_bg);
  const actionBg = tokenToCssRgba(c.color_key_action);
  const accentBg = tokenToCssRgba(c.color_accent);
  const textCol = tokenToCssRgba(c.color_text);
  const borderCol = tokenToCssRgba(c.color_border);
  const onAccent = getReadableOnColor(c.color_accent.hex);
  const radius =
    preset.config.keyShape === 'rectangular'
      ? '2px'
      : preset.config.keyShape === 'expressive'
        ? '6px'
        : '4px';
  const showBorder = preset.config.prefer_key_border;

  return (
    <div className="relative w-full overflow-hidden rounded-xl border border-white/10 alpha-checker">
      <div
        className="flex flex-col gap-1 p-2"
        style={{ backgroundColor: baseBg }}
      >
        <div className="grid grid-cols-8 gap-[3px]">
          {MINI_ROW_1.map((ch) => (
            <span
              key={ch}
              translate="no"
              className="notranslate flex h-[15px] items-center justify-center text-[7px] font-semibold leading-none"
              style={{
                backgroundColor: keyBg,
                color: textCol,
                borderRadius: radius,
                border: showBorder ? `1px solid ${borderCol}` : 'none',
              }}
            >
              {ch}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-[3px] px-1">
          {MINI_ROW_2.map((ch) => (
            <span
              key={ch}
              translate="no"
              className="notranslate flex h-[15px] items-center justify-center text-[7px] font-semibold leading-none"
              style={{
                backgroundColor: keyBg,
                color: textCol,
                borderRadius: radius,
                border: showBorder ? `1px solid ${borderCol}` : 'none',
              }}
            >
              {ch}
            </span>
          ))}
        </div>
        <div className="flex items-center gap-[3px]">
          <span
            className="h-[14px] w-5 shrink-0"
            style={{
              backgroundColor: actionBg,
              borderRadius: radius,
              border: showBorder ? `1px solid ${borderCol}` : 'none',
            }}
          />
          <span
            className="h-[14px] flex-1"
            style={{
              backgroundColor: keyBg,
              borderRadius: radius,
              border: showBorder ? `1px solid ${borderCol}` : 'none',
            }}
          />
          <span
            className="flex h-[14px] w-7 shrink-0 items-center justify-center text-[8px] font-bold"
            style={{
              backgroundColor: accentBg,
              color: onAccent,
              borderRadius:
                preset.config.keyShape === 'expressive' ? '9999px' : radius,
            }}
          >
            ↵
          </span>
        </div>
      </div>
    </div>
  );
};

export const PresetRail: React.FC<PresetRailProps> = ({
  activePresetId,
  onSelectPreset,
  variant = 'desktop',
}) => {
  const [category, setCategory] = useState<PresetCategory>('Todos');

  const filtered = useMemo(() => {
    if (category === 'Todos') return THEME_PRESETS;
    return THEME_PRESETS.filter((p) => p.category === category);
  }, [category]);

  if (variant === 'mobile') {
    return (
      <section className="flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-white">
            Presets rápidos
          </h2>
          <span className="text-xs text-slate-400 tabular-nums">
            {filtered.length} estilos
          </span>
        </div>

        {/* Category filter bar with >= 44px touch targets */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 pb-0.5">
          {PRESET_CATEGORIES.map((cat) => {
            const meta = CATEGORY_LABELS[cat];
            const isSelected = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`flex min-h-[44px] items-center rounded-xl border px-3.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isSelected
                    ? 'border-[#7239FC] bg-[#7239FC]/20 text-white'
                    : 'border-[#1F2330] bg-[#111319] text-slate-300 hover:border-white/20 hover:text-white'
                }`}
              >
                <span
                  translate={meta.technical ? 'no' : undefined}
                  className={meta.technical ? 'notranslate' : undefined}
                >
                  {meta.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Horizontal preset carousel with min-w-[168px] (>= 148px) & unclipped subtitles */}
        <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-4 px-4 pb-1">
          {filtered.map((preset) => {
            const isActive = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset)}
                className={`snap-start flex min-w-[168px] w-[168px] shrink-0 flex-col justify-between gap-2.5 rounded-2xl border p-3.5 text-left transition-colors cursor-pointer ${
                  isActive
                    ? 'border-[#7239FC] bg-[#161326] text-white'
                    : 'border-[#1F2330] bg-[#111319] text-slate-200 hover:border-white/20'
                }`}
              >
                <div className="flex items-start justify-between gap-1.5 w-full">
                  <span
                    translate="no"
                    className="notranslate text-[13px] font-semibold leading-snug text-white"
                  >
                    {preset.name}
                  </span>
                </div>

                <MiniKeyboardThumb preset={preset} />

                <p className="text-[11px] leading-snug text-slate-400 whitespace-normal">
                  {preset.subtitle}
                </p>
              </button>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <div className="border-b border-[#1F2330] bg-[#0B0D12] px-4 lg:px-6 py-2.5">
      <div className="flex flex-col gap-2">
        {/* Category tabs */}
        <div className="flex items-center justify-between gap-4 overflow-x-auto no-scrollbar pb-0.5">
          <div className="flex items-center gap-1 shrink-0">
            <span className="text-xs font-medium text-slate-500 mr-2 whitespace-nowrap">
              Estilos listos:
            </span>
            {PRESET_CATEGORIES.map((cat) => {
              const meta = CATEGORY_LABELS[cat];
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    category === cat
                      ? 'bg-[#7239FC]/20 text-white border border-[#7239FC]/50'
                      : 'border border-transparent text-slate-400 hover:bg-white/6 hover:text-slate-200'
                  }`}
                >
                  <span
                    translate={meta.technical ? 'no' : undefined}
                    className={meta.technical ? 'notranslate' : undefined}
                  >
                    {meta.label}
                  </span>
                </button>
              );
            })}
          </div>
          <span className="hidden xl:block text-[11px] text-slate-500 whitespace-nowrap tabular-nums">
            {filtered.length} presets listos
          </span>
        </div>

        {/* Scrollable preset cards */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {filtered.map((preset) => {
            const c = preset.config.colors;
            const isActive = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset)}
                className={`flex items-center gap-2.5 rounded-xl border px-3 py-1.5 text-left transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'border-[#7239FC] bg-[#7239FC]/18 text-white'
                    : 'border-[#1F2330] bg-[#111319] text-slate-300 hover:border-white/20 hover:text-white'
                }`}
              >
                <span className="flex h-6 w-8 shrink-0 items-center justify-center rounded-[5px] border border-white/15 p-0.5 alpha-checker relative overflow-hidden">
                  <span
                    className="absolute inset-0"
                    style={{ backgroundColor: tokenToCssRgba(c.color_base_bg) }}
                  />
                  <span
                    className="relative z-10 h-2.5 w-3.5 rounded-[2px] mr-0.5"
                    style={{ backgroundColor: tokenToCssRgba(c.color_key_bg) }}
                  />
                  <span
                    className="relative z-10 h-2.5 w-2 rounded-[2px]"
                    style={{ backgroundColor: tokenToCssRgba(c.color_accent) }}
                  />
                </span>
                <span className="flex flex-col leading-tight">
                  <span
                    translate="no"
                    className="notranslate text-xs font-medium"
                  >
                    {preset.name}
                  </span>
                  <span className="text-[10px] text-slate-500">
                    {CATEGORY_LABELS[preset.category].label}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
