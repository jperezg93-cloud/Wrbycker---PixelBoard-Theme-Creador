import React, { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { ColorToken } from '../types/theme';
import { normalizeHex6, tokenToCssRgba, tokenToHexLabel } from '../utils/color';

interface ColorControlRowProps {
  label: string;
  hint: string;
  tokenKey: string;
  value: ColorToken;
  onChange: (next: ColorToken) => void;
}

export const ColorControlRow: React.FC<ColorControlRowProps> = ({
  label,
  hint,
  tokenKey,
  value,
  onChange,
}) => {
  const [hexInput, setHexInput] = useState(value.hex);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setHexInput(value.hex);
  }, [value.hex]);

  const hexLabel = tokenToHexLabel(value);
  const cssRgba = tokenToCssRgba(value);

  const handleHexChange = (raw: string) => {
    const cleaned = raw.replace(/[^#0-9a-fA-F]/g, '').slice(0, 7).toUpperCase();
    setHexInput(cleaned);
    if (/^#?[0-9A-F]{6}$/.test(cleaned)) {
      onChange({ ...value, hex: normalizeHex6(cleaned) });
    }
  };

  const handleHexBlur = () => {
    const norm = normalizeHex6(hexInput, value.hex);
    setHexInput(norm);
    if (norm !== value.hex) {
      onChange({ ...value, hex: norm });
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(hexLabel);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      // Ignore clipboard restriction
    }
  };

  return (
    <div className="border-b border-white/6 py-3 last:border-b-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-medium text-slate-100 truncate">
              {label}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5 truncate">
            {hint} · <span className="font-mono text-slate-400">{tokenKey}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          title={`Copiar ${hexLabel}`}
          className="flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-slate-300 hover:bg-white/8 hover:text-white transition-colors shrink-0 cursor-pointer"
        >
          <span>{hexLabel}</span>
          {copied ? (
            <Check className="h-3 w-3 text-teal-300" />
          ) : (
            <Copy className="h-3 w-3 opacity-50" />
          )}
        </button>
      </div>

      <div className="mt-2.5 flex items-center gap-2.5">
        <label className="relative h-8 w-8 shrink-0 overflow-hidden rounded-md border border-white/15 alpha-checker cursor-pointer">
          <span
            className="absolute inset-0"
            style={{ backgroundColor: cssRgba }}
          />
          <input
            type="color"
            value={value.hex}
            onChange={(e) =>
              onChange({ ...value, hex: normalizeHex6(e.target.value) })
            }
            className="sr-only"
            aria-label={`Selector de color para ${label}`}
          />
        </label>

        <input
          type="text"
          value={hexInput}
          onChange={(e) => handleHexChange(e.target.value)}
          onBlur={handleHexBlur}
          spellCheck={false}
          className="w-[82px] shrink-0 rounded-md border border-white/10 bg-[#0B0C10] px-2 py-1.5 font-mono text-xs tabular-nums text-slate-100 focus:border-violet-500 focus:outline-none"
          aria-label={`Valor hex para ${label}`}
        />

        <div className="flex flex-1 items-center gap-2 min-w-0">
          <input
            type="range"
            min={0}
            max={100}
            value={value.alpha}
            onChange={(e) =>
              onChange({ ...value, alpha: Number(e.target.value) })
            }
            className="studio-slider flex-1 min-w-0"
            aria-label={`Opacidad para ${label}`}
          />
          <span className="w-9 text-right font-mono text-[11px] tabular-nums text-slate-400 shrink-0">
            {value.alpha}%
          </span>
        </div>
      </div>
    </div>
  );
};
