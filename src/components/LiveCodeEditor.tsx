import React, { useState } from 'react';
import { Check, Copy, RefreshCw } from 'lucide-react';
import { ManualOverrides } from '../types/theme';

type CodeFileTab = 'metadata' | 'styleSheet' | 'borders';

interface LiveCodeEditorProps {
  metadataText: string;
  styleSheetText: string;
  bordersText: string;
  overrides: ManualOverrides;
  hasTexture: boolean;
  texturePreviewUrl: string;
  onEditFile: (file: CodeFileTab, nextValue: string) => void;
  onResetFile: (file: CodeFileTab) => void;
  onResetAll: () => void;
}

const FILE_META: Array<{ id: CodeFileTab; filename: string; desc: string }> = [
  { id: 'metadata', filename: 'metadata.json', desc: 'Manifiesto Rboard v3' },
  { id: 'styleSheet', filename: 'style_sheet.css', desc: 'Variables y 22 selectores' },
  { id: 'borders', filename: 'borders.css', desc: 'Flavor BORDER' },
];

export const LiveCodeEditor: React.FC<LiveCodeEditorProps> = ({
  metadataText,
  styleSheetText,
  bordersText,
  overrides,
  hasTexture,
  texturePreviewUrl,
  onEditFile,
  onResetFile,
  onResetAll,
}) => {
  const [activeFile, setActiveFile] = useState<CodeFileTab>('styleSheet');
  const [copied, setCopied] = useState(false);

  const currentValue =
    activeFile === 'metadata'
      ? metadataText
      : activeFile === 'styleSheet'
        ? styleSheetText
        : bordersText;

  const isOverridden = Boolean(overrides[activeFile]);
  const anyOverride = Boolean(
    overrides.metadata || overrides.styleSheet || overrides.borders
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#0B0C10] p-1">
          {FILE_META.map((f) => {
            const edited = Boolean(overrides[f.id]);
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setActiveFile(f.id)}
                className={`rounded-md px-3 py-1.5 font-mono text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeFile === f.id
                    ? 'bg-violet-600 text-white'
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
              onClick={() => onResetFile(activeFile)}
              className="flex items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-400/10 px-2.5 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-400/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Descartar edición manual y sincronizar con los controles"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Sincronizar archivo
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-teal-300" />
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
        <div className="flex items-center justify-between gap-3 rounded-lg border border-amber-400/25 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-100">
          <span>
            Hay ediciones manuales activas. Los cambios se exportarán tal cual
            en el archivo <span className="font-mono">.zip</span>.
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
      <div className="overflow-hidden rounded-xl border border-white/10 bg-[#090A0E]">
        <div className="flex items-center justify-between border-b border-white/8 bg-[#12141A] px-4 py-2 text-[11px] text-slate-400">
          <span className="font-mono text-slate-200">
            /{FILE_META.find((f) => f.id === activeFile)?.filename}
          </span>
          <span>
            {FILE_META.find((f) => f.id === activeFile)?.desc}
            {isOverridden ? ' · editado manualmente' : ' · sincronizado'}
          </span>
        </div>
        <textarea
          value={currentValue}
          onChange={(e) => onEditFile(activeFile, e.target.value)}
          spellCheck={false}
          className="h-[440px] w-full resize-y bg-transparent p-4 font-mono text-[12.5px] leading-relaxed text-slate-100 focus:outline-none tabular-nums"
          aria-label={`Editor de código para ${activeFile}`}
        />
      </div>

      {/* Root ZIP tree preview */}
      <div className="rounded-xl border border-white/8 bg-[#101218] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-200">
            Estructura exacta en la raíz del .zip
          </span>
          <span className="font-mono text-[11px] text-slate-400">
            0 subcarpetas · compatible Rboard v3
          </span>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-xs text-slate-300">
          <span>metadata.json</span>
          <span className="text-slate-600">·</span>
          <span>style_sheet.css</span>
          <span className="text-slate-600">·</span>
          <span>borders.css</span>
          {hasTexture && (
            <>
              <span className="text-slate-600">·</span>
              <span className="text-teal-300 flex items-center gap-2">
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
