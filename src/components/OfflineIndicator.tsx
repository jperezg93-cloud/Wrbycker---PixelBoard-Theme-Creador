import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 left-4 right-4 sm:right-auto lg:bottom-4 z-50 flex items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-950/95 px-3.5 py-2.5 text-xs font-medium text-amber-200 shadow-lg">
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>Modo sin conexión — El estudio sigue funcionando localmente.</span>
    </div>
  );
};
