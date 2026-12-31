import React from 'react';
import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import { AuditCheck } from '../types/theme';

interface AuditPanelProps {
  checks: AuditCheck[];
}

export const AuditPanel: React.FC<AuditPanelProps> = ({ checks }) => {
  const passCount = checks.filter((c) => c.status === 'pass').length;
  const warnCount = checks.filter((c) => c.status === 'warn').length;
  const failCount = checks.filter((c) => c.status === 'fail').length;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#1F2330] bg-[#111319] p-4">
        <div>
          <h3 className="text-sm font-semibold text-white">
            Auditoría técnica{' '}
            <span translate="no" className="notranslate">
              PixelBoard
            </span>
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Validación automática en vivo antes de empaquetar tu{' '}
            <span translate="no" className="notranslate font-mono text-slate-300">
              .zip
            </span>{' '}
            o{' '}
            <span translate="no" className="notranslate font-mono text-slate-300">
              .pack
            </span>
            .
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs tabular-nums">
          <span className="text-[#75EBCB] font-medium">
            {passCount} correctos
          </span>
          {warnCount > 0 && (
            <span className="text-amber-300 font-medium">
              {warnCount} avisos
            </span>
          )}
          {failCount > 0 && (
            <span className="text-rose-400 font-medium">
              {failCount} errores
            </span>
          )}
        </div>
      </div>

      <div className="divide-y divide-[#1F2330] overflow-hidden rounded-2xl border border-[#1F2330] bg-[#111319]">
        {checks.map((check) => {
          const Icon =
            check.status === 'pass'
              ? CheckCircle2
              : check.status === 'warn'
                ? AlertTriangle
                : XCircle;
          const colorCls =
            check.status === 'pass'
              ? 'text-[#75EBCB]'
              : check.status === 'warn'
                ? 'text-amber-300'
                : 'text-rose-400';
          const statusLabel =
            check.status === 'pass'
              ? 'Correcto'
              : check.status === 'warn'
                ? 'Aviso'
                : 'Error';

          return (
            <div
              key={check.id}
              className="flex items-start justify-between gap-3 p-4"
            >
              <div className="flex items-start gap-3 min-w-0">
                <Icon className={`h-4 w-4 shrink-0 mt-0.5 ${colorCls}`} />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-slate-100 break-words">
                      {check.title}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {check.category}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400 break-words">
                    {check.detail}
                  </p>
                </div>
              </div>
              <span
                className={`text-xs font-semibold shrink-0 tabular-nums ${colorCls}`}
              >
                {statusLabel}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
