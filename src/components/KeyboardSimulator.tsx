import React, { useMemo, useState } from 'react';
import {
  ArrowBigUp,
  Camera,
  Clipboard,
  CornerDownLeft,
  Delete,
  Globe,
  ImagePlus,
  Mic,
  Palette,
  Search,
  Send,
  Settings,
  Smile,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { ThemeConfig } from '../types/theme';
import {
  compositeTokenOverBg,
  getContrastRatio,
  getReadableOnColor,
  hexToRgb,
  tokenToCssRgba,
} from '../utils/color';
import {
  getGarlandStyle,
  getKeyArt,
  getKeyArtBackdrop,
  getKeyArtNavColor,
  getKeyArtStyle,
} from '../utils/keyArt';
import { getPatternHeader, getTextureCssPlacement } from '../utils/texture';

type BackdropMode = 'photo' | 'nothing' | 'chat-light' | 'chat-dark';
type KeyboardView = 'qwerty' | 'symbols' | 'emoji' | 'clipboard';

interface KeyboardSimulatorProps {
  config: ThemeConfig;
  texturePreviewUrl: string;
  customWallpaperUrl: string | null;
  onUploadWallpaper: (url: string) => void;
  onExtractPaletteFromWallpaper: (imageUrl: string) => void;
  onExportShowcaseCard: () => void;
  isExportingCard: boolean;
}

const POPUP_VARIANTS: Record<string, string[]> = {
  a: ['á', 'à', 'ä', 'â', 'ã'],
  e: ['é', 'è', 'ë', 'ê'],
  i: ['í', 'ì', 'ï', 'î'],
  o: ['ó', 'ò', 'ö', 'ô'],
  u: ['ú', 'ù', 'ü', 'û'],
  n: ['ñ'],
  c: ['ç'],
};

const ROW_1 = [
  { key: 'q', hint: '1' },
  { key: 'w', hint: '2' },
  { key: 'e', hint: '3' },
  { key: 'r', hint: '4' },
  { key: 't', hint: '5' },
  { key: 'y', hint: '6' },
  { key: 'u', hint: '7' },
  { key: 'i', hint: '8' },
  { key: 'o', hint: '9' },
  { key: 'p', hint: '0' },
];

const ROW_2 = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'ñ'];
const ROW_3 = ['z', 'x', 'c', 'v', 'b', 'n', 'm'];

const SYM_ROW_1 = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
const SYM_ROW_2 = ['@', '#', '$', '_', '&', '-', '+', '(', ')', '/'];
const SYM_ROW_3 = ['*', '"', "'", ':', ';', '!', '?'];

const EMOJIS = [
  '😀', '😎', '🔥', '💜', '✨', '🚀', '🎨', '📱',
  '⌨️', '💎', '🌙', '☀️', '⚡', '🎯', '🧩', '🫶',
  '😂', '🤝', '👀', '🎉', '💡', '🛡️', '🌈', '☕',
  '🌊', '🎧', '📸', '🖤', '🤍', '🧪', '⭐', '✅',
];

const CLIPBOARD_ITEMS = [
  { label: 'Reciente', text: 'format_version: 3 · #0B0C1066' },
  { label: 'Fijado', text: '«No porque se haga igual, va a ser igual.»' },
  { label: 'Comunidad', text: 'Tema → Temas personalizados → .zip / .pack' },
];

const DEFAULT_WALLPAPER = './wallpapers/aurora.jpg';

/** Las teclas con dibujo no se escalan: Gboard las pinta a tamaño nativo. */
export const ScreenSizeNotice: React.FC<{ config: ThemeConfig; className?: string }> = ({
  config,
  className = '',
}) =>
  getKeyArt(config.texture) && (
    <p
      className={`rounded-2xl border border-[#9B75EF]/40 px-4 py-3 text-sm text-[#FDFDFD]/80 ${className}`}
    >
      Hecho para pantallas de 1080 px de ancho. Si la tuya es distinta, las teclas
      pueden verse cortadas o muy separadas.
    </p>
  );

/**
 * Compact live keyboard preview card for mobile Presets and Diseño tabs.
 */
