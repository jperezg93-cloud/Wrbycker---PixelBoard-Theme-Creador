import React, { useState } from 'react';
import { CheckCircle2, Copy, X } from 'lucide-react';

interface CreatorModalProps {
  open: boolean;
  onClose: () => void;
}

export const CreatorModal: React.FC<CreatorModalProps> = ({ open, onClose }) => {
  const [tab, setTab] = useState<'creator' | 'guide'>('creator');
  const [copiedSpec, setCopiedSpec] = useState(false);

  if (!open) return null;

  const handleCopySpec = async () => {
    const specText = `PixelBoard (mod de Gboard) — Instalación y reglas\n\n- Importar en Android: ajustes de PixelBoard → Tema → Temas personalizados (Custom themes) → Importar .zip o .pack\n- Raíz del .zip: metadata.json, variables.css, style_sheet_md2.css, style_sheet_md2_border.css, roundedkeys_patch_border.css (y bg_texture.png si aplica)\n- Colores en #RRGGBB (100 % opaco) y #RRGGBBAA (alfa al final para temas translúcidos)\n- ID único con timestamp: "patcher_<Date.now()>"\n- Colección (.pack): archivo ZIP con cada tema .zip individual en la raíz\n\nHecho con PixelBoard Studio by wrbycker`;
    try {
      await navigator.clipboard.writeText(specText);
      setCopiedSpec(true);
      setTimeout(() => setCopiedSpec(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[#1F2330] bg-[#111319] text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#1F2330] px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="./brand/wrbycker-logo.jpg"
              alt="Logo wrbycker"
              referrerPolicy="no-referrer"
              className="h-9 w-9 rounded-xl object-cover border border-[#1F2330] shrink-0"
            />
            <div className="min-w-0">
              <h2
                translate="no"
                className="notranslate text-base font-semibold leading-tight truncate"
              >
                wrbycker · PixelBoard Studio
              </h2>
              <p className="text-xs text-slate-400 truncate">
                Temas gratuitos para{' '}
                <span translate="no" className="notranslate">
                  PixelBoard
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer shrink-0"
            aria-label="Cerrar ventana"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex gap-1.5 border-b border-[#1F2330] px-5 py-2.5 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setTab('creator')}
            className={`flex min-h-[40px] items-center rounded-xl px-3.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'creator'
                ? 'bg-[#7239FC] text-white'
                : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
            }`}
          >
            Sobre Jael y{' '}
            <span translate="no" className="notranslate ml-1">
              wrbycker
            </span>
          </button>
          <button
            type="button"
            onClick={() => setTab('guide')}
            className={`flex min-h-[40px] items-center rounded-xl px-3.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'guide'
                ? 'bg-[#7239FC] text-white'
                : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
            }`}
          >
            Guía de instalación Android
          </button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto px-5 py-5">
          {tab === 'creator' ? (
            <div className="space-y-5">
              <div className="rounded-xl border border-[#1F2330] bg-[#08090C] p-4 space-y-2">
                <p className="text-sm leading-relaxed text-slate-200">
                  <span translate="no" className="notranslate">
                    PixelBoard Studio
                  </span>{' '}
                  nace de una comunidad de temas que quedó inactiva, pero cuya
                  utilidad sigue vigente. Como usuario del mod{' '}
                  <span translate="no" className="notranslate">
                    PixelBoard
                  </span>
                  , decidí recuperar aquella idea, desarrollarla y devolverla
                  gratuitamente a la comunidad.
                </p>
                <p className="text-sm leading-relaxed text-slate-300">
                  Los temas son para{' '}
                  <a
                    href="https://github.com/Akshayykadam/PixelBoard"
                    target="_blank"
                    rel="noopener noreferrer"
                    translate="no"
                    className="notranslate font-medium text-[#75EBCB] underline underline-offset-2"
                  >
                    PixelBoard
                  </a>
                  , el mod de{' '}
                  <span translate="no" className="notranslate">
                    Gboard
                  </span>{' '}
                  de Akshay Kadam. Proyecto independiente, sin afiliación
                  oficial con Google ni con el creador del mod.
                </p>
                <p className="text-xs font-semibold text-[#75EBCB]">
                  Created by Jael
                </p>
              </div>

              <div className="space-y-3 text-sm leading-relaxed text-slate-300">
                <p>
                  Soy Jael, desarrollador de software y creador digital. Fundé{' '}
                  <span
                    translate="no"
                    className="notranslate font-semibold text-white"
                  >
                    wrbycker
                  </span>{' '}
                  desde una idea simple: el que dice «no puedo» es «no quiero».
                </p>
                <p>
                  <span translate="no" className="notranslate">
                    wrbycker
                  </span>{' '}
                  acerca la tecnología a quien quiere empezar y le da espacio a
                  quien ya sabe para ir más allá. En{' '}
                  <span
                    translate="no"
                    className="notranslate text-[#75EBCB] font-medium"
                  >
                    Control Center
                  </span>{' '}
                  reúno ayuda, guía y herramientas gratuitas: la única inversión
                  es querer arrancar. En{' '}
                  <span
                    translate="no"
                    className="notranslate text-violet-300 font-medium"
                  >
                    Universe
                  </span>{' '}
                  muestro lo que se puede lograr cuando ya conoces lo básico:{' '}
                  <span translate="no" className="notranslate">
                    wrbycker OS
                  </span>
                  , personajes originales y experiencias creativas con identidad
                  propia.
                </p>
                <p>
                  Trabajo con tres principios:{' '}
                  <span className="text-white font-medium">
                    utilidad real, respeto y control humano sobre la tecnología.
                  </span>
                </p>
                <p className="pt-1 text-base font-medium text-white italic">
                  «No porque se haga igual, va a ser igual.»
                </p>
              </div>

              <div className="overflow-hidden rounded-xl border border-[#1F2330] bg-[#08090C]">
                <img
                  src="./brand/wrbycker-firma.png"
                  alt="Firma institucional de Jael · wrbycker"
                  referrerPolicy="no-referrer"
                  className="w-full h-auto max-h-48 object-contain"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-4 text-sm leading-relaxed text-slate-300">
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-white">
                  1. Importar{' '}
                  <span translate="no" className="notranslate font-mono">
                    .zip
                  </span>{' '}
                  o{' '}
                  <span translate="no" className="notranslate font-mono">
                    .pack
                  </span>{' '}
                  en{' '}
                  <span translate="no" className="notranslate">
                    PixelBoard
                  </span>
                </h3>
                <p>
                  Exporta tu tema (
                  <code translate="no" className="notranslate">
                    .zip
                  </code>
                  ) o tu colección (
                  <code translate="no" className="notranslate">
                    Mi_Coleccion.pack
                  </code>
                  ). Luego en Android abre los ajustes de{' '}
                  <strong>
                    <span translate="no" className="notranslate">
                      PixelBoard
                    </span>{' '}
                    → Tema → Temas personalizados
                  </strong>{' '}
                  e importa directamente el archivo{' '}
                  <code translate="no" className="notranslate">
                    .zip
                  </code>{' '}
                  o{' '}
                  <code translate="no" className="notranslate">
                    .pack
                  </code>
                  . Podrás previsualizarlo, aplicarlo o eliminarlo con soporte
                  completo para transparencia real y teclas redondeadas.
                </p>
              </div>

              <div className="space-y-2 border-t border-[#1F2330] pt-4">
                <h3 className="text-sm font-semibold text-white">
                  2. Transparencia real y vidrio esmerilado nativo
                </h3>
                <p>
                  <span translate="no" className="notranslate">
                    PixelBoard
                  </span>{' '}
                  soporta colores hexadecimales opacos (
                  <code translate="no" className="notranslate">
                    #RRGGBB
                  </code>
                  ) y translúcidos con canal alfa al final (
                  <code translate="no" className="notranslate">
                    #RRGGBBAA
                  </code>
                  ), además de teclas redondeadas nativas (
                  <code translate="no" className="notranslate">
                    background_corner_radius
                  </code>
                  ). Si quieres un efecto esmerilado sin{' '}
                  <code translate="no" className="notranslate">
                    backdrop-filter
                  </code>
                  , activa <strong>Vidrio esmerilado nativo</strong> para
                  incluir{' '}
                  <code translate="no" className="notranslate">
                    bg_texture.png
                  </code>{' '}
                  en la raíz del paquete.
                </p>
              </div>

              <div className="space-y-2 border-t border-[#1F2330] pt-4">
                <h3 className="text-sm font-semibold text-white">
                  3. Compartir con la comunidad
                </h3>
                <p>
                  Usa <strong>Compartir enlace</strong> para enviar un enlace
                  editable de tu diseño por Telegram, Reddit o Discord, y{' '}
                  <strong>
                    Tarjeta{' '}
                    <span translate="no" className="notranslate">
                      PNG
                    </span>
                  </strong>{' '}
                  para generar una imagen de presentación limpia junto a tu
                  archivo{' '}
                  <code translate="no" className="notranslate">
                    .zip
                  </code>{' '}
                  o{' '}
                  <code translate="no" className="notranslate">
                    .pack
                  </code>
                  .
                </p>
              </div>

              <div className="border-t border-[#1F2330] pt-4 flex flex-wrap items-center justify-between gap-3">
                <span
                  translate="no"
                  className="notranslate text-xs text-slate-400 font-mono"
                >
                  Formato PixelBoard · #RRGGBB / #RRGGBBAA
                </span>
                <button
                  type="button"
                  onClick={handleCopySpec}
                  className="flex min-h-[44px] lg:min-h-[34px] items-center gap-1.5 rounded-xl lg:rounded-lg border border-[#1F2330] bg-[#08090C] px-3.5 text-xs font-medium text-slate-200 hover:bg-white/8 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedSpec ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#75EBCB]" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copiar guía
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
