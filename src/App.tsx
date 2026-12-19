import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Code2,
  Download,
  Eye,
  FolderPlus,
  Link2,
  Package,
  ShieldCheck,
} from 'lucide-react';
import { AuditPanel } from './components/AuditPanel';
import { CollectionPanel } from './components/CollectionPanel';
import { CreatorModal } from './components/CreatorModal';
import { DesignControlsPanel } from './components/DesignControlsPanel';
import { KeyboardSimulator } from './components/KeyboardSimulator';
import { LiveCodeEditor } from './components/LiveCodeEditor';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PresetRail } from './components/PresetRail';
import { PWAInstallButton } from './components/PWAInstallButton';
import { DEFAULT_THEME_CONFIG, THEME_PRESETS } from './data/presets';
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
import { generateBgTextureDataUrl } from './utils/texture';

type RightTab = 'preview' | 'code' | 'collection' | 'audit';

const STORAGE_COLLECTION_KEY = 'pb_studio_collection_v1';
const STORAGE_DRAFT_KEY = 'pb_studio_draft_v1';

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

export default function App() {
  const [initialBoot] = useState(loadInitialConfig);
  const [config, setConfig] = useState<ThemeConfig>(initialBoot.config);
  const [activePresetId, setActivePresetId] = useState<string | null>(
    initialBoot.fromSharedLink ? null : THEME_PRESETS[0].id
  );
  const [overrides, setOverrides] = useState<ManualOverrides>({});
  const [rightTab, setRightTab] = useState<RightTab>('preview');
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

  const texturePreviewUrl = useMemo(
    () => generateBgTextureDataUrl(config.texture),
    [config.texture]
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
    setConfig((prev) => ({
      ...prev,
      colors: {
        ...prev.colors,
        [key]: next,
      },
    }));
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
      `Paleta ${translucent ? 'Glass' : 'Sólida'} generada desde ${seedHex}`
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
      window.history.replaceState(null, '', url);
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

  const handleDownloadSingleSaved = async (item: SavedTheme) => {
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

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0C10] text-slate-100">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-white/8 bg-[#0B0C10]/95 backdrop-blur-md px-4 lg:px-6 h-14">
        {/* Zone 1: Brand Wordmark */}
        <a
          href="#studio"
          onClick={(e) => {
            e.preventDefault();
            setRightTab('preview');
          }}
          className="text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          PixelBoard Studio
        </a>

        {/* Zone 2: Secondary actions / navigation */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <PWAInstallButton />

          <button
            type="button"
            onClick={handleSaveToCollection}
            className="flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FolderPlus className="h-3.5 w-3.5 text-teal-300" />
            <span className="hidden sm:inline">Guardar en Colección</span>
            <span className="sm:hidden">Guardar</span>
            {collection.length > 0 && (
              <span className="font-mono text-[11px] text-teal-300 tabular-nums">
                ({collection.length})
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setCreatorOpen(true)}
            className="hidden md:flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer px-1"
          >
            wrbycker
          </button>
        </div>

        {/* Zone 3: Primary Action */}
        <div className="shrink-0">
          <button
            type="button"
            disabled={isExporting}
            onClick={handleDownloadThemeZip}
            className="flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 sm:px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Descargar Tema (.zip)</span>
            <span className="sm:hidden">.zip</span>
          </button>
        </div>
      </header>

      {/* Preset Selector Rail */}
      <PresetRail
        activePresetId={activePresetId}
        onSelectPreset={handleSelectPreset}
      />

      {/* Main 2-Panel Studio */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-[400px_1fr] min-w-0">
        {/* Left Panel: Total Design Controls */}
        <DesignControlsPanel
          config={config}
          texturePreviewUrl={texturePreviewUrl}
          onUpdateConfig={handleUpdateConfig}
          onUpdateColor={handleUpdateColor}
          onUpdateTexture={handleUpdateTexture}
          onGenerateFromSeed={handleGenerateFromSeed}
          onResetCurrent={handleResetCurrent}
          onImportZip={handleImportZip}
        />

        {/* Right Panel: Interactive Simulator, Code Editor, Collection & Audit */}
        <section className="flex flex-col bg-[#0B0C10] min-w-0 lg:h-[calc(100vh-116px)] lg:overflow-y-auto">
          {/* Segmented Right Panel Tabs + Share Link */}
          <div className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-white/8 bg-[#0B0C10]/95 backdrop-blur-sm px-4 lg:px-6 py-2.5 overflow-x-auto">
            <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#12141A] p-1 shrink-0">
              <button
                type="button"
                onClick={() => setRightTab('preview')}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  rightTab === 'preview'
                    ? 'bg-white/14 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                Vista previa
              </button>

              <button
                type="button"
                onClick={() => setRightTab('code')}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  rightTab === 'code'
                    ? 'bg-white/14 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Code2 className="h-3.5 w-3.5" />
                Editor de código
              </button>

              <button
                type="button"
                onClick={() => setRightTab('collection')}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  rightTab === 'collection'
                    ? 'bg-white/14 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Package className="h-3.5 w-3.5" />
                Colección
                {collection.length > 0 && (
                  <span className="font-mono text-[11px] tabular-nums text-teal-300">
                    {collection.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setRightTab('audit')}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  rightTab === 'audit'
                    ? 'bg-white/14 text-white'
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
              className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Copiar enlace con este tema para compartir en la comunidad"
            >
              <Link2 className="h-3.5 w-3.5 text-teal-300" />
              Compartir enlace
            </button>
          </div>

          {/* Active Right Panel Body */}
          <div className="flex-1 px-4 lg:px-8 py-6 max-w-4xl w-full mx-auto">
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
          </div>

          {/* Quiet Creator Footer */}
          <footer className="mt-auto border-t border-white/8 px-4 lg:px-8 py-5 flex flex-col gap-3 text-xs text-slate-500">
            <p className="max-w-2xl leading-relaxed text-slate-400">
              PixelBoard Studio nace de un proyecto que dejó de actualizarse,
              pero cuya utilidad sigue vigente. Como usuario de este teclado,
              decidí recuperar aquella idea, desarrollarla y devolverla
              gratuitamente a la comunidad.
            </p>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src="./brand/wrbycker-logo.jpg"
                  alt="Logo wrbycker"
                  referrerPolicy="no-referrer"
                  className="h-7 w-7 rounded-md object-cover border border-white/10 shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-slate-300 font-medium truncate">
                    Creado por Jael · WrBycker.
                  </p>
                  <p className="text-[11px] italic text-slate-500 truncate">
                    «No porque se haga igual, va a ser igual.»
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setCreatorOpen(true)}
                className="text-xs font-medium text-slate-300 hover:text-white underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Acerca de y Guía Android
              </button>
            </div>
          </footer>
        </section>
      </main>

      {/* Creator / Brand / Guide Modal */}
      <CreatorModal open={creatorOpen} onClose={() => setCreatorOpen(false)} />

      {/* Offline status indicator */}
      <OfflineIndicator />

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-xs font-medium shadow-xl ${
            toast.tone === 'ok'
              ? 'border-teal-400/30 bg-[#121819] text-teal-200'
              : 'border-rose-400/30 bg-[#1E1215] text-rose-200'
          }`}
          role="status"
          aria-live="polite"
        >
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
