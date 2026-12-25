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
    <div className="border-b border-[#1E2538] py-3.5 last:border-b-0">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-medium text-slate-100 leading-snug">
              {label}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
            {hint}{' '}
            <span aria-hidden="true">·</span>{' '}
            <span
              translate="no"
              className="notranslate font-mono text-slate-500 break-all"
            >
              {tokenKey}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          title={`Copiar ${hexLabel}`}
          className="flex min-h-[44px] lg:min-h-0 items-center gap-1.5 rounded-lg px-2 py-1 font-mono text-xs lg:text-[11px] tabular-nums text-slate-300 hover:bg-white/8 hover:text-white transition-colors shrink-0 cursor-pointer"
        >
          <span translate="no" className="notranslate">
            {hexLabel}
          </span>
          {copied ? (
            <Check className="h-3.5 w-3.5 text-[#75EBCB]" />
          ) : (
            <Copy className="h-3.5 w-3.5 opacity-55" />
          )}
        </button>
      </div>

      <div className="mt-2.5 flex items-center gap-2.5">
        <label className="relative h-11 w-11 lg:h-8 lg:w-8 shrink-0 overflow-hidden rounded-xl lg:rounded-lg border border-white/15 alpha-checker cursor-pointer">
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
          translate="no"
          value={hexInput}
          onChange={(e) => handleHexChange(e.target.value)}
          onBlur={handleHexBlur}
          spellCheck={false}
          className="notranslate h-11 lg:h-8 w-[88px] shrink-0 rounded-xl lg:rounded-lg border border-[#1E2538] bg-[#0B0E19] px-2.5 font-mono text-xs tabular-nums text-slate-100 focus:border-[#7239FC] focus:outline-none"
          aria-label={`Valor hexadecimal para ${label}`}
        />

        <div className="flex flex-1 min-h-[44px] lg:min-h-0 items-center gap-2.5 min-w-0">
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
          <span className="w-10 text-right font-mono text-xs lg:text-[11px] tabular-nums text-slate-300 shrink-0">
            {value.alpha}%
          </span>
        </div>
      </div>
    </div>
  );
};