export const CompactKeyboardPreview: React.FC<{
  config: ThemeConfig;
  texturePreviewUrl: string;
  onOpenFullView?: () => void;
}> = ({ config, texturePreviewUrl, onOpenFullView }) => {
  const [pressedKey, setPressedKey] = useState<string | null>(null);
  const c = config.colors;
  // Con teclas dibujadas, el color de cada fila ya va en la tecla.
  const showTexture = config.texture.enabled && !getKeyArt(config.texture);

  const keyRadius =
    config.keyShape === 'rectangular'
      ? '3px'
      : config.keyShape === 'expressive'
        ? '13px'
        : '8px';

  const actionRadius =
    config.keyShape === 'rectangular'
      ? '3px'
      : config.keyShape === 'expressive'
        ? '9999px'
        : '10px';

  const borderPx = useMemo(() => {
    if (!config.prefer_key_border) return '0px';
    const num = parseFloat(config.borderWidth);
    return Number.isNaN(num) ? '1px' : `${num}px`;
  }, [config.prefer_key_border, config.borderWidth]);

  const colors = {
    baseBg: tokenToCssRgba(c.color_base_bg),
    keyBg: tokenToCssRgba(c.color_key_bg),
    keyPressed: tokenToCssRgba(c.color_key_pressed),
    keyAction: tokenToCssRgba(c.color_key_action),
    accent: tokenToCssRgba(c.color_accent),
    text: tokenToCssRgba(c.color_text),
    textSec: tokenToCssRgba(c.color_text_sec),
    border: tokenToCssRgba(c.color_border),
    onAccent: getReadableOnColor(c.color_accent.hex),
  };

  return (
    <div className="rounded-2xl border border-[#1F2330] bg-[#111319] p-3.5">
      <div className="overflow-hidden rounded-xl border border-white/8 alpha-checker">
        <div
          className="select-none px-1.5 py-2.5 flex flex-col gap-1.5"
          style={{
            backgroundColor: showTexture
              ? 'transparent'
              : colors.baseBg,
            backgroundImage: showTexture
              ? `url(${texturePreviewUrl})`
              : getKeyArtBackdrop(config) ?? undefined,
            ...getTextureCssPlacement(config.texture),
          }}
        >
          {/* Row 1 */}
          <div className="grid grid-cols-10 gap-[4px]">
            {ROW_1.map((item) => {
              const active = pressedKey === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onPointerDown={() => setPressedKey(item.key)}
                  onPointerUp={() => setPressedKey(null)}
                  onPointerLeave={() => setPressedKey(null)}
                  translate="no"
                  className="notranslate flex h-9 w-full items-center justify-center text-sm font-medium transition-transform active:scale-95 cursor-pointer"
                  style={{
                    backgroundColor: active ? colors.keyPressed : colors.keyBg,
                    color: colors.text,
                    borderRadius: keyRadius,
                    border: `${borderPx} solid ${colors.border}`,
                    ...getKeyArtStyle(config, 'tecla', 1, active),
                  }}
                >
                  {item.key.toUpperCase()}
                </button>
              );
            })}
          </div>

          {/* Row 2 */}
          <div className="grid grid-cols-10 gap-[4px]">
            {ROW_2.map((k) => {
              const active = pressedKey === k;
              return (
                <button
                  key={k}
                  type="button"
                  onPointerDown={() => setPressedKey(k)}
                  onPointerUp={() => setPressedKey(null)}
                  onPointerLeave={() => setPressedKey(null)}
                  translate="no"
                  className="notranslate flex h-9 w-full items-center justify-center text-sm font-medium transition-transform active:scale-95 cursor-pointer"
                  style={{
                    backgroundColor: active ? colors.keyPressed : colors.keyBg,
                    color: colors.text,
                    borderRadius: keyRadius,
                    border: `${borderPx} solid ${colors.border}`,
                    ...getKeyArtStyle(config, 'tecla', 2, active),
                  }}
                >
                  {k.toUpperCase()}
                </button>
              );
            })}
          </div>

          {/* Row 3 */}
          <div className="flex items-center gap-[4px]">
            <span
              className="flex h-9 w-10 shrink-0 items-center justify-center"
              style={{
                backgroundColor: colors.keyAction,
                color: colors.text,
                borderRadius: actionRadius,
                border: `${borderPx} solid ${colors.border}`,
                ...getKeyArtStyle(config, 'mod', 3),
              }}
            >
              <ArrowBigUp className="h-4 w-4" />
            </span>
            <div className="grid grid-cols-7 gap-[4px] flex-1">
              {ROW_3.map((k) => {
                const active = pressedKey === k;
                return (
                  <button
                    key={k}
                    type="button"
                    onPointerDown={() => setPressedKey(k)}
                    onPointerUp={() => setPressedKey(null)}
                    onPointerLeave={() => setPressedKey(null)}
                    translate="no"
                    className="notranslate flex h-9 w-full items-center justify-center text-sm font-medium transition-transform active:scale-95 cursor-pointer"
                    style={{
                      backgroundColor: active
                        ? colors.keyPressed
                        : colors.keyBg,
                      color: colors.text,
                      borderRadius: keyRadius,
                      border: `${borderPx} solid ${colors.border}`,
                      ...getKeyArtStyle(config, 'tecla', 3, active),
                    }}
                  >
                    {k.toUpperCase()}
                  </button>
                );
              })}
            </div>
            <span
              className="flex h-9 w-10 shrink-0 items-center justify-center"
              style={{
                backgroundColor: colors.keyAction,
                color: colors.text,
                borderRadius: actionRadius,
                border: `${borderPx} solid ${colors.border}`,
                ...getKeyArtStyle(config, 'mod', 3),
              }}
            >
              <Delete className="h-4 w-4" />
            </span>
          </div>

          {/* Row 4 */}
          <div className="flex items-center gap-[4px]">
            <span
              translate="no"
              className="notranslate flex h-9 w-11 shrink-0 items-center justify-center text-[11px] font-semibold"
              style={{
                backgroundColor: colors.keyAction,
                color: colors.text,
                borderRadius: actionRadius,
                border: `${borderPx} solid ${colors.border}`,
                ...getKeyArtStyle(config, 'mod', 4),
              }}
            >
              ?123
            </span>
            <span
              className="flex h-9 flex-1 items-center justify-center text-[11px] font-medium"
              style={{
                backgroundColor: colors.keyBg,
                color: colors.textSec,
                borderRadius: keyRadius,
                border: `${borderPx} solid ${colors.border}`,
                ...getKeyArtStyle(config, 'espacio', 4),
              }}
            >
              {getKeyArt(config.texture) ? null : 'Español'}
            </span>
            <span
              className="flex h-9 w-12 shrink-0 items-center justify-center"
              style={{
                backgroundColor: colors.accent,
                color: colors.onAccent,
                borderRadius: actionRadius,
                border: `${borderPx} solid ${colors.border}`,
                ...getKeyArtStyle(config, 'enter', 4),
              }}
            >
              <CornerDownLeft className="h-4 w-4" />
            </span>
          </div>
        </div>
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-2 px-1">
        <span className="text-xs text-slate-400">
          Vista previa en tiempo real
        </span>
        {onOpenFullView && (
          <button
            type="button"
            onClick={onOpenFullView}
            className="text-xs font-medium text-[#75EBCB] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
          >
            Abrir simulador completo
          </button>
        )}
      </div>
    </div>
  );
};

