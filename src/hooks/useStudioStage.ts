import { useCallback, useEffect, useState } from 'react';

/** Pantallas del estudio. El editor solo se abre después de elegir un tema. */
export type StudioStage =
  | { view: 'gallery' }
  | { view: 'preview'; presetId: string }
  | { view: 'editor' };

interface StageHistoryState {
  pbStage: StudioStage;
  /** true si «atrás» devuelve a la galería dentro de la app. */
  hasGalleryBehind: boolean;
}

function readHistory(): StageHistoryState | null {
  const state = window.history.state as Partial<StageHistoryState> | null;
  return state?.pbStage ? (state as StageHistoryState) : null;
}

/**
 * Guarda la pantalla activa en el historial para que el gesto «atrás» de
 * Android cierre la vista previa o vuelva a la galería sin salir de la PWA.
 */
export function useStudioStage(fallback: StudioStage) {
  const [stage, setStage] = useState<StudioStage>(
    () => readHistory()?.pbStage ?? fallback
  );

  useEffect(() => {
    if (!readHistory()) {
      window.history.replaceState(
        { pbStage: stage, hasGalleryBehind: false } satisfies StageHistoryState,
        ''
      );
    }
    const onPop = () =>
      setStage(readHistory()?.pbStage ?? { view: 'gallery' });
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
    // Solo al montar: después, cada cambio pasa por open() o backToGallery().
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const open = useCallback((next: StudioStage) => {
    const current = readHistory();
    const state: StageHistoryState = {
      pbStage: next,
      hasGalleryBehind: next.view !== 'gallery',
    };
    // La vista previa se sustituye por el editor: «atrás» va directo a la galería.
    if (current?.pbStage.view === 'preview') {
      window.history.replaceState(state, '');
    } else {
      window.history.pushState(state, '');
    }
    setStage(next);
  }, []);

  const backToGallery = useCallback(() => {
    if (readHistory()?.hasGalleryBehind) {
      window.history.back();
    } else {
      open({ view: 'gallery' });
    }
  }, [open]);

  return { stage, open, backToGallery };
}
