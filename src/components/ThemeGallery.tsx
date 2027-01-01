import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Download, Package, Palette, X } from 'lucide-react';
import { PRESET_CATEGORIES, THEME_PRESETS } from '../data/presets';
import { PresetCategory, ThemePreset } from '../types/theme';
import { generateBgTextureDataUrl, getPatternHeader } from '../utils/texture';
import { CompactKeyboardPreview, ScreenSizeNotice } from './KeyboardSimulator';
import { CATEGORY_LABELS, MiniKeyboardThumb, getPresetBadge } from './PresetRail';

type GalleryFilter = PresetCategory | 'Oscuros' | 'Claros';

const FILTERS: GalleryFilter[] = [
  'Todos',
  'Mecánicos',
  'Exclusivos',
  'Premium',
  'Oscuros',
  'Claros',
  ...PRESET_CATEGORIES.filter(
    (c) => c !== 'Todos' && c !== 'Mecánicos' && c !== 'Exclusivos' && c !== 'Premium'
  ),
];

function matches(preset: ThemePreset, filter: GalleryFilter): boolean {
  if (filter === 'Todos') return true;
  if (filter === 'Premium') return preset.isPremium === true;
  if (filter === 'Oscuros') return !preset.config.is_light_theme;
  if (filter === 'Claros') return preset.config.is_light_theme;
  return preset.category === filter;
}

function filterLabel(filter: GalleryFilter): string {
  return filter === 'Oscuros' || filter === 'Claros'
    ? filter
    : CATEGORY_LABELS[filter].label;
}

interface ThemeGalleryProps {
  hidden: boolean;
  previewPresetId: string | null;
  activePresetId: string | null;
  /** Nombre del borrador con cambios propios, o null si no hay nada que perder. */
  draftName: string | null;
  collectionCount: number;
  isExporting: boolean;
  onPreview: (preset: ThemePreset) => void;
  onClosePreview: () => void;
  onCustomize: (preset: ThemePreset) => void;
  onExport: (preset: ThemePreset) => void;
  onContinueDraft: () => void;
  onOpenCollection: () => void;
}

