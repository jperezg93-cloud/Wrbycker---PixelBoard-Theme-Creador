import React from 'react';
import { Download, FolderPlus, Package, Trash2, Upload } from 'lucide-react';
import { SavedTheme } from '../types/theme';
import { tokenToCssRgba } from '../utils/color';

interface CollectionPanelProps {
  themes: SavedTheme[];
  onSaveCurrent: () => void;
  onLoadTheme: (item: SavedTheme) => void;
  onDeleteTheme: (uid: string) => void;
  onDownloadSingle: (item: SavedTheme) => void;
  onDownloadPack: () => void;
  onClearAll: () => void;
  isExporting: boolean;
}

export const CollectionPanel: React.FC<CollectionPanelProps> = ({
  themes,
  onSaveCurrent,
  onLoadTheme,
  onDeleteTheme,
  onDownloadSingle,
  onDownloadPack,
  onClearAll,
  isExporting,
}) => {
  if (themes.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-[#101218] px-6 py-16 text-center">
        <Package className="h-9 w-9 text-slate-500 mb-3" />
        <h3 className="text-base font-semibold text-white">
          Tu colección está vacía
        </h3>
        <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">
          Guarda varios diseños aquí para empaquetarlos todos juntos en un solo
          archivo <span className="font-mono text-slate-200">Mi_Coleccion.pack</span>{' '}
          (ZIP con cada tema <span className="font-mono">.zip</span> en su raíz).
        </p>
        <button
          type="button"
          onClick={onSaveCurrent}
          className="mt-5 flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 transition-colors cursor-pointer"
        >
          <FolderPlus className="h-4 w-4" />
          Guardar tema actual
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-white">
            Colección para exportar ({themes.length})
          </h3>
          <p className="text-xs text-slate-400">
            Se guardan en este navegador y se empaquetan como{' '}
            <span className="font-mono text-slate-200">Mi_Coleccion.pack</span>.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClearAll}
            className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Vaciar
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={onDownloadPack}
            className="flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            Descargar Colección (.pack)
          </button>
        </div>
      </div>

      <div className="divide-y divide-white/8 overflow-hidden rounded-xl border border-white/10 bg-[#101218]">
        {themes.map((item) => {
          const c = item.config.colors;
          const dateStr = new Date(item.savedAt).toLocaleString('es-ES', {
            hour: '2-digit',
            minute: '2-digit',
            day: '2-digit',
            month: 'short',
          });
          return (
            <div
              key={item.uid}
              className="flex flex-wrap items-center justify-between gap-4 px-4 py-3.5 hover:bg-white/[0.03] transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                {/* Mini keyboard swatch preview */}
                <div
                  className="h-11 w-16 shrink-0 rounded-md border border-white/12 p-1.5 flex flex-col justify-between"
                  style={{ backgroundColor: tokenToCssRgba(c.color_base_bg) }}
                >
                  <div className="grid grid-cols-4 gap-0.5">
                    {[0, 1, 2, 3].map((k) => (
                      <span
                        key={k}
                        className="h-2 rounded-[2px]"
                        style={{ backgroundColor: tokenToCssRgba(c.color_key_bg) }}
                      />
                    ))}
                  </div>
                  <div className="flex gap-0.5">
                    <span
                      className="h-2.5 flex-1 rounded-[2px]"
                      style={{ backgroundColor: tokenToCssRgba(c.color_key_bg) }}
                    />
                    <span
                      className="h-2.5 w-4 rounded-[2px]"
                      style={{ backgroundColor: tokenToCssRgba(c.color_accent) }}
                    />
                  </div>
                </div>

                <div className="min-w-0">
                  <div className="text-sm font-semibold text-white truncate">
                    {item.config.name}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                    <span>{item.config.is_light_theme ? 'Claro' : 'Oscuro'}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {item.config.prefer_key_border ? 'Con bordes' : 'Sin bordes'}
                    </span>
                    {item.config.texture.enabled && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-teal-300">PNG esmerilado</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{dateStr}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onLoadTheme(item)}
                  className="flex items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Cargar
                </button>
                <button
                  type="button"
                  onClick={() => onDownloadSingle(item)}
                  className="rounded-md border border-white/10 bg-white/5 p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                  title="Descargar este tema (.zip)"
                  aria-label="Descargar tema"
                >
                  <Download className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteTheme(item.uid)}
                  className="rounded-md border border-white/10 bg-white/5 p-1.5 text-slate-400 hover:bg-red-500/20 hover:text-red-300 hover:border-red-500/30 transition-colors cursor-pointer"
                  title="Eliminar de la colección"
                  aria-label="Eliminar tema"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
