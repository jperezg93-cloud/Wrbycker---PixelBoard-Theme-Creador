import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Code2,
  Download,
  Eye,
  FolderPlus,
  Image as ImageIcon,
  LayoutGrid,
  Link2,
  Package,
  Paintbrush,
  Palette,
  ShieldCheck,
} from 'lucide-react';
import { AuditPanel } from './components/AuditPanel';
import { CollectionPanel } from './components/CollectionPanel';
import { CreatorModal } from './components/CreatorModal';
import { DesignControlsPanel } from './components/DesignControlsPanel';
import {
  CompactKeyboardPreview,
  KeyboardSimulator,
} from './components/KeyboardSimulator';
import { LiveCodeEditor } from './components/LiveCodeEditor';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PresetRail } from './components/PresetRail';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ThemeGallery } from './components/ThemeGallery';
import { DEFAULT_THEME_CONFIG, THEME_PRESETS } from './data/presets';
import { useStudioStage } from './hooks/useStudioStage';
import {
  ColorToken,
  ManualOverrides,
  SavedTheme,
  ThemeColors,
  ThemeConfig,
  ThemeFileKey,
  ThemePreset,
} from './types/theme';
import {
  buildThemeFromSeed,
  extractDominantHexFromImage,
} from './utils/paletteExtractor';
import {
  auditRboardTheme,
  buildCollectionPackBlob,
  buildThemeZipBlob,
  GeneratedThemeFiles,
  generateMetadataJson,
  generateRoundedKeysPatchCss,
  generateStyleSheetMd2BorderCss,
  generateStyleSheetMd2Css,
  generateVariablesCss,
  importThemeFromZip,
  sanitizeFileName,
  triggerDownload,
} from './utils/rboard';
import {
  buildShareableThemeUrl,
  readSharedThemeFromUrl,
} from './utils/shareLink';
import { generateShowcaseCardBlob } from './utils/showcaseCard';
import { generateBgTextureDataUrl, getPatternHeader } from './utils/texture';

type RightTab = 'preview' | 'code' | 'collection' | 'audit';
type MobileTab = 'presets' | 'design' | 'color' | 'background' | 'view';

const STORAGE_COLLECTION_KEY = 'pb_studio_collection_v1';
const STORAGE_DRAFT_KEY = 'pb_studio_draft_v1';

const MOBILE_NAV_ITEMS: Array<{
  id: MobileTab;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'presets', label: 'Presets', icon: LayoutGrid },
  { id: 'design', label: 'Diseño', icon: Paintbrush },
  { id: 'color', label: 'Color', icon: Palette },
  { id: 'background', label: 'Fondo', icon: ImageIcon },
  { id: 'view', label: 'Vista', icon: Eye },
];