export const ThemeGallery: React.FC<ThemeGalleryProps> = ({
  hidden,
  previewPresetId,
  activePresetId,
  draftName,
  collectionCount,
  isExporting,
  onPreview,
  onClosePreview,
  onCustomize,
  onExport,
  onContinueDraft,
  onOpenCollection,
}) => {
  const [filter, setFilter] = useState<GalleryFilter>('Todos');
  const filtered = useMemo(
    () => THEME_PRESETS.filter((p) => matches(p, filter)),
    [filter]
  );
  const previewPreset = THEME_PRESETS.find((p) => p.id === previewPresetId);

  return (
    <>
      <main
        hidden={hidden}
        inert={Boolean(previewPreset)}
        className="flex-1 w-full max-w-6xl mx-auto px-4 lg:px-8 pt-5 pb-8 min-w-0"
      >
        <h1 className="text-2xl font-bold tracking-tight text-[#FDFDFD]">
          Elige un tema
        </h1>
        <p className="mt-1 text-sm text-[#FDFDFD]/70">
          Tócalo para verlo en el teclado. Después puedes cambiar sus colores.
        </p>

        {(draftName || collectionCount > 0) && (
          <div className="mt-4 flex flex-wrap gap-2">
            {draftName && (
              <button
                type="button"
                onClick={onContinueDraft}
                className="pb-focus flex min-h-12 min-w-0 flex-1 items-center justify-between gap-3 rounded-2xl border border-[#75EBCB]/50 bg-[#0B0E19] px-4 text-left text-sm text-[#FDFDFD] cursor-pointer"
              >
                <span className="truncate">Seguir con «{draftName}»</span>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#75EBCB]" />
              </button>
            )}
            {collectionCount > 0 && (
              <button
                type="button"
                onClick={onOpenCollection}
                className="pb-focus flex min-h-12 items-center gap-2 rounded-2xl border border-[#9B75EF]/40 bg-[#0B0E19] px-4 text-sm text-[#FDFDFD] cursor-pointer"
              >
                <Package className="h-4 w-4 text-[#75EBCB]" />
                Mi colección ({collectionCount})
              </button>
            )}
          </div>
        )}

        <div
          role="group"
          aria-label="Filtrar temas"
          className="sticky top-14 z-20 -mx-4 mt-3 flex gap-2 overflow-x-auto no-scrollbar bg-black px-4 py-3 lg:mx-0 lg:flex-wrap lg:px-0"
        >
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
              className={`pb-focus flex min-h-12 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-medium whitespace-nowrap cursor-pointer ${
                filter === f
                  ? 'border-[#7239FC] bg-[#7239FC] text-[#FDFDFD]'
                  : 'border-[#9B75EF]/40 bg-[#0B0E19] text-[#FDFDFD]'
              }`}
            >
              <span translate="no" className="notranslate">
                {filterLabel(f)}
              </span>
              <span className="text-xs tabular-nums">
                {THEME_PRESETS.filter((p) => matches(p, f)).length}
              </span>
            </button>
          ))}
        </div>

        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {filtered.map((preset) => (
            <li key={preset.id} className="min-w-0">
              <button
                type="button"
                data-preset-id={preset.id}
                aria-label={['Ver ' + preset.name, getPresetBadge(preset)]
                  .filter(Boolean)
                  .join(', ')}
                aria-current={activePresetId === preset.id || undefined}
                onClick={() => onPreview(preset)}
                className={`pb-focus flex h-full w-full flex-col gap-2.5 rounded-2xl border bg-[#0B0E19] p-2.5 text-left cursor-pointer ${
                  activePresetId === preset.id
                    ? 'border-[#75EBCB]'
                    : 'border-[#9B75EF]/25'
                }`}
              >
                <MiniKeyboardThumb preset={preset} />
                <span
                  className={`flex w-full items-start justify-between gap-x-1.5 px-0.5 ${
                    preset.category === 'Exclusivos' || preset.category === 'Mecánicos'
                      ? 'flex-wrap'
                      : ''
                  }`}
                >
                  <span
                    translate="no"
                    className="notranslate min-w-0 text-[13px] font-semibold leading-snug text-[#FDFDFD]"
                  >
                    {preset.name}
                  </span>
                  {filter !== 'Exclusivos' && filter !== 'Mecánicos' && getPresetBadge(preset) && (
                    <span
                      translate="no"
                      className="notranslate shrink-0 text-[11px] font-semibold leading-[18px] text-[#75EBCB]"
                    >
                      {getPresetBadge(preset)}
                    </span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </main>

      {previewPreset && (
        <PreviewSheet
          preset={previewPreset}
          draftName={draftName}
          isExporting={isExporting}
          onClose={onClosePreview}
          onCustomize={() => onCustomize(previewPreset)}
          onExport={() => onExport(previewPreset)}
        />
      )}
    </>
  );
};

const PreviewSheet: React.FC<{
  preset: ThemePreset;
  draftName: string | null;
  isExporting: boolean;
  onClose: () => void;
  onCustomize: () => void;
  onExport: () => void;
}> = ({ preset, draftName, isExporting, onClose, onCustomize, onExport }) => {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const textureUrl = useMemo(
    () =>
      generateBgTextureDataUrl(
        preset.config.texture,
        undefined,
        getPatternHeader(preset.config)
      ),
    [preset]
  );

  useEffect(() => {
    const opener = document.querySelector<HTMLElement>(
      `[data-preset-id="${preset.id}"]`
    );
    titleRef.current?.focus();
    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    root.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      root.style.overflow = previousOverflow;
      // Espera a que la galería deje de estar inerte antes de devolver el foco.
      requestAnimationFrame(() => opener?.focus({ preventScroll: true }));
    };
  }, [preset, onClose]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/75 sm:items-center"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="pb-preview-title"
        onClick={(e) => e.stopPropagation()}
        className="pb-sheet max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-[28px] border border-[#9B75EF]/50 bg-[#0B0E19] px-4 pt-4 sm:rounded-[28px]"
      >
        <div className="flex items-start justify-between gap-3 pb-3">
          <div className="min-w-0">
            <h2
              id="pb-preview-title"
              ref={titleRef}
              tabIndex={-1}
              translate="no"
              className="notranslate text-lg font-bold leading-tight text-[#FDFDFD] outline-none"
            >
              {preset.name}
            </h2>
            <p className="mt-1 text-sm text-[#FDFDFD]/70">{preset.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar vista previa"
            className="pb-focus -mt-1 flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-[#FDFDFD] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <CompactKeyboardPreview
          config={preset.config}
          texturePreviewUrl={textureUrl}
        />
        <ScreenSizeNotice config={preset.config} className="mt-3" />

        {draftName && (
          <p className="mt-3 text-sm text-[#FDFDFD]/70">
            Personalizar este tema sustituye tu borrador «{draftName}».
          </p>
        )}

        <div className="mt-4 flex gap-2.5">
          <button
            type="button"
            disabled={isExporting}
            onClick={onExport}
            className="pb-focus flex min-h-[52px] items-center justify-center gap-2 rounded-full border border-[#9B75EF] px-5 text-sm font-semibold text-[#FDFDFD] disabled:opacity-60 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            .zip
          </button>
          <button
            type="button"
            onClick={onCustomize}
            className="pb-focus flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-full bg-[#7239FC] px-5 text-sm font-semibold text-[#FDFDFD] cursor-pointer"
          >
            <Palette className="h-4 w-4" />
            Personalizar
          </button>
        </div>
      </section>
    </div>
  );
};
