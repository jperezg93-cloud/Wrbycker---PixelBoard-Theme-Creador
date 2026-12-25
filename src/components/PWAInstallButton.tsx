import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="flex h-11 w-10 sm:w-11 lg:w-auto lg:h-9 items-center justify-center gap-1.5 rounded-xl border border-[#1E2538] bg-[#121626] lg:px-3 text-xs font-medium text-slate-200 hover:bg-white/8 hover:border-white/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        title="Instalar aplicación"
        aria-label="Instalar aplicación"
      >
        <Download className="h-4 w-4 lg:h-3.5 lg:w-3.5 text-slate-200 shrink-0" />
        <span className="hidden lg:inline">Instalar</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="flex h-11 w-10 sm:w-11 lg:w-auto lg:h-9 items-center justify-center gap-1.5 rounded-xl border border-[#1E2538] bg-[#121626] lg:px-3 text-xs font-medium text-slate-200 hover:bg-white/8 hover:border-white/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          title="Instalar en iPhone o iPad"
          aria-label="Instalar en iPhone o iPad"
        >
          <Smartphone className="h-4 w-4 lg:h-3.5 lg:w-3.5 text-slate-200 shrink-0" />
          <span className="hidden lg:inline">Instalar</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-2xl border border-[#1E2538] bg-[#121626] p-5 text-slate-100"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold">
                  Instalar en <span translate="no" className="notranslate">iPhone / iPad</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
                  aria-label="Cerrar"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                1. Pulsa el botón <strong>Compartir</strong> en{' '}
                <span translate="no" className="notranslate">Safari</span>.
                <br />
                2. Desplázate hacia abajo y selecciona{' '}
                <strong>Añadir a pantalla de inicio</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 flex h-11 w-full items-center justify-center rounded-xl bg-[#7239FC] text-sm font-semibold text-white hover:bg-[#824EFF] transition-colors cursor-pointer"
              >
                Entendido
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
