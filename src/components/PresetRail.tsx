import React, { useMemo, useState } from 'react';
import { PresetCategory, ThemePreset } from '../types/theme';
import { PRESET_CATEGORIES, THEME_PRESETS } from '../data/presets';
import { tokenToCssRgba } from '../utils/color';

interface PresetRailProps {
  activePresetId: string | null;
  onSelectPreset: (preset: ThemePreset) => void;
}

export const PresetRail: React.FC<PresetRailProps> = ({
  activePresetId,
  onSelectPreset,
}) => {
  const [category, setCategory] = useState<PresetCategory>('Todos');

  const filtered = useMemo(() => {
    if (category === 'Todos') return THEME_PRESETS;
    return THEME_PRESETS.filter((p) => p.category === category);
  }, [category]);

  return (
    <div className="border-b border-white/8 bg-[#0E1015] px-4 py-2.5">
      <div className="flex flex-col gap-2">
        {/* Category tabs */}
        <div className="flex items-center justify-between gap-4 overflow-x-auto pb-0.5">
          <div className="flex items-center gap-1 shrink-0">
            <span className="text-xs font-medium text-slate-500 mr-2 whitespace-nowrap">
              Presets 1 clic:
            </span>
            {PRESET_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  category === cat
                    ? 'bg-white/14 text-white'
                    : 'text-slate-400 hover:bg-white/6 hover:text-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <span className="hidden xl:block text-[11px] text-slate-500 whitespace-nowrap tabular-nums">
            {filtered.length} estilos listos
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
                className={`flex items-center gap-2.5 rounded-lg border px-2.5 py-1.5 text-left transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'border-violet-500 bg-violet-500/15 text-white'
                    : 'border-white/8 bg-[#14171F] text-slate-300 hover:border-white/20 hover:text-white'
                }`}
              >
                <span
                  className="flex h-6 w-8 shrink-0 items-center justify-center rounded-[4px] border border-white/15 p-0.5 alpha-checker relative overflow-hidden"
                >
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
                  <span className="text-xs font-medium">{preset.name}</span>
                  <span className="text-[10px] text-slate-500">
                    {preset.category}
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