export const KeyboardSimulator: React.FC<KeyboardSimulatorProps> = ({
  config,
  texturePreviewUrl,
  customWallpaperUrl,
  onUploadWallpaper,
  onExtractPaletteFromWallpaper,
  onExportShowcaseCard,
  isExportingCard,
}) => {
  const [backdrop, setBackdrop] = useState<BackdropMode>('photo');
  const [view, setView] = useState<KeyboardView>('qwerty');
  const [shifted, setShifted] = useState(false);
  const [showBorders, setShowBorders] = useState(true);
  const [pinPopup, setPinPopup] = useState(false);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [popupKey, setPopupKey] = useState<string | null>(null);
  const [wallpaperBroken, setWallpaperBroken] = useState(false);
  const [typedText, setTypedText] = useState(
    'Probando mi tema PixelBoard en vivo'
  );
  const [messages, setMessages] = useState<
    Array<{ from: 'them' | 'me'; text: string }>
  >([
    { from: 'them', text: '¿Ya probaste el nuevo tema en PixelBoard?' },
    { from: 'me', text: 'Sí, transparencia real y teclas redondeadas.' },
  ]);

  const c = config.colors;
  // Con teclas dibujadas, el color de cada fila ya va en la tecla.
  const keyArt = getKeyArt(config.texture);
  const showTexture = config.texture.enabled && !keyArt;
  const effectiveBorders = config.prefer_key_border && showBorders;
  const activeWallpaper = customWallpaperUrl || DEFAULT_WALLPAPER;

  const keyRadius = useMemo(() => {
    if (config.keyShape === 'rectangular') return '2px';
    if (config.keyShape === 'expressive') return '14px';
    return '8px';
  }, [config.keyShape]);

  const actionRadius = useMemo(() => {
    if (config.keyShape === 'rectangular') return '2px';
    if (config.keyShape === 'expressive') return '9999px';
    return '10px';
  }, [config.keyShape]);

  const borderPx = useMemo(() => {
    if (!effectiveBorders) return '0px';
    const num = parseFloat(config.borderWidth);
    return Number.isNaN(num) ? '1px' : `${num}px`;
  }, [effectiveBorders, config.borderWidth]);

  // Con un dibujo no hay barra pintada: sube hasta las sugerencias.
  const patternHeader = getPatternHeader(config);
  const hasTwoToneHeader =
    !patternHeader &&
    (c.color_bar_bg.hex.toUpperCase() !== c.color_base_bg.hex.toUpperCase() ||
    c.color_bar_bg.alpha !== c.color_base_bg.alpha);
  const effectiveBarToken = hasTwoToneHeader ? c.color_bar_bg : c.color_base_bg;
  const barBackdrop = config.is_light_theme ? '#E8ECF2' : '#12141A';
  const barCompRgb = compositeTokenOverBg(effectiveBarToken, barBackdrop);
  const barCompHex =
    '#' +
    [barCompRgb.r, barCompRgb.g, barCompRgb.b]
      .map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
  const headerIconColor = patternHeader
    ? patternHeader.text
    : getContrastRatio(hexToRgb(c.color_text.hex), barCompRgb) >= 4.5
      ? tokenToCssRgba(c.color_text)
      : getReadableOnColor(barCompHex);

  const colors = {
    baseBg: tokenToCssRgba(c.color_base_bg),
    barBg: tokenToCssRgba(effectiveBarToken),
    headerIcon: headerIconColor,
    headerSec: patternHeader ? headerIconColor : tokenToCssRgba(c.color_text_sec),
    keyBg: tokenToCssRgba(c.color_key_bg),
    keyPressed: tokenToCssRgba(c.color_key_pressed),
    keyAction: tokenToCssRgba(c.color_key_action),
    accent: tokenToCssRgba(c.color_accent),
    popupBg: tokenToCssRgba(c.color_popup_bg),
    panelBg: tokenToCssRgba(c.color_panel_bg),
    text: tokenToCssRgba(c.color_text),
    textSec: tokenToCssRgba(c.color_text_sec),
    border: tokenToCssRgba(c.color_border),
    onAccent: getReadableOnColor(c.color_accent.hex),
  };

  const displayPopupKey = pinPopup ? 'e' : popupKey;

  const handleKeyPress = (char: string) => {
    const out = shifted ? char.toUpperCase() : char;
    setTypedText((prev) => prev + out);
    if (shifted) setShifted(false);
  };

  const handleSend = () => {
    const trimmed = typedText.trim();
    if (!trimmed) return;
    setMessages((prev) => [...prev.slice(-3), { from: 'me', text: trimmed }]);
    setTypedText('');
  };

  const handleWallpaperUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setWallpaperBroken(false);
        onUploadWallpaper(reader.result);
        setBackdrop('photo');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const isLightBackdrop = backdrop === 'chat-light';

  return (
    <div className="flex flex-col gap-4">
      {/* Row 1: Backdrop switcher + Interactive state toggles */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2.5">
        <div className="flex items-center gap-1 rounded-xl border border-[#1F2330] bg-[#111319] p-1 overflow-x-auto no-scrollbar max-w-full">
          {(
            [
              { id: 'photo', label: 'Foto' },
              { id: 'nothing', label: 'Nothing OS', technical: true },
              { id: 'chat-light', label: 'Chat claro' },
              { id: 'chat-dark', label: 'Chat oscuro' },
            ] as Array<{ id: BackdropMode; label: string; technical?: boolean }>
          ).map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setBackdrop(b.id)}
              className={`flex min-h-[40px] lg:min-h-[32px] items-center rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                backdrop === b.id
                  ? 'bg-[#7239FC] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <span
                translate={b.technical ? 'no' : undefined}
                className={b.technical ? 'notranslate' : undefined}
              >
                {b.label}
              </span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 max-w-full">
          <label
            className="flex min-h-[44px] lg:min-h-[34px] items-center gap-1.5 rounded-xl lg:rounded-lg border border-[#1F2330] bg-[#111319] px-3 text-xs font-medium text-slate-200 hover:bg-white/8 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Prueba la transparencia real sobre tu propio fondo de pantalla"
          >
            <ImagePlus className="h-3.5 w-3.5 text-[#75EBCB]" />
            Mi fondo
            <input
              type="file"
              accept="image/*"
              onChange={handleWallpaperUpload}
              className="sr-only"
            />
          </label>

          <button
            type="button"
            onClick={() => onExtractPaletteFromWallpaper(activeWallpaper)}
            className="flex min-h-[44px] lg:min-h-[34px] items-center gap-1.5 rounded-xl lg:rounded-lg border border-[#1F2330] bg-[#111319] px-3 text-xs font-medium text-slate-200 hover:bg-white/8 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Extraer paleta desde el fondo actual"
          >
            <Wand2 className="h-3.5 w-3.5 text-[#7239FC]" />
            Paleta del fondo
          </button>

          <button
            type="button"
            disabled={isExportingCard}
            onClick={onExportShowcaseCard}
            className="flex min-h-[44px] lg:min-h-[34px] items-center gap-1.5 rounded-xl lg:rounded-lg border border-[#1F2330] bg-[#111319] px-3 text-xs font-medium text-slate-200 hover:bg-white/8 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Descargar imagen de presentación 1200×675 para compartir"
          >
            <Camera className="h-3.5 w-3.5 text-slate-300" />
            <span>
              Tarjeta{' '}
              <span translate="no" className="notranslate">
                PNG
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => setPinPopup((v) => !v)}
            className={`flex min-h-[44px] lg:min-h-[34px] items-center rounded-xl lg:rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              pinPopup
                ? 'border-[#75EBCB]/60 bg-[#75EBCB]/15 text-[#75EBCB]'
                : 'border-[#1F2330] bg-[#111319] text-slate-300 hover:bg-white/8'
            }`}
          >
            {pinPopup ? 'Ocultar burbuja' : 'Burbuja'}
          </button>

          <button
            type="button"
            onClick={() => setShowBorders((v) => !v)}
            className={`flex min-h-[44px] lg:min-h-[34px] items-center rounded-xl lg:rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              effectiveBorders
                ? 'border-[#7239FC]/60 bg-[#7239FC]/18 text-white'
                : 'border-[#1F2330] bg-[#111319] text-slate-400 hover:bg-white/8'
            }`}
          >
            Bordes: {effectiveBorders ? 'Sí' : 'No'}
          </button>
        </div>
        <ScreenSizeNotice config={config} />
      </div>

      {/* Android Phone Preview Frame */}
      <div className="flex justify-center">
        <div
          className="relative w-full max-w-[390px] overflow-hidden rounded-[32px] border-[6px] border-[#1D202A] bg-black"
          style={{ minHeight: '590px' }}
        >
          {/* Backdrop layer */}
          {backdrop === 'photo' && (
            <div className="absolute inset-0 bg-gradient-to-b from-[#0C142B] via-[#1B3A4B] to-[#0B0E17]">
              {!wallpaperBroken && (
                <img
                  src={activeWallpaper}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  onError={() => setWallpaperBroken(true)}
                  className="h-full w-full object-cover"
                />
              )}
              <div className="absolute inset-0 bg-black/15" />
            </div>
          )}

          {backdrop === 'nothing' && (
            <div className="absolute inset-0 nothing-dot-wallpaper" />
          )}

          {(backdrop === 'chat-light' || backdrop === 'chat-dark') && (
            <div
              className={`absolute inset-0 ${
                isLightBackdrop ? 'bg-[#ECEFF4]' : 'bg-[#0F1117]'
              }`}
            />
          )}

          {/* Phone content stacked over real wallpaper (ZERO backdrop-filter on keyboard!) */}
          <div className="relative z-10 flex h-full min-h-[578px] flex-col justify-between">
            {/* Android Status Bar */}
            <div
              className={`relative flex items-center justify-between px-4 pt-3 pb-2 text-[11px] font-medium tabular-nums ${
                isLightBackdrop ? 'text-slate-900' : 'text-white/90'
              }`}
            >
              <span className="whitespace-nowrap shrink-0">16:52</span>
              <span className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 h-3.5 w-3.5 rounded-full bg-black/90 ring-1 ring-white/15" />
              <span className="whitespace-nowrap shrink-0">5G · 92%</span>
            </div>

            {/* Simulated upper screen area */}
            <div className="flex-1 flex flex-col justify-end px-3 pb-2 gap-2.5">
              {(backdrop === 'chat-light' || backdrop === 'chat-dark') && (
                <div className="mb-auto pt-1 flex flex-col gap-2">
                  <div
                    className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold ${
                      isLightBackdrop
                        ? 'bg-white/90 text-slate-900'
                        : 'bg-[#1A1D26]/90 text-white'
                    }`}
                  >
                    <div
                      translate="no"
                      className="notranslate h-6 w-6 rounded-full bg-[#7239FC] text-white flex items-center justify-center text-[10px]"
                    >
                      PB
                    </div>
                    <span>
                      Comunidad{' '}
                      <span translate="no" className="notranslate">
                        PixelBoard
                      </span>
                    </span>
                  </div>
                  <div className="flex flex-col gap-2 px-1 pt-2">
                    {messages.map((m, idx) => (
                      <div
                        key={idx}
                        className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                          m.from === 'me'
                            ? 'self-end bg-[#7239FC] text-white rounded-br-sm'
                            : isLightBackdrop
                              ? 'self-start bg-white text-slate-800 rounded-bl-sm'
                              : 'self-start bg-[#1E222E] text-slate-200 rounded-bl-sm'
                        }`}
                      >
                        {m.text}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {backdrop === 'photo' && (
                <div className="mb-auto pt-7 px-4 text-center text-white drop-shadow">
                  <p className="text-4xl font-semibold tracking-tight tabular-nums">
                    16:52
                  </p>
                  <p className="mt-1.5 text-xs font-medium text-white/85">
                    Fondo fotográfico de prueba
                  </p>
                  <p className="mt-0.5 text-[11px] text-white/70">
                    Transparencia real sin{' '}
                    <span translate="no" className="notranslate font-mono">
                      backdrop-filter
                    </span>
                  </p>
                </div>
              )}

              {backdrop === 'nothing' && (
                <div className="mb-auto pt-7 px-3 text-white">
                  <p className="font-mono text-4xl tracking-widest tabular-nums">
                    16:52
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-white/60">
                    VISTA PREVIA ·{' '}
                    <span translate="no" className="notranslate">
                      PIXELBOARD
                    </span>
                  </p>
                </div>
              )}

              {/* Live message composer bar */}
              <div
                className={`flex items-center gap-2 rounded-full px-3.5 py-2 ${
                  isLightBackdrop
                    ? 'bg-white text-slate-900 border border-slate-200'
                    : 'bg-[#171A22]/90 text-slate-100 border border-white/12'
                }`}
              >
                <span className="flex-1 truncate text-xs min-h-[16px]">
                  {typedText || (
                    <span className="opacity-45">
                      Escribe para probar teclas...
                    </span>
                  )}
                  <span className="inline-block w-[1.5px] h-3.5 bg-[#7239FC] align-middle ml-0.5" />
                </span>
                <button
                  type="button"
                  onClick={handleSend}
                  className="text-[#7239FC] hover:text-[#8E62FF] cursor-pointer shrink-0"
                  aria-label="Enviar mensaje de prueba"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* =====================================================
                ACTUAL ANDROID KEYBOARD SIMULATION (NO backdrop-filter!)
               ===================================================== */}
            <div
              className="relative select-none"
              style={{
                backgroundColor: showTexture
                  ? 'transparent'
                  : colors.baseBg,
                backgroundImage: showTexture
                  ? `url(${texturePreviewUrl})`
                  : getKeyArtBackdrop(config) ?? undefined,
                ...getTextureCssPlacement(config.texture),
              }}
            >
              {/* .candidates-area / .keyboard-header-area / .keyboard-header-view */}
              <div
                className="flex items-center justify-between px-2.5 h-10"
                style={{
                  backgroundColor: hasTwoToneHeader
                    ? colors.barBg
                    : 'transparent',
                  borderBottom: hasTwoToneHeader
                    ? `1px solid ${colors.border}`
                    : 'none',
                  ...getGarlandStyle(config),
                }}
              >
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setView(view === 'emoji' ? 'qwerty' : 'emoji')
                    }
                    className="p-1.5 rounded-md cursor-pointer transition-opacity hover:opacity-80"
                    style={{
                      color:
                        view === 'emoji' ? colors.accent : colors.headerIcon,
                    }}
                    title="Alternar panel de emojis"
                  >
                    <Smile className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setView(view === 'clipboard' ? 'qwerty' : 'clipboard')
                    }
                    className="p-1.5 rounded-md cursor-pointer transition-opacity hover:opacity-80"
                    style={{
                      color:
                        view === 'clipboard'
                          ? colors.accent
                          : colors.headerIcon,
                    }}
                    title="Alternar portapapeles"
                  >
                    <Clipboard className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setView('qwerty')}
                    className="p-1.5 rounded-md cursor-pointer transition-opacity hover:opacity-80"
                    style={{ color: colors.headerSec }}
                    title="Teclado principal"
                  >
                    <Palette className="h-4 w-4" />
                  </button>
                </div>

                {/* Suggestion candidates strip */}
                <div className="flex items-center gap-2.5 text-xs font-medium overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setTypedText((p) => p + 'PixelBoard ')}
                    translate="no"
                    className="notranslate cursor-pointer truncate"
                    style={{ color: colors.headerSec }}
                  >
                    PixelBoard
                  </button>
                  <span
                    className="h-3.5 w-[1px] shrink-0"
                    style={{ backgroundColor: colors.border }}
                  />
                  <button
                    type="button"
                    onClick={() => setTypedText((p) => p + 'Studio ')}
                    translate="no"
                    className="notranslate cursor-pointer truncate"
                    style={{ color: colors.headerIcon }}
                  >
                    Studio
                  </button>
                  <span
                    className="h-3.5 w-[1px] shrink-0"
                    style={{ backgroundColor: colors.border }}
                  />
                  <button
                    type="button"
                    onClick={() => setTypedText((p) => p + 'wrbycker ')}
                    translate="no"
                    className="notranslate cursor-pointer truncate"
                    style={{ color: colors.headerSec }}
                  >
                    wrbycker
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <span className="p-1" style={{ color: colors.headerIcon }}>
                    <Mic className="h-4 w-4" />
                  </span>
                </div>
              </div>

              {/* .emoji-picker */}
              {view === 'emoji' && (
                <div
                  className="h-[214px] flex flex-col justify-between p-2.5"
                  style={{ backgroundColor: colors.panelBg }}
                >
                  <div className="flex items-center gap-2 px-2 pb-1.5 text-[11px]">
                    <Search
                      className="h-3.5 w-3.5"
                      style={{ color: colors.textSec }}
                    />
                    <span style={{ color: colors.textSec }}>
                      Buscar emoji
                    </span>
                  </div>
                  <div className="grid grid-cols-8 gap-1 flex-1 place-items-center text-xl">
                    {EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setTypedText((p) => p + em)}
                        className="h-9 w-9 rounded-md flex items-center justify-center hover:scale-110 transition-transform cursor-pointer"
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center justify-between pt-1.5 px-1">
                    <button
                      type="button"
                      onClick={() => setView('qwerty')}
                      translate="no"
                      className="notranslate px-3 py-1 rounded text-xs font-medium cursor-pointer"
                      style={{
                        backgroundColor: colors.keyAction,
                        color: colors.text,
                        borderRadius: actionRadius,
                        border: `${borderPx} solid ${colors.border}`,
                      }}
                    >
                      ABC
                    </button>
                    <button
                      type="button"
                      onClick={() => setTypedText((p) => p.slice(0, -1))}
                      className="p-1.5 rounded cursor-pointer"
                      style={{ color: colors.text }}
                      aria-label="Borrar"
                    >
                      <Delete className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* .clipboard-area */}
              {view === 'clipboard' && (
                <div
                  className="h-[214px] flex flex-col gap-2 p-3"
                  style={{ backgroundColor: colors.panelBg }}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="text-xs font-semibold"
                      style={{ color: colors.text }}
                    >
                      Portapapeles
                    </span>
                    <button
                      type="button"
                      onClick={() => setView('qwerty')}
                      className="text-[11px] font-medium cursor-pointer"
                      style={{ color: colors.accent }}
                    >
                      Volver
                    </button>
                  </div>
                  <div className="flex flex-col gap-2 overflow-y-auto">
                    {CLIPBOARD_ITEMS.map((item, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => {
                          setTypedText((p) => p + item.text);
                          setView('qwerty');
                        }}
                        className="text-left rounded-lg p-2.5 transition-opacity hover:opacity-90 cursor-pointer"
                        style={{
                          backgroundColor: colors.keyBg,
                          border: `${borderPx} solid ${colors.border}`,
                          borderRadius: keyRadius,
                        }}
                      >
                        <div
                          className="text-[10px] font-medium mb-0.5"
                          style={{ color: colors.textSec }}
                        >
                          {item.label}
                        </div>
                        <div
                          translate="no"
                          className="notranslate text-xs truncate"
                          style={{ color: colors.text }}
                        >
                          {item.text}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* QWERTY / Symbols Keyboard body */}
              {(view === 'qwerty' || view === 'symbols') && (
                <div className="px-1.5 pt-2.5 pb-2 flex flex-col gap-[7px]">
                  {/* Row 1 */}
                  <div className="grid grid-cols-10 gap-[4px]">
                    {(view === 'qwerty'
                      ? ROW_1
                      : SYM_ROW_1.map((k) => ({ key: k, hint: '' }))
                    ).map((item) => {
                      const isPressed = activeKey === item.key;
                      const hasPopup = displayPopupKey === item.key;
                      const variants = POPUP_VARIANTS[item.key];
                      return (
                        <div key={item.key} className="relative">
                          {hasPopup && (
                            <div
                              className="absolute bottom-[calc(100%+6px)] left-1/2 -translate-x-1/2 z-30 flex items-center gap-0.5 px-1.5 py-1.5 shadow-xl"
                              style={{
                                backgroundColor: colors.popupBg,
                                border: `${effectiveBorders ? borderPx : '1px'} solid ${colors.border}`,
                                borderRadius: keyRadius,
                              }}
                            >
                              {(variants
                                ? [item.key, ...variants.slice(0, 3)]
                                : [item.key]
                              ).map((v, idx) => (
                                <span
                                  key={v}
                                  translate="no"
                                  className="notranslate flex h-8 min-w-[26px] items-center justify-center rounded px-1 text-sm font-medium"
                                  style={{
                                    backgroundColor:
                                      idx === 0
                                        ? colors.keyPressed
                                        : colors.popupBg,
                                    color: colors.text,
                                  }}
                                >
                                  {shifted ? v.toUpperCase() : v}
                                </span>
                              ))}
                            </div>
                          )}
                          <button
                            type="button"
                            onMouseDown={() => {
                              setActiveKey(item.key);
                              setPopupKey(item.key);
                            }}
                            onMouseUp={() => {
                              setActiveKey(null);
                              setPopupKey(null);
                            }}
                            onMouseLeave={() => {
                              setActiveKey(null);
                              setPopupKey(null);
                            }}
                            onTouchStart={() => {
                              setActiveKey(item.key);
                              setPopupKey(item.key);
                            }}
                            onTouchEnd={() => {
                              setActiveKey(null);
                              setPopupKey(null);
                            }}
                            onClick={() => handleKeyPress(item.key)}
                            translate="no"
                            className="notranslate relative flex h-[42px] w-full items-center justify-center text-[17px] font-medium transition-transform active:scale-95 cursor-pointer"
                            style={{
                              backgroundColor: isPressed
                                ? colors.keyPressed
                                : colors.keyBg,
                              color: colors.text,
                              borderRadius: keyRadius,
                              border: `${borderPx} solid ${colors.border}`,
                              ...getKeyArtStyle(config, 'tecla', 1, isPressed),
                            }}
                          >
                            {item.hint && (
                              <span
                                className="absolute top-0.5 right-1 text-[8px] font-normal leading-none"
                                style={{ color: colors.textSec }}
                              >
                                {item.hint}
                              </span>
                            )}
                            {shifted && view === 'qwerty'
                              ? item.key.toUpperCase()
                              : item.key}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {/* Row 2 */}
                  <div className="grid grid-cols-10 gap-[4px]">
                    {(view === 'qwerty' ? ROW_2 : SYM_ROW_2).map((k) => {
                      const isPressed = activeKey === k;
                      const hasPopup = displayPopupKey === k;
                      return (
                        <div key={k} className="relative">
                          {hasPopup && (
                            <div
                              translate="no"
                              className="notranslate absolute bottom-[calc(100%+6px)] left-1/2 -translate-x-1/2 z-30 flex h-10 min-w-[36px] items-center justify-center px-2 text-lg font-medium shadow-xl"
                              style={{
                                backgroundColor: colors.popupBg,
                                color: colors.text,
                                border: `${effectiveBorders ? borderPx : '1px'} solid ${colors.border}`,
                                borderRadius: keyRadius,
                              }}
                            >
                              {shifted ? k.toUpperCase() : k}
                            </div>
                          )}
                          <button
                            type="button"
                            onMouseDown={() => {
                              setActiveKey(k);
                              setPopupKey(k);
                            }}
                            onMouseUp={() => {
                              setActiveKey(null);
                              setPopupKey(null);
                            }}
                            onMouseLeave={() => {
                              setActiveKey(null);
                              setPopupKey(null);
                            }}
                            onClick={() => handleKeyPress(k)}
                            translate="no"
                            className="notranslate flex h-[42px] w-full items-center justify-center text-[17px] font-medium transition-transform active:scale-95 cursor-pointer"
                            style={{
                              backgroundColor: isPressed
                                ? colors.keyPressed
                                : colors.keyBg,
                              color: colors.text,
                              borderRadius: keyRadius,
                              border: `${borderPx} solid ${colors.border}`,
                              ...getKeyArtStyle(config, 'tecla', 2, isPressed),
                            }}
                          >
                            {shifted && view === 'qwerty' ? k.toUpperCase() : k}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {/* Row 3 */}
                  <div className="flex gap-[4px] items-center">
                    <button
                      type="button"
                      onClick={() =>
                        view === 'qwerty'
                          ? setShifted((s) => !s)
                          : setView('qwerty')
                      }
                      className="flex h-[42px] w-[44px] shrink-0 items-center justify-center transition-transform active:scale-95 cursor-pointer"
                      style={{
                        backgroundColor:
                          shifted && view === 'qwerty'
                            ? colors.keyPressed
                            : colors.keyAction,
                        color: colors.text,
                        borderRadius: actionRadius,
                        border: `${borderPx} solid ${colors.border}`,
                        ...getKeyArtStyle(config, 'mod', 3, shifted && view === 'qwerty'),
                      }}
                      aria-label="Mayúsculas"
                    >
                      {view === 'qwerty' ? (
                        <ArrowBigUp
                          className="h-5 w-5"
                          fill={shifted ? 'currentColor' : 'none'}
                        />
                      ) : (
                        <span
                          translate="no"
                          className="notranslate text-xs font-semibold"
                        >
                          =\&lt;
                        </span>
                      )}
                    </button>

                    <div className="grid grid-cols-7 gap-[4px] flex-1">
                      {(view === 'qwerty' ? ROW_3 : SYM_ROW_3).map((k) => {
                        const isPressed = activeKey === k;
                        return (
                          <button
                            key={k}
                            type="button"
                            onMouseDown={() => setActiveKey(k)}
                            onMouseUp={() => setActiveKey(null)}
                            onMouseLeave={() => setActiveKey(null)}
                            onClick={() => handleKeyPress(k)}
                            translate="no"
                            className="notranslate flex h-[42px] w-full items-center justify-center text-[17px] font-medium transition-transform active:scale-95 cursor-pointer"
                            style={{
                              backgroundColor: isPressed
                                ? colors.keyPressed
                                : colors.keyBg,
                              color: colors.text,
                              borderRadius: keyRadius,
                              border: `${borderPx} solid ${colors.border}`,
                              ...getKeyArtStyle(config, 'tecla', 3, isPressed),
                            }}
                          >
                            {shifted && view === 'qwerty' ? k.toUpperCase() : k}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onMouseDown={() => setActiveKey('backspace')}
                      onMouseUp={() => setActiveKey(null)}
                      onMouseLeave={() => setActiveKey(null)}
                      onClick={() => setTypedText((p) => p.slice(0, -1))}
                      className="flex h-[42px] w-[44px] shrink-0 items-center justify-center transition-transform active:scale-95 cursor-pointer"
                      style={{
                        backgroundColor:
                          activeKey === 'backspace'
                            ? colors.keyPressed
                            : colors.keyAction,
                        color: colors.text,
                        borderRadius: actionRadius,
                        border: `${borderPx} solid ${colors.border}`,
                        ...getKeyArtStyle(config, 'mod', 3, activeKey === 'backspace'),
                      }}
                      aria-label="Borrar"
                    >
                      <Delete className="h-[18px] w-[18px]" />
                    </button>
                  </div>

                  {/* Row 4 */}
                  <div className="flex gap-[4px] items-center">
                    <button
                      type="button"
                      onClick={() =>
                        setView(view === 'symbols' ? 'qwerty' : 'symbols')
                      }
                      translate="no"
                      className="notranslate flex h-[42px] w-[48px] shrink-0 items-center justify-center text-xs font-semibold transition-transform active:scale-95 cursor-pointer"
                      style={{
                        backgroundColor: colors.keyAction,
                        color: colors.text,
                        borderRadius: actionRadius,
                        border: `${borderPx} solid ${colors.border}`,
                        ...getKeyArtStyle(config, 'mod', 4),
                      }}
                    >
                      {view === 'symbols' ? 'ABC' : '?123'}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleKeyPress(',')}
                      className="flex h-[42px] w-[32px] shrink-0 items-center justify-center text-base font-medium cursor-pointer"
                      style={{
                        backgroundColor: colors.keyAction,
                        color: colors.text,
                        borderRadius: keyRadius,
                        border: `${borderPx} solid ${colors.border}`,
                        ...getKeyArtStyle(config, 'coma', 4),
                      }}
                    >
                      ,
                    </button>

                    <button
                      type="button"
                      onClick={() => setView('emoji')}
                      className="flex h-[42px] w-[32px] shrink-0 items-center justify-center cursor-pointer"
                      style={{
                        backgroundColor: colors.keyBg,
                        color: colors.text,
                        borderRadius: keyRadius,
                        border: `${borderPx} solid ${colors.border}`,
                        ...getKeyArtStyle(config, 'tecla', 4),
                      }}
                      aria-label="Idioma o emojis"
                    >
                      <Globe className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      aria-label="Espacio"
                      onMouseDown={() => setActiveKey('space')}
                      onMouseUp={() => setActiveKey(null)}
                      onMouseLeave={() => setActiveKey(null)}
                      onClick={() => setTypedText((p) => p + ' ')}
                      className="flex h-[42px] flex-1 items-center justify-center text-[11px] font-medium transition-transform active:scale-[0.98] cursor-pointer"
                      style={{
                        backgroundColor:
                          activeKey === 'space'
                            ? colors.keyPressed
                            : colors.keyBg,
                        color: colors.textSec,
                        borderRadius: keyRadius,
                        border: `${borderPx} solid ${colors.border}`,
                        ...getKeyArtStyle(config, 'espacio', 4, activeKey === 'space'),
                      }}
                    >
                      {getKeyArt(config.texture) ? null : 'Español'}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleKeyPress('.')}
                      className="flex h-[42px] w-[32px] shrink-0 items-center justify-center text-base font-medium cursor-pointer"
                      style={{
                        backgroundColor: colors.keyAction,
                        color: colors.text,
                        borderRadius: keyRadius,
                        border: `${borderPx} solid ${colors.border}`,
                        ...getKeyArtStyle(config, 'coma', 4),
                      }}
                    >
                      .
                    </button>

                    <button
                      type="button"
                      onClick={handleSend}
                      className="flex h-[42px] w-[50px] shrink-0 items-center justify-center transition-transform active:scale-95 cursor-pointer"
                      style={{
                        backgroundColor: colors.accent,
                        color: colors.onAccent,
                        borderRadius: actionRadius,
                        border: `${borderPx} solid ${colors.border}`,
                        ...getKeyArtStyle(config, 'enter', 4),
                      }}
                      aria-label="Enviar"
                    >
                      <CornerDownLeft className="h-[18px] w-[18px]" />
                    </button>
                  </div>
                </div>
              )}

              {/* Bottom navigation pill area matching Android gesture bar */}
              <div
                className="flex items-center justify-between px-6 pb-2.5 pt-1"
                style={
                  keyArt ? { backgroundColor: getKeyArtNavColor(config) } : undefined
                }
              >
                <span style={{ color: colors.textSec }}>
                  <Settings className="h-3.5 w-3.5 opacity-60" />
                </span>
                <span
                  className="h-1 w-24 rounded-full"
                  style={{ backgroundColor: colors.textSec, opacity: 0.45 }}
                />
                <span style={{ color: colors.textSec }}>
                  <Sparkles className="h-3.5 w-3.5 opacity-0" />
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Caption clarifying authentic rendering */}
      <p className="text-center text-xs text-slate-400">
        Vista previa fiel sin{' '}
        <span translate="no" className="notranslate font-mono text-slate-300">
          backdrop-filter
        </span>
        : sube tu propio fondo para probar la transparencia real o extrae su
        paleta con un toque.
      </p>
    </div>
  );
};
