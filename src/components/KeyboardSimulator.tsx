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
import { getReadableOnColor, tokenToCssRgba } from '../utils/color';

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
  { label: 'Reciente', text: 'format_version: 3 · #660B0C10' },
  { label: 'Fijado', text: '«No porque se haga igual, va a ser igual.»' },
  { label: 'Comunidad', text: 'Theme → Custom themes → .zip / .pack' },
];

const DEFAULT_WALLPAPER = './wallpapers/aurora.jpg';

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
    'Probando mi tema Rboard v3 en vivo'
  );
  const [messages, setMessages] = useState<
    Array<{ from: 'them' | 'me'; text: string }>
  >([
    { from: 'them', text: '¿Ya probaste el nuevo tema en PixelBoard?' },
    { from: 'me', text: 'Sí, transparencia real y teclas redondeadas.' },
  ]);

  const c = config.colors;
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

  const colors = {
    baseBg: tokenToCssRgba(c.color_base_bg),
    barBg: tokenToCssRgba(c.color_bar_bg),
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
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#0B0C10] p-1 overflow-x-auto max-w-full">
          {(
            [
              { id: 'photo', label: 'Wallpaper' },
              { id: 'nothing', label: 'Nothing OS' },
              { id: 'chat-light', label: 'Chat claro' },
              { id: 'chat-dark', label: 'Chat oscuro' },
            ] as Array<{ id: BackdropMode; label: string }>
          ).map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setBackdrop(b.id)}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                backdrop === b.id
                  ? 'bg-violet-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {b.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <label
            className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Prueba la transparencia real sobre tu propio fondo de pantalla"
          >
            <ImagePlus className="h-3.5 w-3.5 text-teal-300" />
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
            className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Extraer paleta Material You del fondo actual"
          >
            <Wand2 className="h-3.5 w-3.5 text-violet-400" />
            Paleta del fondo
          </button>

          <button
            type="button"
            disabled={isExportingCard}
            onClick={onExportShowcaseCard}
            className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Descargar imagen de presentación 1200×675 para compartir en comunidad"
          >
            <Camera className="h-3.5 w-3.5 text-slate-300" />
            Tarjeta PNG
          </button>

          <button
            type="button"
            onClick={() => setPinPopup((v) => !v)}
            className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              pinPopup
                ? 'border-teal-400/50 bg-teal-400/15 text-teal-200'
                : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            {pinPopup ? 'Ocultar popup' : 'Popup'}
          </button>

          <button
            type="button"
            onClick={() => setShowBorders((v) => !v)}
            className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              effectiveBorders
                ? 'border-violet-400/50 bg-violet-500/15 text-violet-200'
                : 'border-white/10 bg-white/5 text-slate-400 hover:bg-white/10'
            }`}
          >
            Bordes {effectiveBorders ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      {/* Android Phone Preview Frame */}
      <div className="flex justify-center">
        <div
          className="relative w-full max-w-[400px] overflow-hidden rounded-[34px] border-[7px] border-[#1D202A] bg-black"
          style={{ minHeight: '610px' }}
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
          <div className="relative z-10 flex h-full min-h-[596px] flex-col justify-between">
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
                    <div className="h-6 w-6 rounded-full bg-violet-600 text-white flex items-center justify-center text-[10px]">
                      PB
                    </div>
                    <span>Comunidad PixelBoard</span>
                  </div>
                  <div className="flex flex-col gap-2 px-1 pt-2">
                    {messages.map((m, idx) => (
                      <div
                        key={idx}
                        className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                          m.from === 'me'
                            ? 'self-end bg-violet-600 text-white rounded-br-sm'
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
                <div className="mb-auto pt-8 px-4 text-center text-white drop-shadow">
                  <p className="text-4xl font-semibold tracking-tight tabular-nums">
                    16:52
                  </p>
                  <p className="mt-1.5 text-xs font-medium text-white/85">
                    Fondo de pantalla fotográfico de prueba
                  </p>
                  <p className="mt-0.5 text-[11px] text-white/65">
                    Transparencia real sin backdrop-filter
                  </p>
                </div>
              )}

              {backdrop === 'nothing' && (
                <div className="mb-auto pt-8 px-3 text-white">
                  <p className="font-mono text-4xl tracking-widest tabular-nums">
                    16:52
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-white/55">
                    PREVIEW · RBOARD V3 ENGINE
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
                  <span className="inline-block w-[1.5px] h-3.5 bg-violet-400 align-middle ml-0.5" />
                </span>
                <button
                  type="button"
                  onClick={handleSend}
                  className="text-violet-400 hover:text-violet-300 cursor-pointer shrink-0"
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
                backgroundColor: config.texture.enabled
                  ? 'transparent'
                  : colors.baseBg,
                backgroundImage: config.texture.enabled
                  ? `url(${texturePreviewUrl})`
                  : undefined,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }}
            >
              {/* .candidates-area / .header-area / .strip-area */}
              <div
                className="flex items-center justify-between px-2.5 h-10"
                style={{
                  backgroundColor: colors.barBg,
                  borderBottom: `1px solid ${colors.border}`,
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
                      color: view === 'emoji' ? colors.accent : colors.text,
                    }}
                    title="Alternar panel de Emojis"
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
                      color: view === 'clipboard' ? colors.accent : colors.text,
                    }}
                    title="Alternar Portapapeles"
                  >
                    <Clipboard className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setView('qwerty')}
                    className="p-1.5 rounded-md cursor-pointer transition-opacity hover:opacity-80"
                    style={{ color: colors.textSec }}
                    title="Teclado QWERTY"
                  >
                    <Palette className="h-4 w-4" />
                  </button>
                </div>

                {/* Suggestion candidates strip */}
                <div className="flex items-center gap-3 text-xs font-medium overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setTypedText((p) => p + 'PixelBoard ')}
                    className="cursor-pointer truncate"
                    style={{ color: colors.textSec }}
                  >
                    PixelBoard
                  </button>
                  <span
                    className="h-3.5 w-[1px] shrink-0"
                    style={{ backgroundColor: colors.border }}
                  />
                  <button
                    type="button"
                    onClick={() => setTypedText((p) => p + 'Rboard ')}
                    className="cursor-pointer truncate"
                    style={{ color: colors.text }}
                  >
                    Rboard
                  </button>
                  <span
                    className="h-3.5 w-[1px] shrink-0"
                    style={{ backgroundColor: colors.border }}
                  />
                  <button
                    type="button"
                    onClick={() => setTypedText((p) => p + 'v3 ')}
                    className="cursor-pointer truncate"
                    style={{ color: colors.textSec }}
                  >
                    v3
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <span className="p-1" style={{ color: colors.text }}>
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
                      Buscar emoji (.emoji-picker)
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
                      className="px-3 py-1 rounded text-xs font-medium cursor-pointer"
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
                      Portapapeles (.clipboard-area)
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
                          className="text-xs truncate"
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
                                  className="flex h-8 min-w-[26px] items-center justify-center rounded px-1 text-sm font-medium"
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
                            className="relative flex h-[42px] w-full items-center justify-center text-[17px] font-medium transition-transform active:scale-95 cursor-pointer"
                            style={{
                              backgroundColor: isPressed
                                ? colors.keyPressed
                                : colors.keyBg,
                              color: colors.text,
                              borderRadius: keyRadius,
                              border: `${borderPx} solid ${colors.border}`,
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
                              className="absolute bottom-[calc(100%+6px)] left-1/2 -translate-x-1/2 z-30 flex h-10 min-w-[36px] items-center justify-center px-2 text-lg font-medium shadow-xl"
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
                            className="flex h-[42px] w-full items-center justify-center text-[17px] font-medium transition-transform active:scale-95 cursor-pointer"
                            style={{
                              backgroundColor: isPressed
                                ? colors.keyPressed
                                : colors.keyBg,
                              color: colors.text,
                              borderRadius: keyRadius,
                              border: `${borderPx} solid ${colors.border}`,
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
                      className="flex h-[42px] w-[46px] shrink-0 items-center justify-center transition-transform active:scale-95 cursor-pointer"
                      style={{
                        backgroundColor:
                          shifted && view === 'qwerty'
                            ? colors.keyPressed
                            : colors.keyAction,
                        color: colors.text,
                        borderRadius: actionRadius,
                        border: `${borderPx} solid ${colors.border}`,
                      }}
                      aria-label="Mayúsculas"
                    >
                      {view === 'qwerty' ? (
                        <ArrowBigUp
                          className="h-5 w-5"
                          fill={shifted ? 'currentColor' : 'none'}
                        />
                      ) : (
                        <span className="text-xs font-semibold">=\&lt;</span>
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
                            className="flex h-[42px] w-full items-center justify-center text-[17px] font-medium transition-transform active:scale-95 cursor-pointer"
                            style={{
                              backgroundColor: isPressed
                                ? colors.keyPressed
                                : colors.keyBg,
                              color: colors.text,
                              borderRadius: keyRadius,
                              border: `${borderPx} solid ${colors.border}`,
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
                      className="flex h-[42px] w-[46px] shrink-0 items-center justify-center transition-transform active:scale-95 cursor-pointer"
                      style={{
                        backgroundColor:
                          activeKey === 'backspace'
                            ? colors.keyPressed
                            : colors.keyAction,
                        color: colors.text,
                        borderRadius: actionRadius,
                        border: `${borderPx} solid ${colors.border}`,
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
                      className="flex h-[42px] w-[52px] shrink-0 items-center justify-center text-xs font-semibold transition-transform active:scale-95 cursor-pointer"
                      style={{
                        backgroundColor: colors.keyAction,
                        color: colors.text,
                        borderRadius: actionRadius,
                        border: `${borderPx} solid ${colors.border}`,
                      }}
                    >
                      {view === 'symbols' ? 'ABC' : '?123'}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleKeyPress(',')}
                      className="flex h-[42px] w-[34px] shrink-0 items-center justify-center text-base font-medium cursor-pointer"
                      style={{
                        backgroundColor: colors.keyAction,
                        color: colors.text,
                        borderRadius: keyRadius,
                        border: `${borderPx} solid ${colors.border}`,
                      }}
                    >
                      ,
                    </button>

                    <button
                      type="button"
                      onClick={() => setView('emoji')}
                      className="flex h-[42px] w-[34px] shrink-0 items-center justify-center cursor-pointer"
                      style={{
                        backgroundColor: colors.keyBg,
                        color: colors.text,
                        borderRadius: keyRadius,
                        border: `${borderPx} solid ${colors.border}`,
                      }}
                      aria-label="Idioma / Emoji"
                    >
                      <Globe className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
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
                      }}
                    >
                      Español
                    </button>

                    <button
                      type="button"
                      onClick={() => handleKeyPress('.')}
                      className="flex h-[42px] w-[34px] shrink-0 items-center justify-center text-base font-medium cursor-pointer"
                      style={{
                        backgroundColor: colors.keyAction,
                        color: colors.text,
                        borderRadius: keyRadius,
                        border: `${borderPx} solid ${colors.border}`,
                      }}
                    >
                      .
                    </button>

                    <button
                      type="button"
                      onClick={handleSend}
                      className="flex h-[42px] w-[54px] shrink-0 items-center justify-center transition-transform active:scale-95 cursor-pointer"
                      style={{
                        backgroundColor: colors.accent,
                        color: colors.onAccent,
                        borderRadius: actionRadius,
                        border: `${borderPx} solid ${colors.border}`,
                      }}
                      aria-label="Enter"
                    >
                      <CornerDownLeft className="h-[18px] w-[18px]" />
                    </button>
                  </div>
                </div>
              )}

              {/* Bottom navigation pill area matching Android gesture bar */}
              <div className="flex items-center justify-between px-6 pb-2.5 pt-1">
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
      <p className="text-center text-[11px] text-slate-500">
        Vista previa fiel sin <span className="font-mono">backdrop-filter</span>:
        sube tu propio fondo para probar la transparencia real o extrae su
        paleta con 1 clic.
      </p>
    </div>
  );
};