function loadInitialCollection(): SavedTheme[] {
  try {
    const raw = localStorage.getItem(STORAGE_COLLECTION_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadInitialConfig(): { config: ThemeConfig; fromSharedLink: boolean } {
  const shared = readSharedThemeFromUrl();
  if (shared) {
    return { config: shared, fromSharedLink: true };
  }
  try {
    const raw = localStorage.getItem(STORAGE_DRAFT_KEY);
    if (!raw) {
      return {
        config: structuredClone(DEFAULT_THEME_CONFIG),
        fromSharedLink: false,
      };
    }
    const parsed = JSON.parse(raw) as ThemeConfig;
    if (parsed && parsed.colors && parsed.texture) {
      return { config: parsed, fromSharedLink: false };
    }
    return {
      config: structuredClone(DEFAULT_THEME_CONFIG),
      fromSharedLink: false,
    };
  } catch {
    return {
      config: structuredClone(DEFAULT_THEME_CONFIG),
      fromSharedLink: false,
    };
  }
}

/** Preset idéntico a la configuración (sin contar el autor), o null si ya fue editada. */
function findMatchingPresetId(config: ThemeConfig): string | null {
  const key = (c: ThemeConfig) => JSON.stringify({ ...c, author: undefined });
  const target = key(config);
  return THEME_PRESETS.find((p) => key(p.config) === target)?.id ?? null;
}

export default function App() {
  const [initialBoot] = useState(loadInitialConfig);
  const [config, setConfig] = useState<ThemeConfig>(initialBoot.config);
  const [activePresetId, setActivePresetId] = useState<string | null>(
    () =>
      initialBoot.fromSharedLink
        ? null
        : findMatchingPresetId(initialBoot.config)
  );
  const { stage, open, backToGallery } = useStudioStage({
    view: initialBoot.fromSharedLink ? 'editor' : 'gallery',
  });
  const inEditor = stage.view === 'editor';
  const galleryScrollY = useRef(0);
  const [overrides, setOverrides] = useState<ManualOverrides>({});
  const [rightTab, setRightTab] = useState<RightTab>('preview');
  const [mobileTab, setMobileTab] = useState<MobileTab>('color');
  const [collection, setCollection] = useState<SavedTheme[]>(
    loadInitialCollection
  );
  const [customWallpaperUrl, setCustomWallpaperUrl] = useState<string | null>(
    null
  );
  const [creatorOpen, setCreatorOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isExportingCard, setIsExportingCard] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    tone: 'ok' | 'err';
  } | null>(null);
  const [previewIdSeed] = useState(() => `patcher_${Date.now()}`);

  const showToast = (message: string, tone: 'ok' | 'err' = 'ok') => {
    setToast({ message, tone });
    window.clearTimeout(
      (window as unknown as { __pbToastTimer?: number }).__pbToastTimer
    );
    (window as unknown as { __pbToastTimer?: number }).__pbToastTimer =
      window.setTimeout(() => setToast(null), 2800);
  };

  useEffect(() => {
    if (initialBoot.fromSharedLink) {
      showToast(`Tema compartido cargado: «${initialBoot.config.name}»`);
    }
  }, [initialBoot]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_COLLECTION_KEY, JSON.stringify(collection));
    } catch {
      // Ignore storage quota errors
    }
  }, [collection]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_DRAFT_KEY, JSON.stringify(config));
    } catch {
      // Ignore storage quota errors
    }
  }, [config]);

  // La galería conserva su posición; el editor siempre abre desde arriba.
  useLayoutEffect(() => {
    window.history.scrollRestoration = 'manual';
    window.scrollTo(0, inEditor ? 0 : galleryScrollY.current);
  }, [inEditor]);

  const openEditor = (tab: MobileTab, panel: RightTab = 'preview') => {
    galleryScrollY.current = window.scrollY;
    setMobileTab(tab);
    setRightTab(panel);
    open({ view: 'editor' });
  };

  const patternHeader = getPatternHeader(config);
  const texturePreviewUrl = useMemo(
    () => generateBgTextureDataUrl(config.texture, undefined, patternHeader),
    // Solo cambia si cambian el tono o el texto de las sugerencias, o la carcasa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      config.texture,
      patternHeader?.ground,
      patternHeader?.text,
      config.colors.color_base_bg.hex,
    ]
  );

  const generatedMetadata = useMemo(
    () => generateMetadataJson(config, previewIdSeed),
    [config, previewIdSeed]
  );
  const generatedVariables = useMemo(
    () => generateVariablesCss(config),
    [config]
  );
  const generatedStyleSheetMd2 = useMemo(
    () => generateStyleSheetMd2Css(config),
    [config]
  );
  const generatedStyleSheetMd2Border = useMemo(
    () => generateStyleSheetMd2BorderCss(config),
    [config]
  );
  const generatedRoundedKeysPatch = useMemo(
    () => generateRoundedKeysPatchCss(config),
    [config]
  );

  const generatedFiles: GeneratedThemeFiles = useMemo(
    () => ({
      metadata: overrides.metadata ?? generatedMetadata,
      variables: overrides.variables ?? generatedVariables,
      styleSheetMd2: overrides.styleSheetMd2 ?? generatedStyleSheetMd2,
      styleSheetMd2Border:
        overrides.styleSheetMd2Border ?? generatedStyleSheetMd2Border,
      roundedKeysPatch:
        overrides.roundedKeysPatch ?? generatedRoundedKeysPatch,
    }),
    [
      overrides,
      generatedMetadata,
      generatedVariables,
      generatedStyleSheetMd2,
      generatedStyleSheetMd2Border,
      generatedRoundedKeysPatch,
    ]
  );

  const auditChecks = useMemo(
    () => auditRboardTheme(config, generatedFiles),
    [config, generatedFiles]
  );

  const failCount = auditChecks.filter((c) => c.status === 'fail').length;
  const warnCount = auditChecks.filter((c) => c.status === 'warn').length;

  const handleSelectPreset = (preset: ThemePreset) => {
    setConfig((prev) => ({
      ...structuredClone(preset.config),
      author: prev.author,
    }));
    setActivePresetId(preset.id);
    setOverrides({});
    showToast(`Preset «${preset.name}» aplicado`);
  };

  const handleUpdateConfig = (patch: Partial<ThemeConfig>) => {
    setActivePresetId(null);
    setConfig((prev) => ({ ...prev, ...patch }));
  };

  const handleUpdateColor = (key: keyof ThemeColors, next: ColorToken) => {
    setActivePresetId(null);
    setConfig((prev) => {
      const nextColors: ThemeColors = {
        ...prev.colors,
        [key]: next,
      };
      if (key === 'color_base_bg') {
        const wasSynced =
          prev.colors.color_bar_bg.hex.toUpperCase() ===
            prev.colors.color_base_bg.hex.toUpperCase() &&
          prev.colors.color_bar_bg.alpha === prev.colors.color_base_bg.alpha;
        if (wasSynced) {
          nextColors.color_bar_bg = { ...next };
        }
      }
      return {
        ...prev,
        colors: nextColors,
      };
    });
  };

  const handleUpdateTexture = (patch: Partial<ThemeConfig['texture']>) => {
    setActivePresetId(null);
    setConfig((prev) => ({
      ...prev,
      texture: {
        ...prev.texture,
        ...patch,
      },
    }));
  };

  const handleGenerateFromSeed = (seedHex: string, translucent: boolean) => {
    const next = buildThemeFromSeed(seedHex, {
      light: config.is_light_theme,
      translucent,
      baseConfig: config,
    });
    setConfig(next);
    setActivePresetId(null);
    setOverrides({});
    showToast(
      `Paleta ${translucent ? 'translúcida' : 'sólida'} generada desde ${seedHex}`
    );
  };

  const handleExtractPaletteFromWallpaper = async (imageUrl: string) => {
    try {
      const seedHex = await extractDominantHexFromImage(imageUrl);
      const isTranslucent = config.colors.color_base_bg.alpha < 95;
      const next = buildThemeFromSeed(seedHex, {
        light: config.is_light_theme,
        translucent: isTranslucent,
        baseConfig: config,
      });
      setConfig(next);
      setActivePresetId(null);
      setOverrides({});
      showToast(`Paleta extraída del fondo (${seedHex})`);
    } catch {
      showToast('No se pudo analizar esa imagen', 'err');
    }
  };

  const handleCopyShareLink = async () => {
    try {
      const url = buildShareableThemeUrl(config);
      await navigator.clipboard.writeText(url);
      window.history.replaceState(window.history.state, '', url);
      showToast('Enlace editable del tema copiado al portapapeles');
    } catch {
      showToast('No se pudo copiar el enlace automáticamente', 'err');
    }
  };

  const handleExportShowcaseCard = async () => {
    setIsExportingCard(true);
    try {
      const blob = await generateShowcaseCardBlob(config, customWallpaperUrl);
      const filename = `${sanitizeFileName(config.name)}_preview.png`;
      triggerDownload(blob, filename);
      showToast(`Tarjeta PNG descargada: ${filename}`);
    } catch {
      showToast('Error al generar la tarjeta PNG', 'err');
    } finally {
      setIsExportingCard(false);
    }
  };

  const handleResetCurrent = () => {
    const preset =
      THEME_PRESETS.find((p) => p.id === activePresetId) ?? THEME_PRESETS[0];
    setConfig(structuredClone(preset.config));
    setActivePresetId(preset.id);
    setOverrides({});
    showToast('Valores restablecidos');
  };

  const handleImportZip = async (file: File) => {
    try {
      const result = await importThemeFromZip(file);
      setConfig((prev) => ({
        ...prev,
        ...result.config,
        colors: {
          ...prev.colors,
          ...(result.config.colors ?? {}),
        },
      }));
      setOverrides(result.overrides);
      setActivePresetId(null);
      showToast(`Tema importado: ${file.name}`);
    } catch {
      showToast('No se pudo leer ese archivo .zip', 'err');
    }
  };

  const handleSaveToCollection = () => {
    const hasManualOverrides = Boolean(
      overrides.metadata ||
        overrides.variables ||
        overrides.styleSheetMd2 ||
        overrides.styleSheetMd2Border ||
        overrides.roundedKeysPatch
    );
    const entry: SavedTheme = {
      uid: `saved_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      savedAt: Date.now(),
      config: structuredClone(config),
      manualOverrides: hasManualOverrides ? { ...overrides } : undefined,
    };
    setCollection((prev) => [entry, ...prev]);
    showToast(`«${config.name}» guardado en tu colección`);
  };

  const handleDownloadThemeZip = async () => {
    setIsExporting(true);
    try {
      const blob = await buildThemeZipBlob(config, overrides);
      const filename = `${sanitizeFileName(config.name)}.zip`;
      triggerDownload(blob, filename);
      showToast(`Descargado ${filename}`);
    } catch {
      showToast('Error al generar el archivo .zip', 'err');
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadSingleSaved = async (
    item: Pick<SavedTheme, 'config' | 'manualOverrides'>
  ) => {
    setIsExporting(true);
    try {
      const blob = await buildThemeZipBlob(item.config, item.manualOverrides);
      const filename = `${sanitizeFileName(item.config.name)}.zip`;
      triggerDownload(blob, filename);
      showToast(`Descargado ${filename}`);
    } catch {
      showToast('Error al exportar el tema', 'err');
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadPack = async () => {
    if (collection.length === 0) return;
    setIsExporting(true);
    try {
      const blob = await buildCollectionPackBlob(collection);
      triggerDownload(blob, 'Mi_Coleccion.pack');
      showToast(`Mi_Coleccion.pack descargado (${collection.length} temas)`);
    } catch {
      showToast('Error al empaquetar la colección', 'err');
    } finally {
      setIsExporting(false);
    }
  };

  const handleEditCode = (file: ThemeFileKey, nextValue: string) => {
    setOverrides((prev) => ({
      ...prev,
      [file]: nextValue,
    }));
  };

  const handleResetCodeFile = (file: ThemeFileKey) => {
    setOverrides((prev) => {
      const copy = { ...prev };
      delete copy[file];
      return copy;
    });
    showToast('Archivo sincronizado con los controles');
  };

  const renderRightTabContent = () => (
    <>
      {rightTab === 'preview' && (
        <KeyboardSimulator
          config={config}
          texturePreviewUrl={texturePreviewUrl}
          customWallpaperUrl={customWallpaperUrl}
          onUploadWallpaper={(url) => {
            setCustomWallpaperUrl(url);
            showToast('Tu fondo de pantalla se aplicó en el simulador');
          }}
          onExtractPaletteFromWallpaper={handleExtractPaletteFromWallpaper}
          onExportShowcaseCard={handleExportShowcaseCard}
          isExportingCard={isExportingCard}
        />
      )}

      {rightTab === 'code' && (
        <LiveCodeEditor
          files={generatedFiles}
          overrides={overrides}
          includeRoundedPatch={config.exportCornerRadius !== false}
          hasTexture={config.texture.enabled}
          texturePreviewUrl={texturePreviewUrl}
          onEditFile={handleEditCode}
          onResetFile={handleResetCodeFile}
          onResetAll={() => {
            setOverrides({});
            showToast('Código sincronizado desde controles');
          }}
        />
      )}

      {rightTab === 'collection' && (
        <CollectionPanel
          themes={collection}
          onSaveCurrent={handleSaveToCollection}
          onLoadTheme={(item) => {
            setConfig(structuredClone(item.config));
            setOverrides(item.manualOverrides ?? {});
            setActivePresetId(null);
            setRightTab('preview');
            showToast(`Cargado «${item.config.name}»`);
          }}
          onDeleteTheme={(uid) => {
            setCollection((prev) => prev.filter((x) => x.uid !== uid));
          }}
          onDownloadSingle={handleDownloadSingleSaved}
          onDownloadPack={handleDownloadPack}
          onClearAll={() => {
            setCollection([]);
            showToast('Colección vaciada');
          }}
          isExporting={isExporting}
        />
      )}

      {rightTab === 'audit' && <AuditPanel checks={auditChecks} />}
    </>
  );

  const renderCreatorFooter = () => (
    <footer className="mt-auto px-4 lg:px-8 py-6 text-center text-xs text-[#FDFDFD]/70">
      Created by Jael
    </footer>
  );

  return (
    <div
      className={`min-h-screen flex flex-col text-slate-100 overflow-x-clip ${
        inEditor ? 'bg-[#0B0E19]' : 'bg-black'
      }`}
    >
      {/* ======================================================
          HEADER: ZERO CLIPPING ON 360px-412px MOBILE + FULL DESKTOP
         ====================================================== */}
      <header
        inert={stage.view === 'preview'}
        className={`sticky top-0 z-30 flex h-14 items-center justify-between gap-2 px-3 sm:px-4 lg:px-6 ${
          inEditor
            ? 'border-b border-[#1E2538] bg-[#0B0E19]/95 backdrop-blur-md'
            : 'bg-black'
        }`}
      >
        {/* Left: Brand Wordmark */}
        <a
          href="#studio"
          onClick={(e) => {
            e.preventDefault();
            if (!inEditor) {
              window.scrollTo(0, 0);
              return;
            }
            setRightTab('preview');
            setMobileTab('view');
          }}
          translate="no"
          className="notranslate text-[15px] sm:text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          PixelBoard Studio
        </a>

        {/* Right: Compact Icon Utilities (Mobile) / Labeled Utilities (Desktop) + Primary Export .zip */}
        <div className="flex items-center gap-1.5 sm:gap-2 lg:gap-2.5 shrink-0">
          <PWAInstallButton />

          {inEditor && (
            <button
              type="button"
              onClick={backToGallery}
              className="hidden lg:flex h-9 items-center gap-1.5 rounded-xl border border-[#1E2538] bg-[#121626] px-3 text-xs font-medium text-slate-200 hover:bg-white/8 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LayoutGrid className="h-3.5 w-3.5 text-[#75EBCB]" />
              Galería
            </button>
          )}

          <button
            type="button"
            hidden={!inEditor}
            onClick={handleSaveToCollection}
            title="Guardar en colección"
            aria-label="Guardar en colección"
            className="relative flex h-11 w-10 sm:w-11 lg:w-auto lg:h-9 items-center justify-center gap-1.5 rounded-xl border border-[#1E2538] bg-[#121626] lg:px-3 text-xs font-medium text-slate-200 hover:bg-white/8 hover:border-white/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FolderPlus className="h-4 w-4 lg:h-3.5 lg:w-3.5 text-[#75EBCB] shrink-0" />
            <span className="hidden lg:inline">Guardar</span>
            {collection.length > 0 && (
              <span className="lg:static absolute -top-1 -right-1 flex h-4 min-w-[16px] lg:h-auto lg:min-w-0 items-center justify-center rounded-full lg:rounded-none bg-[#75EBCB] lg:bg-transparent px-1 lg:px-0 font-mono text-[10px] lg:text-[11px] font-bold lg:font-medium text-[#0B0E19] lg:text-[#75EBCB] tabular-nums">
                {collection.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setCreatorOpen(true)}
            translate="no"
            className={`notranslate ${inEditor ? 'hidden lg:flex' : 'flex'} h-11 lg:h-9 items-center text-xs font-medium text-slate-400 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer px-1.5`}
          >
            wrbycker
          </button>

          <button
            type="button"
            hidden={!inEditor}
            disabled={isExporting}
            onClick={handleDownloadThemeZip}
            className="flex h-11 lg:h-9 items-center justify-center gap-1.5 rounded-xl bg-[#7239FC] hover:bg-[#824EFF] px-3 sm:px-4 text-xs sm:text-[13px] font-semibold text-white disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 hidden sm:block shrink-0" />
            <span>
              Exportar{' '}
              <span translate="no" className="notranslate">
                .zip
              </span>
            </span>
          </button>
        </div>
      </header>

      <ThemeGallery
        hidden={inEditor}
        previewPresetId={stage.view === 'preview' ? stage.presetId : null}
        activePresetId={activePresetId}
        draftName={activePresetId === null ? config.name : null}
        collectionCount={collection.length}
        isExporting={isExporting}
        onPreview={(preset) => open({ view: 'preview', presetId: preset.id })}
        onClosePreview={backToGallery}
        onCustomize={(preset) => {
          handleSelectPreset(preset);
          openEditor('color');
        }}
        onExport={(preset) =>
          handleDownloadSingleSaved({
            config: { ...structuredClone(preset.config), author: config.author },
          })
        }
        onContinueDraft={() => openEditor('color')}
        onOpenCollection={() => openEditor('view', 'collection')}
      />
      {!inEditor && renderCreatorFooter()}

      {inEditor && (
        <>
      {/* ======================================================
          DESKTOP STUDIO LAYOUT (lg: >= 1024px, UNCHANGED COLUMNS)
         ====================================================== */}
      <div className="hidden lg:block">
        <PresetRail
          variant="desktop"
          activePresetId={activePresetId}
          onSelectPreset={handleSelectPreset}
        />
      </div>

      <main className="hidden lg:grid flex-1 lg:grid-cols-[400px_1fr] min-w-0">
        <DesignControlsPanel
          config={config}
          texturePreviewUrl={texturePreviewUrl}
          sectionFilter="all"
          onUpdateConfig={handleUpdateConfig}
          onUpdateColor={handleUpdateColor}
          onUpdateTexture={handleUpdateTexture}
          onGenerateFromSeed={handleGenerateFromSeed}
          onResetCurrent={handleResetCurrent}
          onImportZip={handleImportZip}
        />

        <section className="flex flex-col bg-[#0B0E19] min-w-0 lg:h-[calc(100vh-120px)] lg:overflow-y-auto">
          <div className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-[#1E2538] bg-[#0B0E19]/95 backdrop-blur-sm px-6 py-2.5 overflow-x-auto">
            <div className="flex items-center gap-1 rounded-xl border border-[#1E2538] bg-[#121626] p-1 shrink-0">
              <button
                type="button"
                onClick={() => setRightTab('preview')}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  rightTab === 'preview'
                    ? 'bg-[#7239FC] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                Vista previa
              </button>

              <button
                type="button"
                onClick={() => setRightTab('code')}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  rightTab === 'code'
                    ? 'bg-[#7239FC] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Code2 className="h-3.5 w-3.5" />
                Editor de código
              </button>

              <button
                type="button"
                onClick={() => setRightTab('collection')}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  rightTab === 'collection'
                    ? 'bg-[#7239FC] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Package className="h-3.5 w-3.5" />
                Colección
                {collection.length > 0 && (
                  <span className="font-mono text-[11px] tabular-nums text-[#75EBCB]">
                    {collection.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setRightTab('audit')}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  rightTab === 'audit'
                    ? 'bg-[#7239FC] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Auditoría
                {failCount > 0 ? (
                  <span className="font-mono text-[11px] tabular-nums text-rose-400">
                    {failCount}
                  </span>
                ) : warnCount > 0 ? (
                  <span className="font-mono text-[11px] tabular-nums text-amber-300">
                    {warnCount}
                  </span>
                ) : null}
              </button>
            </div>

            <button
              type="button"
              onClick={handleCopyShareLink}
              className="flex items-center gap-1.5 rounded-xl border border-[#1E2538] bg-[#121626] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/8 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Copiar enlace con este tema para compartir en la comunidad"
            >
              <Link2 className="h-3.5 w-3.5 text-[#75EBCB]" />
              Compartir enlace
            </button>
          </div>

          <div className="flex-1 px-8 py-6 max-w-4xl w-full mx-auto">
            {renderRightTabContent()}
          </div>

          {renderCreatorFooter()}
        </section>
      </main>

      {/* ======================================================
          MOBILE STUDIO LAYOUT (< lg: FOCUSED TABBED SCREENS)
         ====================================================== */}
      <main className="lg:hidden flex-1 flex flex-col gap-4 px-4 pt-4 pb-24 min-w-0 max-w-full">
        {mobileTab === 'design' && (
          <>
            <DesignControlsPanel
              config={config}
              texturePreviewUrl={texturePreviewUrl}
              sectionFilter="design"
              onUpdateConfig={handleUpdateConfig}
              onUpdateColor={handleUpdateColor}
              onUpdateTexture={handleUpdateTexture}
              onGenerateFromSeed={handleGenerateFromSeed}
              onResetCurrent={handleResetCurrent}
              onImportZip={handleImportZip}
            />
            <CompactKeyboardPreview
              config={config}
              texturePreviewUrl={texturePreviewUrl}
              onOpenFullView={() => {
                setRightTab('preview');
                setMobileTab('view');
              }}
            />
          </>
        )}

        {mobileTab === 'color' && (
          <>
            {/* Fija bajo la cabecera: cada color se ve en el teclado al cambiarlo */}
            <div className="sticky top-14 z-20 -mx-4 -mt-4 bg-[#0B0E19] px-4 pt-3 pb-2">
              <CompactKeyboardPreview
                config={config}
                texturePreviewUrl={texturePreviewUrl}
              />
            </div>
            <DesignControlsPanel
              config={config}
              texturePreviewUrl={texturePreviewUrl}
              sectionFilter="color"
              onUpdateConfig={handleUpdateConfig}
              onUpdateColor={handleUpdateColor}
              onUpdateTexture={handleUpdateTexture}
              onGenerateFromSeed={handleGenerateFromSeed}
              onResetCurrent={handleResetCurrent}
              onImportZip={handleImportZip}
            />
          </>
        )}

        {mobileTab === 'background' && (
          <>
            <DesignControlsPanel
              config={config}
              texturePreviewUrl={texturePreviewUrl}
              sectionFilter="background"
              customWallpaperUrl={customWallpaperUrl}
              onUploadWallpaper={(url) => {
                setCustomWallpaperUrl(url);
                showToast('Tu fondo de pantalla se aplicó en el simulador');
              }}
              onExtractPaletteFromWallpaper={handleExtractPaletteFromWallpaper}
              onExportShowcaseCard={handleExportShowcaseCard}
              isExportingCard={isExportingCard}
              onUpdateConfig={handleUpdateConfig}
              onUpdateColor={handleUpdateColor}
              onUpdateTexture={handleUpdateTexture}
              onGenerateFromSeed={handleGenerateFromSeed}
              onResetCurrent={handleResetCurrent}
              onImportZip={handleImportZip}
            />
            <CompactKeyboardPreview
              config={config}
              texturePreviewUrl={texturePreviewUrl}
              onOpenFullView={() => {
                setRightTab('preview');
                setMobileTab('view');
              }}
            />
          </>
        )}

        {mobileTab === 'view' && (
          <div className="flex flex-col gap-4 min-w-0">
            {/* Mobile sub-tabs inside Vista for Simulator, Code, Collection, Audit + Share */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 pb-0.5">
              <div className="flex items-center gap-1 rounded-xl border border-[#1E2538] bg-[#121626] p-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setRightTab('preview')}
                  className={`flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    rightTab === 'preview'
                      ? 'bg-[#7239FC] text-white'
                      : 'text-slate-400'
                  }`}
                >
                  <Eye className="h-3.5 w-3.5" />
                  Simulador
                </button>
                <button
                  type="button"
                  onClick={() => setRightTab('code')}
                  className={`flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    rightTab === 'code'
                      ? 'bg-[#7239FC] text-white'
                      : 'text-slate-400'
                  }`}
                >
                  <Code2 className="h-3.5 w-3.5" />
                  Código
                </button>
                <button
                  type="button"
                  onClick={() => setRightTab('collection')}
                  className={`flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    rightTab === 'collection'
                      ? 'bg-[#7239FC] text-white'
                      : 'text-slate-400'
                  }`}
                >
                  <Package className="h-3.5 w-3.5" />
                  Colección
                  {collection.length > 0 && (
                    <span className="font-mono text-[11px] tabular-nums text-[#75EBCB]">
                      {collection.length}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setRightTab('audit')}
                  className={`flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    rightTab === 'audit'
                      ? 'bg-[#7239FC] text-white'
                      : 'text-slate-400'
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Auditoría
                  {failCount > 0 ? (
                    <span className="font-mono text-[11px] tabular-nums text-rose-400">
                      {failCount}
                    </span>
                  ) : warnCount > 0 ? (
                    <span className="font-mono text-[11px] tabular-nums text-amber-300">
                      {warnCount}
                    </span>
                  ) : null}
                </button>
              </div>

              <button
                type="button"
                onClick={handleCopyShareLink}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#1E2538] bg-[#121626] px-3 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                title="Copiar enlace editable del tema"
              >
                <Link2 className="h-3.5 w-3.5 text-[#75EBCB]" />
                Compartir
              </button>
            </div>

            {renderRightTabContent()}

            <div className="pt-2 -mx-4">{renderCreatorFooter()}</div>
          </div>
        )}
      </main>

      {/* ======================================================
          STICKY BOTTOM NAVIGATION BAR (MOBILE ONLY, lg:hidden)
         ====================================================== */}
      <nav
        aria-label="Navegación principal móvil"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[#1E2538] bg-[#0B0E19]/95 backdrop-blur-md pb-safe"
      >
        <div className="grid grid-cols-5 items-center h-16 px-1.5">
          {MOBILE_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = mobileTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() =>
                  item.id === 'presets'
                    ? backToGallery()
                    : setMobileTab(item.id)
                }
                className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl mx-0.5 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#121626] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon
                  className={`h-5 w-5 shrink-0 ${
                    isActive ? 'text-[#75EBCB]' : 'text-slate-400'
                  }`}
                />
                <span className="text-[11px] font-medium leading-none tracking-tight whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
        </>
      )}

      {/* Creator / Brand / Guide Modal */}
      <CreatorModal open={creatorOpen} onClose={() => setCreatorOpen(false)} />

      {/* Offline status indicator */}
      <OfflineIndicator />

      {/* Toast Notification (lifted above sticky bottom bar on mobile) */}
      {toast && (
        <div
          className={`fixed bottom-20 left-4 right-4 sm:left-auto sm:right-5 lg:bottom-5 z-50 flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium shadow-xl ${
            toast.tone === 'ok'
              ? 'border-[#75EBCB]/35 bg-[#11181B] text-[#75EBCB]'
              : 'border-rose-400/35 bg-[#1E1215] text-rose-200'
          }`}
          role="status"
          aria-live="polite"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span className="truncate">{toast.message}</span>
        </div>
      )}
    </div>
  );
}
