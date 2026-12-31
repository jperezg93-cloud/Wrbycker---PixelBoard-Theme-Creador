import React, { useState } from 'react';
import { Check, Copy, RefreshCw } from 'lucide-react';
import { ManualOverrides, ThemeFileKey } from '../types/theme';
import { GeneratedThemeFiles } from '../utils/rboard';

interface LiveCodeEditorProps {
  files: GeneratedThemeFiles;
  overrides: ManualOverrides;
  includeRoundedPatch: boolean;
  hasTexture: boolean;
  texturePreviewUrl: string;
  onEditFile: (file: ThemeFileKey, nextValue: string) => void;
  onResetFile: (file: ThemeFileKey) => void;
  onResetAll: () => void;
}

const FILE_META: Array<{ id: ThemeFileKey; filename: string; desc: string }> = [
  { id: 'metadata', filename: 'metadata.json', desc: 'Manifiesto PixelBoard' },
  { id: 'variables', filename: 'variables.css', desc: '8 @def base' },
  {
    id: 'styleSheetMd2',
    filename: 'style_sheet_md2.css',
    desc: 'Hoja MD2 base (sin bordes)',
  },
  {
    id: 'styleSheetMd2Border',
    filename: 'style_sheet_md2_border.css',
    desc: 'Flavor BORDER MD2',
  },
  {
    id: 'roundedKeysPatch',
    filename: 'roundedkeys_patch_border.css',
    desc: 'Parche redondeo teclas',
  },
];

export const LiveCodeEditor: React.FC<LiveCodeEditorProps> = ({
  files,
  overrides,
  includeRoundedPatch,
  hasTexture,
  texturePreviewUrl,
  onEditFile,
  onResetFile,
  onResetAll,
}) => {
  const [activeFile, setActiveFile] = useState<ThemeFileKey>('styleSheetMd2');
  const [copied, setCopied] = useState(false);

  const visibleFiles = includeRoundedPatch
    ? FILE_META
    : FILE_META.filter((f) => f.id !== 'roundedKeysPatch');

  const safeActiveFile: ThemeFileKey =
    !includeRoundedPatch && activeFile === 'roundedKeysPatch'
      ? 'styleSheetMd2'
      : activeFile;

  const currentValue = files[safeActiveFile];
  const isOverridden = Boolean(overrides[safeActiveFile]);
  const anyOverride = Boolean(
    overrides.metadata ||
      overrides.variables ||
      overrides.styleSheetMd2 ||
      overrides.styleSheetMd2Border ||
      overrides.roundedKeysPatch
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(currentValue);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2.5">
        <div className="flex items-center gap-1 rounded-xl border border-[#1F2330] bg-[#111319] p-1 overflow-x-auto no-scrollbar max-w-full">
          {visibleFiles.map((f) => {
            const edited = Boolean(overrides[f.id]);
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setActiveFile(f.id)}
                translate="no"
                className={`notranslate flex min-h-[40px] lg:min-h-[32px] items-center rounded-lg px-3 font-mono text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  safeActiveFile === f.id
                    ? 'bg-[#7239FC] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {f.filename}
                {edited ? ' *' : ''}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          {isOverridden && (
            <button
              type="button"
              onClick={() => onResetFile(safeActiveFile)}
              className="flex min-h-[44px] lg:min-h-[34px] items-center gap-1.5 rounded-xl lg:rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 text-xs font-medium text-amber-200 hover:bg-amber-400/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Descartar edición manual y sincronizar con los controles"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Sincronizar
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="flex min-h-[44px] lg:min-h-[34px] items-center gap-1.5 rounded-xl lg:rounded-lg border border-[#1F2330] bg-[#111319] px-3 text-xs font-medium text-slate-200 hover:bg-white/8 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#75EBCB]" />
                Copiado
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copiar
              </>
            )}
          </button>
        </div>
      </div>

      {/* Warning if manual edits exist */}
      {anyOverride && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/25 bg-amber-500/10 px-4 py-3 text-xs text-amber-100">
          <span>
            Hay ediciones manuales activas. Los cambios se exportarán tal cual
            en el archivo{' '}
            <span translate="no" className="notranslate font-mono">
              .zip
            </span>
            .
          </span>
          <button
            type="button"
            onClick={onResetAll}
            className="underline hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            Restablecer todo
          </button>
        </div>
      )}

      {/* Editable monospace textarea */}
      <div className="overflow-hidden rounded-2xl border border-[#1F2330] bg-[#0B0D12]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F2330] bg-[#111319] px-4 py-2.5 text-[11px] text-slate-400">
          <span translate="no" className="notranslate font-mono text-slate-200">
            /{visibleFiles.find((f) => f.id === safeActiveFile)?.filename}
          </span>
          <span>
            {visibleFiles.find((f) => f.id === safeActiveFile)?.desc}
            {isOverridden ? ' · editado manualmente' : ' · sincronizado'}
          </span>
        </div>
        <textarea
          translate="no"
          value={currentValue}
          onChange={(e) => onEditFile(safeActiveFile, e.target.value)}
          spellCheck={false}
          className="notranslate h-[380px] lg:h-[440px] w-full resize-y bg-transparent p-4 font-mono text-[12.5px] leading-relaxed text-slate-100 focus:outline-none tabular-nums"
          aria-label={`Editor de código para ${safeActiveFile}`}
        />
      </div>

      {/* Root ZIP tree preview */}
      <div className="rounded-2xl border border-[#1F2330] bg-[#111319] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-200">
            Estructura exacta en la raíz del{' '}
            <span translate="no" className="notranslate font-mono">
              .zip
            </span>
          </span>
          <span translate="no" className="notranslate font-mono text-[11px] text-slate-400">
            0 subcarpetas · UTF-8 sin BOM · LF · PixelBoard v1.4.2
          </span>
        </div>
        <div
          translate="no"
          className="notranslate mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-xs text-slate-300"
        >
          <span>metadata.json</span>
          <span className="text-slate-600">·</span>
          <span>variables.css</span>
          <span className="text-slate-600">·</span>
          <span>style_sheet_md2.css</span>
          <span className="text-slate-600">·</span>
          <span>style_sheet_md2_border.css</span>
          {includeRoundedPatch && (
            <>
              <span className="text-slate-600">·</span>
              <span>roundedkeys_patch_border.css</span>
            </>
          )}
          {hasTexture && (
            <>
              <span className="text-slate-600">·</span>
              <span className="text-[#75EBCB] flex items-center gap-2">
                bg_texture.png
                <img
                  src={texturePreviewUrl}
                  alt="bg_texture"
                  className="h-5 w-8 rounded border border-white/15 object-cover"
                />
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
