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
    const specText = `PixelBoard / Gboard Rboard v3 — Instalación y reglas\n\n- Importar en Android: Gboard → Tema → Temas personalizados (Custom themes) → Importar .zip o .pack\n- Raíz del .zip: metadata.json, variables.css, style_sheet_md2.css, style_sheet_md2_border.css, roundedkeys_patch_border.css (y bg_texture.png si aplica)\n- Colores en #RRGGBB (100 % opaco) y #RRGGBBAA (alfa al final para temas translúcidos)\n- ID único con timestamp: "patcher_<Date.now()>"\n- Colección (.pack): archivo ZIP con cada tema .zip individual en la raíz\n\nHecho con PixelBoard Studio by wrbycker`;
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
        className="w-full max-w-2xl overflow-hidden rounded-xl border border-white/10 bg-[#12141A] text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/8 px-6 py-4">
          <div className="flex items-center gap-4">
            <img
              src="./brand/wrbycker-logo.jpg"
              alt="Logo wrbycker"
              referrerPolicy="no-referrer"
              className="h-9 w-9 rounded-lg object-cover border border-white/10"
            />
            <div>
              <h2 className="text-base font-semibold leading-tight">
                wrbycker · PixelBoard Studio
              </h2>
              <p className="text-xs text-slate-400">
                Herramienta gratuita para revivir la comunidad de temas Rboard v3
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            aria-label="Cerrar ventana"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex gap-1 border-b border-white/8 px-6 py-2">
          <button
            type="button"
            onClick={() => setTab('creator')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'creator'
                ? 'bg-violet-600 text-white'
                : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
            }`}
          >
            Sobre Jael y wrbycker
          </button>
          <button
            type="button"
            onClick={() => setTab('guide')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'guide'
                ? 'bg-violet-600 text-white'
                : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
            }`}
          >
            Guía de instalación Android
          </button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto px-6 py-5">
          {tab === 'creator' ? (
            <div className="space-y-5">
              <div className="rounded-lg border border-white/10 bg-[#0B0C10] px-4 py-3.5 space-y-2">
                <p className="text-sm leading-relaxed text-slate-200">
                  PixelBoard Studio nace de un proyecto que dejó de
                  actualizarse, pero cuya utilidad sigue vigente. Como usuario
                  de este teclado, decidí recuperar aquella idea, desarrollarla
                  y devolverla gratuitamente a la comunidad.
                </p>
                <p className="text-xs font-semibold text-teal-300">
                  Creado por Jael · WrBycker.
                </p>
              </div>

              <div className="space-y-3 text-sm leading-relaxed text-slate-300">
                <p>
                  Soy Jael, desarrollador de software y creador digital. Fundé{' '}
                  <span className="font-semibold text-white">wrbycker</span>{' '}
                  desde una idea simple: el que dice «no puedo» es «no quiero».
                </p>
                <p>
                  wrbycker acerca la tecnología a quien quiere empezar y le da
                  espacio a quien ya sabe para ir más allá. En{' '}
                  <span className="text-teal-300 font-medium">
                    Control Center
                  </span>{' '}
                  reúno ayuda, guía y herramientas gratuitas: la única inversión
                  es querer arrancar. En{' '}
                  <span className="text-violet-300 font-medium">Universe</span>{' '}
                  muestro lo que se puede lograr cuando ya conoces lo básico:
                  wrbycker OS, personajes originales y experiencias creativas
                  con identidad propia.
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

              <div className="overflow-hidden rounded-lg border border-white/10 bg-[#0A0A0B]">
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
                  1. Importar .zip o .pack en PixelBoard / Gboard
                </h3>
                <p>
                  Descarga tu tema (<code>.zip</code>) o tu colección (
                  <code>Mi_Coleccion.pack</code>). Luego en Android abre{' '}
                  <strong>
                    Gboard → Tema → Temas personalizados (Custom themes)
                  </strong>{' '}
                  e importa directamente el archivo <code>.zip</code> o{' '}
                  <code>.pack</code>. Podrás previsualizarlo, aplicarlo o
                  eliminarlo con soporte completo para transparencia real y
                  teclas redondeadas.
                </p>
              </div>

              <div className="space-y-2 border-t border-white/8 pt-4">
                <h3 className="text-sm font-semibold text-white">
                  2. Transparencia real + Vidrio esmerilado nativo
                </h3>
                <p>
                  PixelBoard soporta colores hex opacos (<code>#RRGGBB</code>) y
                  translúcidos con canal alfa al final (<code>#RRGGBBAA</code>),
                  además de teclas redondeadas nativas (
                  <code>background_corner_radius</code>). Si quieres un efecto
                  esmerilado sin <code>backdrop-filter</code>, activa{' '}
                  <strong>Vidrio esmerilado nativo (PNG)</strong> para incluir{' '}
                  <code>bg_texture.png</code> en la raíz del paquete.
                </p>
              </div>

              <div className="space-y-2 border-t border-white/8 pt-4">
                <h3 className="text-sm font-semibold text-white">
                  3. Compartir con la comunidad
                </h3>
                <p>
                  Usa <strong>Compartir enlace</strong> para enviar un link
                  editable de tu diseño por Telegram, Reddit o Discord, y{' '}
                  <strong>Tarjeta PNG</strong> para generar una imagen de
                  presentación limpia junto a tu archivo <code>.zip</code> o{' '}
                  <code>.pack</code>.
                </p>
              </div>

              <div className="border-t border-white/8 pt-4 flex items-center justify-between gap-4">
                <span className="text-xs text-slate-400">
                  Rboard v3 · #RRGGBB / #RRGGBBAA · Translúcido + Rounded Keys
                </span>
                <button
                  type="button"
                  onClick={handleCopySpec}
                  className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedSpec ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 text-teal-300" />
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
