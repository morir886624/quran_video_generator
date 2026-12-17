'use client';

import React, { useState, useRef } from 'react';
import {
  Chapter,
  Reciter,
  Verse,
  VideoConfig,
  BackgroundPresetId,
  BackgroundPresetCategory,
} from '@/types/quran';
import { VideoPreviewCanvas } from './VideoPreviewCanvas';
import { VideoExportModal } from './VideoExportModal';
import { ReciterModal } from './ReciterModal';
import { ProjectsModal } from './ProjectsModal';
import { VideoIntervalModal, formatIntervalTime } from './VideoIntervalModal';
import { ProjectDraft } from '@/lib/storage-db';
import { useBackButton } from '@/lib/back-button';
import { BACKGROUND_PRESETS, DEFAULT_VIDEO_CONFIG } from '@/lib/constants';
import {
  Download,
  Mic2,
  Palette,
  Type,
  BookOpen,
  FolderKanban,
  RotateCcw,
  Smartphone,
  Square,
  Monitor,
  Check,
  Upload,
  Sparkles,
  Settings,
  CircleDot,
  CheckCircle2,
  Loader2,
  Save,
  Trash2,
  Scissors,
  Image as ImageIcon,
  Wand2,
  Languages,
  Shuffle,
  Undo2,
  Redo2,
} from 'lucide-react';
import { isAyahAudioCached, downloadVerseKeysAudio } from '@/lib/audio-cache';
import { saveVideoConfig, clearSavedVideoConfig } from '@/lib/video-config-storage';
import { storeCustomMedia, loadCustomMedia, clearCustomMedia } from '@/lib/custom-media-storage';
import { VIRAL_STUDIO_TEMPLATES } from '@/lib/user-engagement';

interface VideoStudioProps {
  chapter: Chapter | null;
  verses: Verse[];
  allChapterVerses?: Verse[];
  audioUrls: string[];
  chapterAudioMap?: Record<string, string>;
  config: VideoConfig;
  onChangeConfig: (updates: Partial<VideoConfig>) => void;
  currentReciter: Reciter;
  onSelectReciter: (reciter: Reciter) => void;
  onBackToReader: () => void;
  onOpenAyahSelection?: () => void;
  onOpenTranslations?: () => void;
  selectedTranslationName?: string;
  onInspirePassage?: () => void;
  selectedVerseKeys?: Set<string>;
  selectedTranslationId?: number;
  onLoadProject?: (project: ProjectDraft) => void;
  onResetNewProject?: () => void;
  onViewInCreations?: () => void;
  onExportComplete?: () => void;
  theme?: 'dark' | 'light';
  onToggleTheme?: () => void;
}

const PRESET_COLORS = [
  { name: 'Pure White', value: '#FFFFFF' },
  { name: 'Warm Gold', value: '#FEF08A' },
  { name: 'Deep Gold', value: '#FCD34D' },
  { name: 'Emerald', value: '#10B981' },
  { name: 'Mint Green', value: '#6EE7B7' },
  { name: 'Cyan Blue', value: '#38BDF8' },
  { name: 'Lavender', value: '#C084FC' },
  { name: 'Soft Slate', value: '#CBD5E1' },
  { name: 'Rose', value: '#FB7185' },
];

export const VideoStudio: React.FC<VideoStudioProps> = ({
  chapter,
  verses,
  allChapterVerses,
  audioUrls,
  chapterAudioMap,
  config,
  onChangeConfig,
  currentReciter,
  onSelectReciter,
  onBackToReader,
  onOpenAyahSelection,
  onOpenTranslations,
  selectedTranslationName = 'Saheeh International',
  onInspirePassage,
  selectedVerseKeys = new Set(),
  selectedTranslationId = 20,
  onLoadProject,
  onResetNewProject,
  onViewInCreations,
  onExportComplete,
}) => {
  // Multi-step Undo / Redo history for fearless studio experimenting
  const [undoStack, setUndoStack] = useState<VideoConfig[]>([]);
  const [redoStack, setRedoStack] = useState<VideoConfig[]>([]);
  const configRef = useRef<VideoConfig>(config);
  React.useEffect(() => {
    configRef.current = config;
  }, [config]);

  const applyConfig = React.useCallback(
    (updates: Partial<VideoConfig>) => {
      setUndoStack((prev) => [...prev.slice(-24), configRef.current]);
      setRedoStack([]);
      onChangeConfig(updates);
    },
    [onChangeConfig]
  );

  const handleUndo = React.useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const previous = prev[prev.length - 1];
      setRedoStack((r) => [...r.slice(-24), configRef.current]);
      onChangeConfig(previous);
      return prev.slice(0, -1);
    });
  }, [onChangeConfig]);

  const handleRedo = React.useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const next = prev[prev.length - 1];
      setUndoStack((u) => [...u.slice(-24), configRef.current]);
      onChangeConfig(next);
      return prev.slice(0, -1);
    });
  }, [onChangeConfig]);

  // Keyboard shortcuts: Ctrl/Cmd+Z for Undo, Ctrl/Cmd+Shift+Z or Ctrl+Y for Redo
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        if (undoStack.length > 0) {
          e.preventDefault();
          handleUndo();
        }
      } else if (
        (e.metaKey || e.ctrlKey) &&
        ((e.key.toLowerCase() === 'z' && e.shiftKey) || e.key.toLowerCase() === 'y')
      ) {
        if (redoStack.length > 0) {
          e.preventDefault();
          handleRedo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undoStack.length, redoStack.length, handleUndo, handleRedo]);

  // Main Tabs: 'templates' | 'background' | 'typography' | 'color' | 'more'
  const [activeTab, setActiveTab] = useState<
    'templates' | 'background' | 'typography' | 'color' | 'more'
  >('templates');

  // Theme Preset Category: 'simple' | 'pictures'
  const getCategoryForPreset = (presetId: BackgroundPresetId): BackgroundPresetCategory => {
    const found = BACKGROUND_PRESETS.find((p) => p.id === presetId);
    return found?.category || 'pictures';
  };
  const [themeCategory, setThemeCategory] = useState<BackgroundPresetCategory>(() =>
    getCategoryForPreset(config.backgroundPreset)
  );
  const [backdropMood, setBackdropMood] = useState<'all' | 'night' | 'nature' | 'warm' | 'minimal'>('all');

  // Keep category tab in sync if preset changes from outside (e.g. loading a saved project)
  React.useEffect(() => {
    const cat = getCategoryForPreset(config.backgroundPreset);
    setThemeCategory(cat);
  }, [config.backgroundPreset]);

  // Sub-sections
  const [colorTarget, setColorTarget] = useState<'arabic' | 'translation' | 'accent'>('arabic');
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isReciterModalOpen, setIsReciterModalOpen] = useState(false);
  const [isProjectsModalOpen, setIsProjectsModalOpen] = useState(false);
  const [pendingVideoInterval, setPendingVideoInterval] = useState<{
    file: File | null;
    objectUrl: string;
    fileName: string;
    isNewUpload: boolean;
    initialStartTime: number | null;
    initialEndTime: number | null;
  } | null>(null);
  const [isAudioCached, setIsAudioCached] = useState<boolean>(false);
  const [isDownloadingAudio, setIsDownloadingAudio] = useState<boolean>(false);

  // Check if all selected verses audio are cached locally
  React.useEffect(() => {
    let isMounted = true;
    if (audioUrls.length === 0) return;

    Promise.all(audioUrls.map((url) => isAyahAudioCached(url))).then((results) => {
      if (isMounted) {
        setIsAudioCached(results.every(Boolean));
      }
    });

    return () => {
      isMounted = false;
    };
  }, [audioUrls]);

  const handlePreDownloadAudio = async () => {
    if (isDownloadingAudio || !chapter) return;
    setIsDownloadingAudio(true);
    try {
      const verseKeys = verses.map((v) => v.verse_key);
      await downloadVerseKeysAudio(currentReciter, verseKeys);
      setIsAudioCached(true);
    } catch (e) {
      console.warn('Pre-download audio error:', e);
    } finally {
      setIsDownloadingAudio(false);
    }
  };

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleCancelVideoInterval = () => {
    if (pendingVideoInterval?.isNewUpload && pendingVideoInterval.objectUrl) {
      try {
        URL.revokeObjectURL(pendingVideoInterval.objectUrl);
      } catch {}
    }
    setPendingVideoInterval(null);
  };

  // Wire hardware back button for modals
  useBackButton(isExportModalOpen, () => setIsExportModalOpen(false), 25);
  useBackButton(isReciterModalOpen, () => setIsReciterModalOpen(false), 25);
  useBackButton(isProjectsModalOpen, () => setIsProjectsModalOpen(false), 25);
  useBackButton(!!pendingVideoInterval, handleCancelVideoInterval, 25);

  const startAyah = verses[0]?.verse_number || 1;
  const endAyah = verses[verses.length - 1]?.verse_number || 1;

  // Reset adjustments to defaults
  const [justSaved, setJustSaved] = useState<boolean>(false);

  // Manually save style as default preset
  const handleSaveStyle = () => {
    saveVideoConfig(config);
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 2200);
  };

  // Reset adjustments to defaults and clear persisted preferences
  const handleResetDefaults = () => {
    clearSavedVideoConfig();
    applyConfig({
      ...DEFAULT_VIDEO_CONFIG,
      customMediaUrl: null,
      customMediaType: null,
      customVideoStartTime: null,
      customVideoEndTime: null,
    });
  };

  const handleConfirmVideoInterval = async (startTime: number, endTime: number) => {
    if (!pendingVideoInterval) return;
    const { file, objectUrl, isNewUpload } = pendingVideoInterval;
    const oldUrl = config.customMediaUrl;

    setPendingVideoInterval(null);

    onChangeConfig({
      customMediaUrl: objectUrl,
      customMediaType: 'video',
      customVideoStartTime: startTime,
      customVideoEndTime: endTime,
    });

    if (isNewUpload && oldUrl && oldUrl !== objectUrl && oldUrl.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(oldUrl);
      } catch {}
    }

    if (file) {
      try {
        await storeCustomMedia(file);
      } catch (err) {
        console.error('Failed to store custom media', err);
      }
    }
  };

  const handleOpenEditVideoInterval = () => {
    if (!config.customMediaUrl || config.customMediaType !== 'video') return;
    setPendingVideoInterval({
      file: null,
      objectUrl: config.customMediaUrl,
      fileName: 'Background Video',
      isNewUpload: false,
      initialStartTime: config.customVideoStartTime ?? null,
      initialEndTime: config.customVideoEndTime ?? null,
    });
  };

  // Custom background file upload handler
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const isVideo = file.type.startsWith('video/');
    const isImage = file.type.startsWith('image/');
    if (!isVideo && !isImage) return;

    const objectUrl = URL.createObjectURL(file);

    if (isVideo) {
      setPendingVideoInterval({
        file,
        objectUrl,
        fileName: file.name,
        isNewUpload: true,
        initialStartTime: null,
        initialEndTime: null,
      });
      return;
    }

    const oldUrl = config.customMediaUrl;
    onChangeConfig({
      customMediaUrl: objectUrl,
      customMediaType: 'image',
      customVideoStartTime: null,
      customVideoEndTime: null,
    });
    if (oldUrl && oldUrl !== objectUrl && oldUrl.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(oldUrl);
      } catch {}
    }

    try {
      await storeCustomMedia(file);
    } catch (err) {
      console.error('Failed to store custom media', err);
    }
  };

  React.useEffect(() => {
    const restoreMedia = async () => {
      try {
        const file = await loadCustomMedia();
        if (file) {
          const isVideo = file.type.startsWith('video/');
          const objectUrl = URL.createObjectURL(file);
          onChangeConfig({
            customMediaUrl: objectUrl,
            customMediaType: isVideo ? 'video' : 'image',
          });
        }
      } catch (err) {
        console.error('Failed to restore custom media', err);
      }
    };
    
    // Check if we already have a blob URL, if not check indexedDB
    if (!config.customMediaUrl || !config.customMediaUrl.startsWith('blob:')) {
      restoreMedia();
    }
  }, []); // Run only on mount

  // Theme Presets separated into Simple and Pictures (combining all 34 nature & scenic pictures)
  const THEMES: {
    id: BackgroundPresetId;
    title: string;
    subtitle: string;
    category: BackgroundPresetCategory;
    particleType: 'stars' | 'geometric' | 'dust' | 'rain' | 'glow' | 'minimal';
    cardStyle: React.CSSProperties;
    hasWhiteDots?: boolean;
    hasGoldDots?: boolean;
  }[] = [
    // =========================================================================
    // PART 1: SIMPLE (23 Gradient & Atmospheric Themes)
    // =========================================================================
    {
      id: 'midnight',
      title: 'Midnight',
      subtitle: 'Stars',
      category: 'simple',
      particleType: 'stars',
      cardStyle: {
        background: 'radial-gradient(circle at 50% 50%, #13224B 0%, #080D1D 100%)',
      },
      hasWhiteDots: true,
    },
    {
      id: 'emerald',
      title: 'Emerald',
      subtitle: 'Geometric',
      category: 'simple',
      particleType: 'geometric',
      cardStyle: {
        background:
          'linear-gradient(135deg, #04382B 0%, #021C16 100%), repeating-linear-gradient(45deg, transparent, transparent 6px, rgba(255,255,255,0.06) 6px, rgba(255,255,255,0.06) 12px)',
      },
    },
    {
      id: 'gold',
      title: 'Golden',
      subtitle: 'Dust',
      category: 'simple',
      particleType: 'dust',
      cardStyle: {
        background: 'radial-gradient(circle at 60% 40%, #4D2605 0%, #1A0B02 100%)',
      },
      hasGoldDots: true,
    },
    {
      id: 'rain',
      title: 'Rain',
      subtitle: 'Solitude',
      category: 'simple',
      particleType: 'rain',
      cardStyle: {
        background:
          'linear-gradient(180deg, #062835 0%, #03141B 100%), repeating-linear-gradient(105deg, transparent, transparent 7px, rgba(56,189,248,0.12) 7px, rgba(56,189,248,0.12) 9px)',
      },
    },
    {
      id: 'desert',
      title: 'Desert',
      subtitle: 'Mirage',
      category: 'simple',
      particleType: 'glow',
      cardStyle: {
        background: 'radial-gradient(circle at 50% 50%, #3B234A 0%, #140C1A 85%)',
      },
    },
    {
      id: 'sapphire',
      title: 'Sapphire',
      subtitle: 'Oceanic',
      category: 'simple',
      particleType: 'glow',
      cardStyle: {
        background: 'linear-gradient(135deg, #061E3E 0%, #020B16 100%)',
      },
    },
    {
      id: 'ruby',
      title: 'Ruby',
      subtitle: 'Dusk',
      category: 'simple',
      particleType: 'dust',
      cardStyle: {
        background: 'linear-gradient(135deg, #2E060E 0%, #140104 100%)',
      },
      hasGoldDots: true,
    },
    {
      id: 'amethyst',
      title: 'Amethyst',
      subtitle: 'Sky',
      category: 'simple',
      particleType: 'stars',
      cardStyle: {
        background: 'radial-gradient(circle at 50% 50%, #18062B 0%, #0A0214 100%)',
      },
      hasWhiteDots: true,
    },
    {
      id: 'forest',
      title: 'Ancient',
      subtitle: 'Forest',
      category: 'simple',
      particleType: 'rain',
      cardStyle: {
        background: 'linear-gradient(180deg, #032211 0%, #011209 100%)',
      },
    },
    {
      id: 'oled',
      title: 'Minimal',
      subtitle: 'Plain',
      category: 'simple',
      particleType: 'minimal',
      cardStyle: {
        background: '#121829',
      },
    },
    {
      id: 'aurora',
      title: 'Aurora',
      subtitle: 'Borealis',
      category: 'simple',
      particleType: 'glow',
      cardStyle: { background: 'linear-gradient(135deg, #0B1B3D 0%, #061325 100%)' },
    },
    {
      id: 'dusk',
      title: 'Violet',
      subtitle: 'Dusk',
      category: 'simple',
      particleType: 'stars',
      cardStyle: { background: 'linear-gradient(135deg, #2A1625 0%, #160B12 100%)' },
    },
    {
      id: 'dawn',
      title: 'Soft',
      subtitle: 'Dawn',
      category: 'simple',
      particleType: 'dust',
      cardStyle: { background: 'linear-gradient(135deg, #30303A 0%, #181B21 100%)' },
    },
    {
      id: 'nebula',
      title: 'Cosmic',
      subtitle: 'Nebula',
      category: 'simple',
      particleType: 'stars',
      cardStyle: { background: 'linear-gradient(135deg, #1A0B2E 0%, #0D0516 100%)' },
    },
    {
      id: 'abyss',
      title: 'Ocean',
      subtitle: 'Abyss',
      category: 'simple',
      particleType: 'dust',
      cardStyle: { background: 'linear-gradient(135deg, #040812 0%, #020409 100%)' },
    },
    {
      id: 'twilight',
      title: 'Blue',
      subtitle: 'Twilight',
      category: 'simple',
      particleType: 'minimal',
      cardStyle: { background: 'linear-gradient(135deg, #1E213A 0%, #0F111C 100%)' },
    },
    {
      id: 'crimson-sky',
      title: 'Crimson',
      subtitle: 'Sky',
      category: 'simple',
      particleType: 'dust',
      cardStyle: { background: 'linear-gradient(135deg, #3D1418 0%, #1F0A0C 100%)' },
    },
    {
      id: 'sandstorm',
      title: 'Desert',
      subtitle: 'Sandstorm',
      category: 'simple',
      particleType: 'dust',
      cardStyle: { background: 'linear-gradient(135deg, #3A2818 0%, #1D140C 100%)' },
    },
    {
      id: 'ocean-deep',
      title: 'Deep',
      subtitle: 'Blue Sea',
      category: 'simple',
      particleType: 'glow',
      cardStyle: { background: 'linear-gradient(135deg, #061A2B 0%, #030D15 100%)' },
    },
    {
      id: 'forest-mist',
      title: 'Forest',
      subtitle: 'Mist',
      category: 'simple',
      particleType: 'rain',
      cardStyle: { background: 'linear-gradient(135deg, #10241A 0%, #08120D 100%)' },
    },
    {
      id: 'golden-hour',
      title: 'Golden',
      subtitle: 'Hour',
      category: 'simple',
      particleType: 'glow',
      cardStyle: { background: 'linear-gradient(135deg, #3D2B14 0%, #1F150A 100%)' },
    },
    {
      id: 'moonlight',
      title: 'Moonlight',
      subtitle: 'Shadow',
      category: 'simple',
      particleType: 'stars',
      cardStyle: { background: 'linear-gradient(135deg, #121A2F 0%, #090D17 100%)' },
    },
    {
      id: 'starlight',
      title: 'Starlight',
      subtitle: 'Void',
      category: 'simple',
      particleType: 'stars',
      cardStyle: { background: 'linear-gradient(135deg, #0B0D17 0%, #05060B 100%)' },
    },

    // =========================================================================
    // PART 2: PICTURES (34 Nature & Scenic Picture Presets Combined)
    // =========================================================================
    {
      id: 'dawn-awakening',
      title: 'Dawn Awakening',
      subtitle: 'Golden Peaks',
      category: 'pictures',
      particleType: 'glow',
      cardStyle: {
        background: 'linear-gradient(135deg, #1E1B4B 0%, #D97706 100%)',
        backgroundImage: 'url(/backgrounds/dawn-awakening.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      },
    },
    {
      id: 'celestial-aurora',
      title: 'Celestial Aurora',
      subtitle: 'Arctic Lights',
      category: 'pictures',
      particleType: 'stars',
      cardStyle: {
        background: 'linear-gradient(135deg, #042F2E 0%, #10B981 100%)',
        backgroundImage: 'url(/backgrounds/celestial-aurora.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      },
    },
    {
      id: 'desert-miracle',
      title: 'Desert Miracle',
      subtitle: 'Dune Bloom',
      category: 'pictures',
      particleType: 'dust',
      cardStyle: {
        background: 'linear-gradient(135deg, #451A03 0%, #10B981 100%)',
        backgroundImage: 'url(/backgrounds/desert-miracle.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      },
    },
    {
      id: 'moonlit-ocean',
      title: 'Moonlit Ocean',
      subtitle: 'Silver Waves',
      category: 'pictures',
      particleType: 'stars',
      cardStyle: {
        background: 'linear-gradient(135deg, #0F172A 0%, #38BDF8 100%)',
        backgroundImage: 'url(/backgrounds/moonlit-ocean.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      },
    },
    {
      id: 'luminous-woods',
      title: 'Luminous Woods',
      subtitle: 'Sacred Forest',
      category: 'pictures',
      particleType: 'glow',
      cardStyle: {
        background: 'linear-gradient(135deg, #064E3B 0%, #06B6D4 100%)',
        backgroundImage: 'url(/backgrounds/luminous-woods.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      },
    },
    {
      id: 'eclipse-crown',
      title: 'Eclipse Crown',
      subtitle: 'Solar Corona',
      category: 'pictures',
      particleType: 'stars',
      cardStyle: {
        background: 'linear-gradient(135deg, #090A10 0%, #F59E0B 100%)',
        backgroundImage: 'url(/backgrounds/eclipse-crown.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      },
    },
    {
      id: 'sakura-breeze',
      title: 'Spring Breeze',
      subtitle: 'Blossom Valley',
      category: 'pictures',
      particleType: 'dust',
      cardStyle: {
        background: 'linear-gradient(135deg, #3B0764 0%, #F472B6 100%)',
        backgroundImage: 'url(/backgrounds/sakura-breeze.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      },
    },
    {
      id: 'cascading-waterfall',
      title: 'Cascading Light',
      subtitle: 'Misty Waterfall',
      category: 'pictures',
      particleType: 'rain',
      cardStyle: {
        background: 'linear-gradient(135deg, #0D9488 0%, #38BDF8 100%)',
        backgroundImage: 'url(/backgrounds/cascading-waterfall.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      },
    },
    {
      id: 'starry-oasis',
      title: 'Starry Oasis',
      subtitle: 'Milky Way',
      category: 'pictures',
      particleType: 'stars',
      cardStyle: {
        background: 'linear-gradient(135deg, #0F172A 0%, #818CF8 100%)',
        backgroundImage: 'url(/backgrounds/starry-oasis.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      },
    },
    {
      id: 'crystal-cavern',
      title: 'Crystal Cavern',
      subtitle: 'Amethyst Lake',
      category: 'pictures',
      particleType: 'geometric',
      cardStyle: {
        background: 'linear-gradient(135deg, #2E1065 0%, #C084FC 100%)',
        backgroundImage: 'url(/backgrounds/crystal-cavern.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      },
    },
    {
      id: 'autumn-stream',
      title: 'Autumn Stream',
      subtitle: 'Golden River',
      category: 'pictures',
      particleType: 'dust',
      cardStyle: {
        background: 'linear-gradient(135deg, #7C2D12 0%, #F59E0B 100%)',
        backgroundImage: 'url(/backgrounds/autumn-stream.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      },
    },
    {
      id: 'alpine-alpenglow',
      title: 'Alpine Alpenglow',
      subtitle: 'Winter Peaks',
      category: 'pictures',
      particleType: 'minimal',
      cardStyle: {
        background: 'linear-gradient(135deg, #1E293B 0%, #F43F5E 100%)',
        backgroundImage: 'url(/backgrounds/alpine-alpenglow.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      },
    },
    {
      id: 'ocean-cathedral',
      title: 'Ocean Cathedral',
      subtitle: 'Sunlit Reef',
      category: 'pictures',
      particleType: 'glow',
      cardStyle: {
        background: 'linear-gradient(135deg, #0369A1 0%, #22D3EE 100%)',
        backgroundImage: 'url(/backgrounds/ocean-cathedral.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      },
    },
    {
      id: 'moonlit-lotus',
      title: 'Moonlit Pond',
      subtitle: 'Blooming Lotus',
      category: 'pictures',
      particleType: 'glow',
      cardStyle: {
        background: 'linear-gradient(135deg, #064E3B 0%, #FDE047 100%)',
        backgroundImage: 'url(/backgrounds/moonlit-lotus.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      },
    },
    {
      id: 'sacred-gorge',
      title: 'Sacred Gorge',
      subtitle: 'Canyon Rays',
      category: 'pictures',
      particleType: 'dust',
      cardStyle: {
        background: 'linear-gradient(135deg, #7C2D12 0%, #FB923C 100%)',
        backgroundImage: 'url(/backgrounds/sacred-gorge.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      },
    },
    {
      id: 'primordial-earth',
      title: 'Primordial Earth',
      subtitle: 'Starry Basalt',
      category: 'pictures',
      particleType: 'dust',
      cardStyle: {
        background: 'linear-gradient(135deg, #450A0A 0%, #F97316 100%)',
        backgroundImage: 'url(/backgrounds/primordial-earth.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      },
    },
    {
      id: 'nordic-fjord',
      title: 'Misty Fjord',
      subtitle: 'Emerald Cliffs',
      category: 'pictures',
      particleType: 'minimal',
      cardStyle: {
        background: 'linear-gradient(135deg, #115E59 0%, #5EEAD4 100%)',
        backgroundImage: 'url(/backgrounds/nordic-fjord.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      },
    },
    {
      id: 'rain-garden',
      title: 'Rain Garden',
      subtitle: 'Botanical Sanctuary',
      category: 'pictures',
      particleType: 'rain',
      cardStyle: {
        background: 'linear-gradient(135deg, #14532D 0%, #4ADE80 100%)',
        backgroundImage: 'url(/backgrounds/rain-garden.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      },
    },
    {
      id: 'cosmic-pillars',
      title: 'Cosmic Pillars',
      subtitle: 'Deep Nebula',
      category: 'pictures',
      particleType: 'stars',
      cardStyle: {
        background: 'linear-gradient(135deg, #1E1B4B 0%, #A855F7 100%)',
        backgroundImage: 'url(/backgrounds/cosmic-pillars.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      },
    },
    {
      id: 'emerald-bamboo',
      title: 'Emerald Bamboo',
      subtitle: 'Misty Grove',
      category: 'pictures',
      particleType: 'glow',
      cardStyle: {
        background: 'linear-gradient(135deg, #065F46 0%, #34D399 100%)',
        backgroundImage: 'url(/backgrounds/emerald-bamboo.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      },
    },
    {
      id: 'parchment',
      title: 'Parchment',
      subtitle: 'Classic',
      category: 'pictures',
      particleType: 'dust',
      cardStyle: {
        background: 'linear-gradient(135deg, #D7C8A9 0%, #BFA67D 100%)',
        backgroundImage: 'url(/backgrounds/parchment-1.jpg)',
        backgroundSize: 'cover',
      },
    },
    {
      id: 'dark-paper',
      title: 'Charcoal',
      subtitle: 'Paper',
      category: 'pictures',
      particleType: 'dust',
      cardStyle: {
        background: 'linear-gradient(135deg, #2c2c2e 0%, #121214 100%)',
        backgroundImage: 'url(/backgrounds/dark-paper-1.jpg)',
        backgroundSize: 'cover',
      },
    },
    {
      id: 'terracotta',
      title: 'Terracotta',
      subtitle: 'Plaster',
      category: 'pictures',
      particleType: 'dust',
      cardStyle: {
        background: 'linear-gradient(135deg, #B5654C 0%, #592D1F 100%)',
        backgroundImage: 'url(/backgrounds/terracotta-1.jpg)',
        backgroundSize: 'cover',
      },
    },
    {
      id: 'canyon',
      title: 'Desert Canyon',
      subtitle: 'Gorge',
      category: 'pictures',
      particleType: 'dust',
      cardStyle: {
        background: 'linear-gradient(135deg, #d97d4c 0%, #591a0c 100%)',
        backgroundImage: 'url(/backgrounds/canyon.jpg)',
        backgroundSize: 'cover',
      },
    },
    {
      id: 'city-gate',
      title: 'City Gate',
      subtitle: 'Ancient',
      category: 'pictures',
      particleType: 'stars',
      cardStyle: {
        background: 'linear-gradient(135deg, #263b52 0%, #08101a 100%)',
        backgroundImage: 'url(/backgrounds/city-gate.jpg)',
        backgroundSize: 'cover',
      },
    },
    {
      id: 'arch-garden',
      title: 'Arch Garden',
      subtitle: 'Islamic',
      category: 'pictures',
      particleType: 'dust',
      cardStyle: {
        background: 'linear-gradient(135deg, #385947 0%, #0d1a12 100%)',
        backgroundImage: 'url(/backgrounds/arch-garden.jpg)',
        backgroundSize: 'cover',
      },
    },
    {
      id: 'mountain-sunrise',
      title: 'Mountain',
      subtitle: 'Sunrise',
      category: 'pictures',
      particleType: 'dust',
      cardStyle: {
        background: 'linear-gradient(135deg, #c96452 0%, #331016 100%)',
        backgroundImage: 'url(/backgrounds/mountain-sunrise.jpg)',
        backgroundSize: 'cover',
      },
    },
    {
      id: 'village',
      title: 'Village',
      subtitle: 'Sunset',
      category: 'pictures',
      particleType: 'dust',
      cardStyle: {
        background: 'linear-gradient(135deg, #d99a77 0%, #663b26 100%)',
        backgroundImage: 'url(/backgrounds/village.jpg)',
        backgroundSize: 'cover',
      },
    },
    {
      id: 'olive-valley',
      title: 'Olive Valley',
      subtitle: 'River',
      category: 'pictures',
      particleType: 'dust',
      cardStyle: {
        background: 'linear-gradient(135deg, #4a6b51 0%, #141f16 100%)',
        backgroundImage: 'url(/backgrounds/olive-valley.jpg)',
        backgroundSize: 'cover',
      },
    },
    {
      id: 'oasis',
      title: 'Peaceful',
      subtitle: 'Oasis',
      category: 'pictures',
      particleType: 'dust',
      cardStyle: {
        background: 'linear-gradient(135deg, #336e6a 0%, #0d2422 100%)',
        backgroundImage: 'url(/backgrounds/oasis.jpg)',
        backgroundSize: 'cover',
      },
    },
    {
      id: 'persian-valley',
      title: 'Persian',
      subtitle: 'Valley',
      category: 'pictures',
      particleType: 'dust',
      cardStyle: {
        background: 'linear-gradient(135deg, #6d8c4c 0%, #1c2e11 100%)',
        backgroundImage: 'url(/backgrounds/persian-valley.jpg)',
        backgroundSize: 'cover',
      },
    },
    {
      id: 'calm-sea',
      title: 'Calm Sea',
      subtitle: 'Diorama',
      category: 'pictures',
      particleType: 'stars',
      cardStyle: {
        background: 'linear-gradient(135deg, #1a3c63 0%, #06101c 100%)',
        backgroundImage: 'url(/backgrounds/calm-sea.jpg)',
        backgroundSize: 'cover',
      },
    },
    {
      id: 'sea-frameless',
      title: 'Calm Sea',
      subtitle: 'Frameless',
      category: 'pictures',
      particleType: 'stars',
      cardStyle: {
        background: 'linear-gradient(135deg, #1a3c63 0%, #06101c 100%)',
        backgroundImage: 'url(/backgrounds/sea-frameless.jpg)',
        backgroundSize: 'cover',
      },
    },
    {
      id: 'api-image',
      title: 'API Image',
      subtitle: 'Verse Art',
      category: 'pictures',
      particleType: 'minimal',
      cardStyle: {
        background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
      },
    },
  ];

  const filteredThemes = THEMES.filter((t) => {
    if (t.category !== themeCategory) return false;
    if (backdropMood === 'all') return true;
    const text = `${t.id} ${t.title} ${t.subtitle} ${t.particleType}`.toLowerCase();
    if (backdropMood === 'night') {
      return (
        t.particleType === 'stars' ||
        /night|moon|star|cosmic|nebula|aurora|eclipse|twilight|abyss|void/.test(text)
      );
    }
    if (backdropMood === 'nature') {
      return (
        t.particleType === 'rain' ||
        /sea|ocean|water|forest|woods|bamboo|fjord|valley|oasis|garden|rain|alpine|sakura|lotus|stream|olive|mountain/.test(
          text
        )
      );
    }
    if (backdropMood === 'warm') {
      return (
        t.particleType === 'dust' ||
        /gold|dawn|desert|sand|terracotta|canyon|gorge|parchment|autumn|ruby|crimson|earth|village|gate/.test(
          text
        )
      );
    }
    return t.particleType === 'minimal' || t.particleType === 'geometric' || /oled|paper|emerald|sapphire|arch/.test(text);
  });

  return (
    <div className="w-full max-w-6xl mx-auto px-2 sm:px-4 py-2 sm:py-3 transition-colors pb-18 lg:pb-6">
      {/* Main Studio Frame (Responsive Side-by-Side on Desktop, Portrait-First on Mobile) */}
      <VideoPreviewCanvas
        verses={verses}
        audioUrls={audioUrls}
        chapter={chapter}
        config={config}
        onChangeConfig={applyConfig}
        isModalOpen={isReciterModalOpen || isExportModalOpen || isProjectsModalOpen || !!pendingVideoInterval}
        studioHeaderActions={
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleUndo}
              disabled={undoStack.length === 0}
              aria-label="Undo last style change"
              title="Undo (Ctrl+Z)"
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold border border-slate-200/80 dark:border-slate-700 disabled:opacity-35 disabled:pointer-events-none transition-all cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Undo</span>
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={redoStack.length === 0}
              aria-label="Redo style change"
              title="Redo (Ctrl+Y)"
              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700 disabled:opacity-35 disabled:pointer-events-none transition-all cursor-pointer"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>
        }
        topBar={
          <div className="flex items-center justify-between gap-1.5 px-2.5 sm:px-3.5 py-2 bg-white/95 dark:bg-[#0E1626] border-b border-slate-200/90 dark:border-slate-800/80 transition-colors z-20">
            {/* Range of Ayahs Selector (Left) */}
            <button
              onClick={onOpenAyahSelection || onBackToReader}
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-100/90 hover:bg-slate-200/90 dark:bg-slate-800/90 dark:hover:bg-slate-700/90 border border-slate-200/70 dark:border-slate-700/70 active:scale-95 transition-all text-left min-w-0 flex-1 shadow-2xs group cursor-pointer"
              title="Tap to change Surah or Ayah range"
            >
              <BookOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 group-hover:scale-105 transition-transform" />
              <div className="flex flex-col min-w-0 truncate">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                    {chapter?.name_simple || 'Surah'}
                  </span>
                  <span className="text-[10px] sm:text-[11px] font-bold text-emerald-700 dark:text-emerald-300 font-mono shrink-0 bg-emerald-500/10 dark:bg-emerald-400/15 px-1.5 py-0.2 rounded-md border border-emerald-500/25">
                    {startAyah === endAyah ? `:${startAyah}` : `${startAyah}–${endAyah}`}
                  </span>
                </div>
                <span className="text-[9.5px] font-medium text-slate-500 dark:text-slate-400 truncate">
                  Tap to pick verses
                </span>
              </div>
            </button>

            {/* Quick Voice Reciter Pill (1-Tap Access!) */}
            <button
              type="button"
              onClick={() => setIsReciterModalOpen(true)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100/90 hover:bg-slate-200/90 dark:bg-slate-800/90 dark:hover:bg-slate-700/90 border border-slate-200/70 dark:border-slate-700/70 text-slate-700 dark:text-slate-200 text-[11px] font-bold active:scale-95 transition-all shrink-0 cursor-pointer max-w-[112px] sm:max-w-[140px]"
              title={`Reciter: ${currentReciter.name} (Tap to change voice)`}
            >
              <Mic2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="truncate">{currentReciter.name.split(' ')[0]}</span>
            </button>

            {/* 1-Tap Daily Passage Inspiration Button */}
            {onInspirePassage && (
              <button
                type="button"
                onClick={onInspirePassage}
                className="flex items-center gap-1 px-2 sm:px-2.5 py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/25 text-amber-700 dark:text-amber-300 text-[11px] font-bold active:scale-95 transition-all shrink-0 cursor-pointer"
                title="Inspire Me: Load a curated viral Quran passage"
                aria-label="Inspire Me with a curated Quran passage"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Inspire</span>
              </button>
            )}

            {/* Export Button (Right) */}
            <button
              onClick={() => setIsExportModalOpen(true)}
              className="flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs sm:text-sm shadow-md shadow-emerald-500/20 active:scale-95 transition-all shrink-0 cursor-pointer"
              title="Export HD video"
            >
              <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>Export</span>
            </button>
          </div>
        }
        quickStrip={
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500 shrink-0 pr-0.5">
              Styles:
            </span>
            {VIRAL_STUDIO_TEMPLATES.map((tpl) => {
              const isTplActive =
                !config.customMediaUrl &&
                config.backgroundPreset === tpl.configUpdates.backgroundPreset &&
                config.arabicTextColor === tpl.configUpdates.arabicTextColor;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => applyConfig(tpl.configUpdates)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 border transition-all cursor-pointer ${
                    isTplActive
                      ? 'bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-300'
                      : 'bg-slate-100 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: tpl.accentDot }}
                  />
                  <span>{tpl.name}</span>
                </button>
              );
            })}
          </div>
        }
        categoryTabs={
          <div className="grid grid-cols-5 gap-1">
            {/* TAB 0: 1-TAP VIRAL TEMPLATES */}
            <button
              onClick={() => setActiveTab('templates')}
              className={`flex flex-col items-center justify-center py-1 transition-all relative cursor-pointer ${
                activeTab === 'templates'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <div className="w-5 h-5 flex items-center justify-center mb-0.5">
                <Wand2 className={`w-4 h-4 ${activeTab === 'templates' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`} />
              </div>
              <span className="text-[9.5px] sm:text-[10.5px] font-bold tracking-wider uppercase">
                Templates
              </span>
              {activeTab === 'templates' && (
                <div className="h-[2.5px] bg-emerald-600 dark:bg-emerald-400 rounded-full w-full mt-1.5 shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
              )}
            </button>

            {/* TAB 1: BACKGROUND */}
            <button
              onClick={() => setActiveTab('background')}
              className={`flex flex-col items-center justify-center py-1 transition-all relative cursor-pointer ${
                activeTab === 'background'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <div className="w-5 h-5 flex items-center justify-center mb-0.5">
                <Palette className={`w-4 h-4 ${activeTab === 'background' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`} />
              </div>
              <span className="text-[9.5px] sm:text-[10.5px] font-bold tracking-wider uppercase">
                Backdrop
              </span>
              {activeTab === 'background' && (
                <div className="h-[2.5px] bg-emerald-600 dark:bg-emerald-400 rounded-full w-full mt-1.5 shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
              )}
            </button>

            {/* TAB 2: TYPOGRAPHY & SUBTITLES */}
            <button
              onClick={() => setActiveTab('typography')}
              className={`flex flex-col items-center justify-center py-1 transition-all relative cursor-pointer ${
                activeTab === 'typography'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <div className="w-5 h-5 flex items-center justify-center mb-0.5">
                <Type className={`w-4 h-4 ${activeTab === 'typography' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`} />
              </div>
              <span className="text-[9.5px] sm:text-[10.5px] font-bold tracking-wider uppercase">
                Subtitles
              </span>
              {activeTab === 'typography' && (
                <div className="h-[2.5px] bg-emerald-600 dark:bg-emerald-400 rounded-full w-full mt-1.5 shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
              )}
            </button>

            {/* TAB 3: COLOR */}
            <button
              onClick={() => setActiveTab('color')}
              className={`flex flex-col items-center justify-center py-1 transition-all relative cursor-pointer ${
                activeTab === 'color'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <div className="w-5 h-5 flex items-center justify-center mb-0.5">
                <CircleDot className={`w-4 h-4 ${activeTab === 'color' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`} />
              </div>
              <span className="text-[9.5px] sm:text-[10.5px] font-bold tracking-wider uppercase">
                Colors
              </span>
              {activeTab === 'color' && (
                <div className="h-[2.5px] bg-emerald-600 dark:bg-emerald-400 rounded-full w-full mt-1.5 shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
              )}
            </button>

            {/* TAB 4: BRAND & FORMAT */}
            <button
              onClick={() => setActiveTab('more')}
              className={`flex flex-col items-center justify-center py-1 transition-all relative cursor-pointer ${
                activeTab === 'more'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <div className="w-5 h-5 flex items-center justify-center mb-0.5">
                <Settings className={`w-4 h-4 ${activeTab === 'more' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`} />
              </div>
              <span className="text-[9.5px] sm:text-[10.5px] font-bold tracking-wider uppercase">
                Brand
              </span>
              {activeTab === 'more' && (
                <div className="h-[2.5px] bg-emerald-600 dark:bg-emerald-400 rounded-full w-full mt-1.5 shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
              )}
            </button>
          </div>
        }
      >
        {/* Hidden File Input shared across Templates and Backdrop tabs */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,video/*"
          onChange={handleFileUpload}
          className="hidden"
        />

        {/* TAB 0: 1-TAP VIRAL TEMPLATES */}
        {activeTab === 'templates' && (
          <div className="space-y-3 animate-in fade-in duration-150">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-slate-900 dark:text-white block">
                  1-Tap Viral Looks
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Instant backdrop, glass card, calligraphy &amp; karaoke sync
                </span>
              </div>

              <button
                type="button"
                onClick={handleSaveStyle}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  justSaved
                    ? 'bg-emerald-500 text-white border-emerald-500 shadow-sm'
                    : 'bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                }`}
                title="Save current look as your default brand preset"
              >
                {justSaved ? (
                  <>
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>Saved!</span>
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Save Brand</span>
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {VIRAL_STUDIO_TEMPLATES.map((tpl) => {
                const isSelected =
                  !config.customMediaUrl &&
                  config.backgroundPreset === tpl.configUpdates.backgroundPreset &&
                  config.arabicTextColor === tpl.configUpdates.arabicTextColor;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => applyConfig(tpl.configUpdates)}
                    style={{ background: tpl.previewGradient }}
                    className={`relative p-3 rounded-2xl border text-left transition-all overflow-hidden cursor-pointer flex flex-col justify-between h-[82px] ${
                      isSelected
                        ? 'border-2 border-emerald-400 ring-2 ring-emerald-500/30 shadow-lg'
                        : 'border-slate-200/40 dark:border-slate-700/70 hover:scale-[1.01]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-black/40 text-white/90 backdrop-blur-xs">
                        {tpl.tag}
                      </span>
                      {isSelected && (
                        <span className="w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-extrabold text-white drop-shadow truncate">
                        {tpl.name}
                      </span>
                      <span
                        className="font-quran text-sm font-bold drop-shadow"
                        style={{ color: tpl.accentDot }}
                      >
                        آية
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Quick Shortcuts Row: Upload Custom Video/Photo or Change Subtitle Language */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 transition-all cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>{config.customMediaUrl ? 'Change My Media' : 'Upload My Video/Photo'}</span>
              </button>

              {onOpenTranslations ? (
                <button
                  type="button"
                  onClick={onOpenTranslations}
                  className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 transition-all cursor-pointer truncate"
                >
                  <Languages className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="truncate">{selectedTranslationName}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveTab('background')}
                  className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 transition-all cursor-pointer"
                >
                  <ImageIcon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>57+ Backdrops</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* TAB 1: BACKGROUND */}
        {activeTab === 'background' && (
          <div className="space-y-2 animate-in fade-in duration-150">
            {/* Header: Theme Presets label + Media & Save Style buttons */}
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 dark:text-white tracking-wide">
                Theme Presets
              </span>
              <div className="flex items-center gap-1.5">
                {/* Media Button */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                    config.customMediaUrl
                      ? 'bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-400 font-bold'
                      : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                  title="Upload custom background image or video"
                >
                  <Upload className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>{config.customMediaUrl ? 'Media Active' : 'Media'}</span>
                </button>

                {/* Save Style Button */}
                <button
                  type="button"
                  onClick={handleSaveStyle}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                    justSaved
                      ? 'bg-emerald-500 text-white border-emerald-500 shadow-sm'
                      : 'bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                  }`}
                  title="Save current font sizes, colors, and parameters as default for future videos"
                >
                  {justSaved ? (
                    <>
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>Saved!</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>Save Style</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Theme Presets Selector: Simple | Pictures */}
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-[#08101E] border border-slate-200/80 dark:border-slate-800/80">
              <button
                type="button"
                onClick={() => {
                  setThemeCategory('simple');
                  setBackdropMood('all');
                }}
                className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                  themeCategory === 'simple'
                    ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-xs border border-slate-200/70 dark:border-slate-700'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Palette className="w-3.5 h-3.5 shrink-0" />
                <span>Gradients</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setThemeCategory('pictures');
                  setBackdropMood('all');
                }}
                className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                  themeCategory === 'pictures'
                    ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-xs border border-slate-200/70 dark:border-slate-700'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5 shrink-0" />
                <span>Scenic Pictures</span>
              </button>
            </div>

            {/* Quick Backdrop Mood Filter Chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'night', label: '✨ Night & Sky' },
                  { id: 'nature', label: '🌿 Nature & Water' },
                  { id: 'warm', label: '🌅 Warm & Gold' },
                  { id: 'minimal', label: '🕌 Serene' },
                ] as const
              ).map((mood) => (
                <button
                  key={mood.id}
                  type="button"
                  onClick={() => setBackdropMood(mood.id)}
                  className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold whitespace-nowrap border transition-all cursor-pointer ${
                    backdropMood === mood.id
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                      : 'bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700/70 hover:border-emerald-500/40'
                  }`}
                >
                  {mood.label}
                </button>
              ))}
            </div>

            {/* Custom Media active banner -> Replaced with "Your Background" section */}
            {config.customMediaUrl && (
              <div className="mb-4">
                <span className="text-xs font-bold text-slate-900 dark:text-white tracking-wide block mb-2">
                  Your Background
                </span>
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-4 gap-2 sm:gap-2.5">
                  <div
                    onClick={config.customMediaType === 'video' ? handleOpenEditVideoInterval : undefined}
                    className={`relative flex flex-col justify-end p-2.5 rounded-2xl h-[78px] text-left transition-all overflow-hidden border-2 border-emerald-500 dark:border-emerald-400 ring-2 ring-emerald-500/25 dark:ring-emerald-400/25 shadow-[0_0_12px_rgba(16,185,129,0.25)] ${
                      config.customMediaType === 'video' ? 'cursor-pointer' : ''
                    }`}
                  >
                    {/* The Media Preview */}
                    {config.customMediaType === 'video' ? (
                      <video
                        src={config.customMediaUrl}
                        className="absolute inset-0 w-full h-full object-cover"
                        muted
                        playsInline
                        loop
                        autoPlay
                        onLoadedMetadata={(e) => {
                          const start = Math.max(0, config.customVideoStartTime ?? 0);
                          if (start > 0) {
                            try {
                              e.currentTarget.currentTime = start;
                            } catch {}
                          }
                        }}
                        onTimeUpdate={(e) => {
                          const vid = e.currentTarget;
                          const start = Math.max(0, config.customVideoStartTime ?? 0);
                          const end =
                            typeof config.customVideoEndTime === 'number' &&
                            config.customVideoEndTime > start
                              ? config.customVideoEndTime
                              : null;
                          if (end != null && (vid.currentTime >= end || vid.currentTime < start - 0.1)) {
                            vid.currentTime = start;
                          }
                        }}
                      />
                    ) : (
                      <div
                        className="absolute inset-0 w-full h-full bg-cover bg-center"
                        style={{ backgroundImage: `url(${config.customMediaUrl})` }}
                      />
                    )}
                    
                    {/* Dark Overlay so text is readable */}
                    <div className="absolute inset-0 bg-black/35" />

                    {/* Edit Interval Button top left for videos */}
                    {config.customMediaType === 'video' && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenEditVideoInterval();
                        }}
                        className="absolute top-1.5 left-1.5 px-1.5 h-6 rounded-full bg-slate-900/80 hover:bg-emerald-600 text-white flex items-center gap-1 text-[10px] font-bold shadow-md backdrop-blur-sm transition-all active:scale-95 z-10 border border-white/15"
                        title="Change Video Interval"
                      >
                        <Scissors className="w-3 h-3" />
                        <span>Trim</span>
                      </button>
                    )}

                    {/* Delete Button top right */}
                    <button
                      type="button"
                      onClick={async (e) => {
                        e.stopPropagation();
                        onChangeConfig({
                          customMediaUrl: null,
                          customMediaType: null,
                          customVideoStartTime: null,
                          customVideoEndTime: null,
                          backgroundPreset: config.backgroundPreset || 'midnight',
                        });
                        try {
                          await clearCustomMedia();
                        } catch {}
                      }}
                      className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-rose-500/90 text-white flex items-center justify-center hover:bg-rose-600 shadow-md backdrop-blur-sm transition-transform active:scale-95 z-10"
                      title="Delete Background"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>

                    {/* Title & Selected Interval Bottom Left */}
                    <div className="relative z-10 flex flex-col min-w-0">
                      <span className="text-[11px] font-bold text-white drop-shadow-md truncate">
                        Uploaded {config.customMediaType === 'video' ? 'Video' : 'Image'}
                      </span>
                      {config.customMediaType === 'video' &&
                        typeof config.customVideoStartTime === 'number' &&
                        typeof config.customVideoEndTime === 'number' && (
                          <span className="text-[9.5px] font-mono font-semibold text-emerald-300 drop-shadow truncate">
                            {formatIntervalTime(config.customVideoStartTime)}–{formatIntervalTime(config.customVideoEndTime)}
                          </span>
                        )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Smoothly Scrollable Theme Grid for Active Part (Simple / Pictures) */}
            <div className="max-h-[164px] sm:max-h-[220px] overflow-y-auto scroll-smooth pr-0.5 custom-scrollbar">
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-4 gap-2 sm:gap-2.5">
                {filteredThemes.map((th, index) => {
                  const isSelected = !config.customMediaUrl && config.backgroundPreset === th.id;
                  return (
                    <button
                      key={`${th.id}-${index}`}
                      onClick={() =>
                        applyConfig({
                          backgroundPreset: th.id,
                          particleType: th.particleType,
                          enableParticles: true,
                          overlayOpacity: 0.48, // Reset vignette
                        })
                      }
                      title={`${th.title} (${th.subtitle})`}
                      className={`relative flex flex-col justify-end p-2.5 rounded-2xl h-[78px] text-left transition-all overflow-hidden border cursor-pointer ${
                        isSelected
                          ? 'border-2 border-emerald-500 dark:border-emerald-400 ring-2 ring-emerald-500/25 dark:ring-emerald-400/25 shadow-[0_0_12px_rgba(16,185,129,0.25)]'
                          : 'border-slate-200 dark:border-slate-800/80 shadow-xs hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                      style={th.cardStyle}
                    >
                      {/* Decorative star specks for Midnight / Galaxy */}
                      {th.hasWhiteDots && (
                        <div className="absolute inset-0 pointer-events-none">
                          <span className="absolute top-3 left-4 w-1 h-1 rounded-full bg-white/70" />
                          <span className="absolute top-2.5 right-6 w-0.5 h-0.5 rounded-full bg-white/60" />
                          <span className="absolute bottom-5 right-3 w-0.5 h-0.5 rounded-full bg-white/50" />
                        </div>
                      )}

                      {/* Decorative gold specks for Golden */}
                      {th.hasGoldDots && (
                        <div className="absolute inset-0 pointer-events-none">
                          <span className="absolute top-4 left-5 w-1 h-1 rounded-full bg-amber-400/80" />
                          <span className="absolute top-3 right-4 w-0.5 h-0.5 rounded-full bg-amber-300/60" />
                        </div>
                      )}

                      {/* Selected green circle with checkmark badge on top right */}
                      {isSelected && (
                        <div className="absolute top-2 right-2 w-4 h-4 rounded-full bg-emerald-500 dark:bg-emerald-400 text-white dark:text-slate-950 flex items-center justify-center font-bold shadow-sm z-10">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </div>
                      )}

                      {/* Labels with drop shadow for guaranteed readability */}
                      <span className="text-xs font-bold text-white leading-tight z-10 truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
                        {th.title}
                      </span>
                      <span className="text-[10px] text-slate-200 dark:text-slate-300 z-10 leading-tight truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
                        {th.subtitle}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Atmosphere & Particles Sub-Card */}
            <div className="rounded-2xl bg-slate-50 dark:bg-[#08101E] border border-slate-200/90 dark:border-slate-800/80 p-2.5 space-y-2 transition-colors">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Atmosphere &amp; Particles
                  </span>
                </div>
                {/* Interactive ON / OFF Toggle Button */}
                <button
                  type="button"
                  onClick={() => {
                    const isCurrentlyActive =
                      config.enableParticles !== false && config.particleType !== 'none';
                    if (isCurrentlyActive) {
                      onChangeConfig({ enableParticles: false, particleType: 'none' });
                    } else {
                      onChangeConfig({ enableParticles: true, particleType: 'stars' });
                    }
                  }}
                  className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                    config.enableParticles !== false && config.particleType !== 'none'
                      ? 'bg-emerald-500/15 border-emerald-500 dark:border-emerald-400 text-emerald-700 dark:text-emerald-400 shadow-2xs'
                      : 'bg-slate-200 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                  }`}
                  title={
                    config.enableParticles !== false && config.particleType !== 'none'
                      ? 'Click to turn off particles'
                      : 'Click to turn on particles'
                  }
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      config.enableParticles !== false && config.particleType !== 'none'
                        ? 'bg-emerald-500 animate-pulse'
                        : 'bg-slate-400'
                    }`}
                  />
                  <span>
                    {config.enableParticles !== false && config.particleType !== 'none'
                      ? 'Active'
                      : 'Off'}
                  </span>
                </button>
              </div>

              {/* Pills row with hidden scrollbar and wheel support */}
              <div
                className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
                onWheel={(e) => {
                  if (e.deltaY !== 0) {
                    e.currentTarget.scrollLeft += e.deltaY;
                  }
                }}
              >
                {(['none', 'stars', 'geometric', 'dust', 'rain', 'glow', 'minimal'] as const).map(
                  (pType) => {
                    const isParticlesOff =
                      config.enableParticles === false || config.particleType === 'none';
                    const activeType = isParticlesOff ? 'none' : config.particleType || 'stars';
                    const isSelected = activeType === pType;
                    return (
                      <button
                        key={pType}
                        onClick={() => {
                          if (pType === 'none') {
                            onChangeConfig({ enableParticles: false, particleType: 'none' });
                          } else {
                            onChangeConfig({ enableParticles: true, particleType: pType });
                          }
                        }}
                        className={`px-3 py-1 rounded-full text-[11px] font-medium transition-all shrink-0 capitalize border cursor-pointer ${
                          isSelected
                            ? 'border-emerald-500 dark:border-emerald-400 text-emerald-700 dark:text-emerald-400 bg-emerald-500/15 font-semibold'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white shadow-2xs'
                        }`}
                      >
                        {pType === 'none' ? '🚫 Off' : pType}
                      </button>
                    );
                  }
                )}
              </div>
            </div>
            {/* Background Contrast / Vignette Dim Slider */}
            <div className="rounded-2xl bg-slate-50 dark:bg-[#08101E] border border-slate-200/90 dark:border-slate-800/80 p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                <span>Backdrop Dimming (Text Contrast)</span>
                <span className="font-mono text-emerald-600 dark:text-emerald-400 text-[11px]">
                  {Math.round((config.overlayOpacity ?? 0.48) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={85}
                value={Math.round((config.overlayOpacity ?? 0.48) * 100)}
                onChange={(e) =>
                  onChangeConfig({ overlayOpacity: Number(e.target.value) / 100 })
                }
                className="w-full accent-emerald-500 dark:accent-emerald-400 bg-slate-200 dark:bg-slate-800 h-1 rounded-lg cursor-pointer"
              />
            </div>
          </div>
        )}

        {/* TAB 2: TYPOGRAPHY */}
        {activeTab === 'typography' && (
          <div className="space-y-2.5 animate-in fade-in duration-150">
            {/* Translation & Subtitles with Dynamic Language Picker, 1st/2nd Order and Cadre Selection */}
            <div className="space-y-2 rounded-2xl bg-slate-50 dark:bg-[#08101E] border border-slate-200/90 dark:border-slate-800/80 p-2.5 transition-colors">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-white tracking-wide">
                  Translation &amp; Subtitles
                </span>
                <div className="flex items-center gap-1.5">
                  {onOpenTranslations && (
                    <button
                      type="button"
                      onClick={onOpenTranslations}
                      className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-emerald-700 dark:text-emerald-400 hover:border-emerald-500 transition-colors cursor-pointer"
                      title="Choose primary translation language (50+ languages)"
                    >
                      <Languages className="w-3 h-3" />
                      <span>Change Language</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const nextShow = !config.showTranslation && !config.showPersianTafsir;
                      onChangeConfig({
                        showTranslation: nextShow,
                        showPersianTafsir: nextShow ? config.showPersianTafsir : false,
                      });
                    }}
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                      config.showTranslation || config.showPersianTafsir
                        ? 'bg-emerald-500/15 border-emerald-500 dark:border-emerald-400 text-emerald-700 dark:text-emerald-400'
                        : 'bg-slate-200 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-500'
                    }`}
                  >
                    {config.showTranslation || config.showPersianTafsir ? 'Active' : 'Off'}
                  </button>
                </div>
              </div>

              {/* Main Translation Toggle + Language Row */}
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white dark:bg-[#0B1325] border border-slate-200 dark:border-slate-700/80">
                <div className="min-w-0">
                  <span className="text-xs font-bold text-slate-900 dark:text-white block truncate">
                    {selectedTranslationName}
                  </span>
                  <span className="text-[10.5px] text-slate-500 dark:text-slate-400 block">
                    Primary subtitle under Arabic verse
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => applyConfig({ showTranslation: !config.showTranslation })}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer shrink-0 ${
                    config.showTranslation
                      ? 'bg-emerald-500/15 border-emerald-500 dark:border-emerald-400 text-emerald-700 dark:text-emerald-300'
                      : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500'
                  }`}
                >
                  {config.showTranslation ? 'Shown' : 'Hidden'}
                </button>
              </div>

              {/* Progressive Disclosure: Optional 2nd Subtitle (Persian Tafsir) */}
              <div className="rounded-xl bg-white/80 dark:bg-[#0B1325]/80 border border-slate-200/80 dark:border-slate-700/60 p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 block">
                      Optional 2nd Subtitle (Persian Tafsir)
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
                      Add bilingual Tafsir beneath or above translation
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => applyConfig({ showPersianTafsir: !config.showPersianTafsir })}
                    className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold border transition-all cursor-pointer shrink-0 ${
                      config.showPersianTafsir
                        ? 'bg-amber-500/15 border-amber-500 text-amber-700 dark:text-amber-300'
                        : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500'
                    }`}
                  >
                    {config.showPersianTafsir ? 'On' : 'Off'}
                  </button>
                </div>

                {config.showPersianTafsir && (
                  <div className="grid grid-cols-2 gap-2 pt-1 animate-in fade-in duration-150">
                    <select
                      value={config.persianTafsirEdition}
                      onChange={(e) =>
                        applyConfig({
                          persianTafsirEdition: e.target.value as VideoConfig['persianTafsirEdition'],
                        })
                      }
                      className="w-full text-[11px] font-semibold rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
                    >
                      <option value="persian-mokhtasar">Tafsir-e-Mokhtasar</option>
                      <option value="fr-tafsir-as-saadi">Tafsir As-Sa&apos;di</option>
                    </select>
                    <select
                      value={config.persianTafsirPosition}
                      onChange={(e) =>
                        applyConfig({
                          persianTafsirPosition: e.target.value as VideoConfig['persianTafsirPosition'],
                        })
                      }
                      className="w-full text-[11px] font-semibold rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
                    >
                      <option value="under">Below Translation</option>
                      <option value="above">Above Translation</option>
                    </select>
                  </div>
                )}
              </div>

              {/* 1-Tap Text Card Style Chips */}
              <div className="space-y-1.5 pt-1">
                <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 block">
                  Verse Card Frame
                </span>
                <div className="flex flex-wrap items-center gap-1.5 pb-0.5">
                  {[
                    { id: 'none', label: 'Transparent' },
                    { id: 'light-glass', label: 'Light Glass' },
                    { id: 'glass', label: 'Glass' },
                    { id: 'heavy-glass', label: 'Heavy Frost' },
                    { id: 'solid', label: 'Dark Card' },
                    { id: 'pitch-black', label: 'Pitch Black' },
                  ].map((cardOpt) => {
                    const isActive = (config.cardBackgroundPreset || 'glass') === cardOpt.id;
                    return (
                      <button
                        key={cardOpt.id}
                        type="button"
                        onClick={() =>
                          applyConfig({
                            cardBackgroundPreset: cardOpt.id,
                            overlayOpacity: 0.48,
                          })
                        }
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap border transition-all cursor-pointer ${
                          isActive
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                            : 'bg-white dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-500/40'
                        }`}
                      >
                        {cardOpt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 1-Tap Visual Mood Filter Pills */}
              <div className="space-y-1.5 pt-1">
                <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 block">
                  Color Grading Filter
                </span>
                <div className="flex flex-wrap items-center gap-1.5 pb-0.5">
                  {[
                    { val: 'none', label: 'Original' },
                    { val: 'contrast(120%) saturate(110%) brightness(90%)', label: 'Cinematic' },
                    { val: 'sepia(30%) saturate(140%) hue-rotate(-10deg)', label: 'Warm' },
                    { val: 'brightness(80%) sepia(30%) hue-rotate(180deg) saturate(200%)', label: 'Twilight' },
                    { val: 'sepia(80%)', label: 'Vintage' },
                    { val: 'grayscale(100%)', label: 'B&W' },
                  ].map((flt) => {
                    const isActive = (config.videoFilter || 'none') === flt.val;
                    return (
                      <button
                        key={flt.label}
                        type="button"
                        onClick={() => applyConfig({ videoFilter: flt.val })}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap border transition-all cursor-pointer ${
                          isActive
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                            : 'bg-white dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-500/40'
                        }`}
                      >
                        {flt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Arabic Script & Font Family Selectors */}
            <div className="grid grid-cols-2 gap-2 mt-2">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                  Quran Script
                </label>
                <select
                  value={config.arabicScriptType || 'text_uthmani'}
                  onChange={(e) => onChangeConfig({ arabicScriptType: e.target.value as any })}
                  className="w-full text-[11px] font-semibold rounded-xl bg-white dark:bg-[#0B1325] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer shadow-2xs"
                >
                  <option value="text_uthmani">Uthmani (Fahd)</option>
                  <option value="text_uthmani_simple">Uthmani Simple</option>
                  <option value="text_uthmani_tajweed">Uthmani Tajweed (No Colors)</option>
                  <option value="text_indopak">IndoPak</option>
                  <option value="text_imlaei">Imlaei (Standard)</option>
                  <option value="text_imlaei_simple">Imlaei Simple</option>
                </select>
                {config.arabicScriptType === 'text_uthmani_tajweed' && (
                  <p className="text-[9px] text-amber-600 dark:text-amber-400 mt-1 leading-tight">
                    *Tajweed colors require HTML/CSS which isn&apos;t supported by the canvas video exporter. Text will render in plain color.
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                  Text Font
                </label>
                <select
                  value={config.arabicFontFamily || 'Amiri'}
                  onChange={(e) => onChangeConfig({ arabicFontFamily: e.target.value as any })}
                  className="w-full text-[11px] font-semibold rounded-xl bg-white dark:bg-[#0B1325] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer shadow-2xs"
                >
                  <option value="Amiri">Amiri (Classic)</option>
                  <option value="Amiri Quran">Amiri Quran</option>
                  <option value="Scheherazade New">Scheherazade</option>
                  <option value="Lateef">Lateef</option>
                  <option value="Harmattan">Harmattan</option>
                  <option value="Aref Ruqaa">Aref Ruqaa</option>
                </select>
              </div>
            </div>

            {/* Arabic Font Size Slider */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                <span>Arabic Calligraphy Size</span>
                <span className="font-mono text-emerald-600 dark:text-emerald-400 text-[11px]">{config.arabicFontSize}px</span>
              </div>
              <input
                type="range"
                min={22}
                max={100}
                value={config.arabicFontSize}
                onChange={(e) => onChangeConfig({ arabicFontSize: Number(e.target.value) })}
                className="w-full accent-emerald-500 dark:accent-emerald-400 bg-slate-200 dark:bg-slate-800 h-1 rounded-lg cursor-pointer"
              />
            </div>

            {/* Translation Size Slider (Controls Both Translation Languages) */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                <span>Translation Subtitle Size</span>
                <span className="font-mono text-emerald-600 dark:text-emerald-400 text-[11px]">{config.translationFontSize}px</span>
              </div>
              <input
                type="range"
                min={12}
                max={34}
                value={config.translationFontSize}
                onChange={(e) => {
                  const size = Number(e.target.value);
                  onChangeConfig({
                    translationFontSize: size,
                    persianFontSize: size,
                  });
                }}
                className="w-full accent-emerald-500 dark:accent-emerald-400 bg-slate-200 dark:bg-slate-800 h-1 rounded-lg cursor-pointer"
              />
            </div>

            {/* Ayah End Marker Toggle */}
            <div className="flex items-center justify-between pt-1 text-xs text-slate-700 dark:text-slate-300">
              <span>Ayah Marker Symbol (۝)</span>
              <button
                onClick={() => onChangeConfig({ showAyahNumber: !config.showAyahNumber })}
                className={`px-3 py-1 rounded-lg text-xs font-bold border transition-all ${
                  config.showAyahNumber !== false
                    ? 'bg-emerald-500/15 border-emerald-500 dark:border-emerald-400 text-emerald-700 dark:text-emerald-300'
                    : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
              >
                {config.showAyahNumber !== false ? 'Shown (۝)' : 'Hidden'}
              </button>
            </div>

            {/* Text Glow Effect Toggle */}
            <div className="flex items-center justify-between pt-1 text-xs text-slate-700 dark:text-slate-300">
              <span>Text Glow (Shiny Effect)</span>
              <button
                onClick={() => onChangeConfig({ glowEffect: !config.glowEffect })}
                className={`px-3 py-1 rounded-lg text-xs font-bold border transition-all ${
                  config.glowEffect
                    ? 'bg-emerald-500/15 border-emerald-500 dark:border-emerald-400 text-emerald-700 dark:text-emerald-300'
                    : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
              >
                {config.glowEffect ? 'Active ✨' : 'Off'}
              </button>
            </div>

            {/* Live Word Karaoke Highlight Toggle */}
            <div className="flex items-center justify-between pt-1 text-xs text-slate-700 dark:text-slate-300">
              <span>Live Word Karaoke Highlight</span>
              <button
                onClick={() => onChangeConfig({ wordHighlight: !config.wordHighlight })}
                className={`px-3 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                  config.wordHighlight
                    ? 'bg-emerald-500/15 border-emerald-500 dark:border-emerald-400 text-emerald-700 dark:text-emerald-300'
                    : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
              >
                {config.wordHighlight ? 'Active 🎙️' : 'Off'}
              </button>
            </div>

            {/* Text Motion (Floating) Toggle */}
            <div className="flex items-center justify-between pt-1 text-xs text-slate-700 dark:text-slate-300">
              <span>Text Motion (Floating)</span>
              <button
                onClick={() => onChangeConfig({ textMotion: !config.textMotion })}
                className={`px-3 py-1 rounded-lg text-xs font-bold border transition-all ${
                  config.textMotion
                    ? 'bg-emerald-500/15 border-emerald-500 dark:border-emerald-400 text-emerald-700 dark:text-emerald-300'
                    : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
              >
                {config.textMotion ? 'Active 🌊' : 'Off'}
              </button>
            </div>
          </div>
        )}

        {/* TAB 3: COLOR */}
        {activeTab === 'color' && (
          <div className="space-y-2.5 animate-in fade-in duration-150">
            {/* Target selector */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setColorTarget('arabic')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-all ${
                  colorTarget === 'arabic'
                    ? 'bg-emerald-500/20 border-emerald-500 dark:border-emerald-400 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Arabic Text
              </button>
              <button
                onClick={() => setColorTarget('translation')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-all ${
                  colorTarget === 'translation'
                    ? 'bg-emerald-500/20 border-emerald-500 dark:border-emerald-400 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Translation
              </button>
              <button
                onClick={() => setColorTarget('accent')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-all ${
                  colorTarget === 'accent'
                    ? 'bg-emerald-500/20 border-emerald-500 dark:border-emerald-400 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Accents
              </button>
            </div>

            {/* Swatches Row */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
              {PRESET_COLORS.map((c) => {
                const currentVal =
                  colorTarget === 'arabic'
                    ? config.arabicTextColor
                    : colorTarget === 'translation'
                    ? config.translationTextColor
                    : config.badgeTextColor;
                const isSelected = currentVal?.toLowerCase() === c.value.toLowerCase();

                return (
                  <button
                    key={c.value}
                    onClick={() => {
                      if (colorTarget === 'arabic') applyConfig({ arabicTextColor: c.value });
                      else if (colorTarget === 'translation') applyConfig({ translationTextColor: c.value });
                      else applyConfig({ badgeTextColor: c.value, surahTitleColor: c.value, progressBarColor: c.value });
                    }}
                    className={`flex flex-col items-center p-1.5 rounded-xl border min-w-[50px] text-center transition-all shrink-0 ${
                      isSelected
                        ? 'border-emerald-500 dark:border-emerald-400 bg-emerald-50 dark:bg-emerald-400/10 ring-1 ring-emerald-500/50'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div
                      className="w-6 h-6 rounded-lg mb-1 border border-slate-300 dark:border-white/20 shadow-2xs flex items-center justify-center"
                      style={{ backgroundColor: c.value }}
                    >
                      {isSelected && (
                        <Check
                          className={`w-3 h-3 stroke-[3] ${
                            c.value === '#FFFFFF' || c.value === '#FEF08A' || c.value === '#FCD34D'
                              ? 'text-slate-900'
                              : 'text-white'
                          }`}
                        />
                      )}
                    </div>
                    <span className="text-[9px] text-slate-600 dark:text-slate-300 truncate max-w-[45px]">{c.name.split(' ')[0]}</span>
                  </button>
                );
              })}

              {/* Native color picker */}
              <label className="relative flex flex-col items-center p-1.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer min-w-[50px] shrink-0">
                <div className="w-6 h-6 rounded-lg mb-1 border border-slate-300 dark:border-white/20 flex items-center justify-center text-slate-500 dark:text-slate-400">
                  <Palette className="w-3 h-3" />
                </div>
                <span className="text-[9px] text-slate-600 dark:text-slate-300">Custom</span>
                <input
                  type="color"
                  value={
                    colorTarget === 'arabic'
                      ? config.arabicTextColor
                      : colorTarget === 'translation'
                      ? config.translationTextColor
                      : config.badgeTextColor
                  }
                  onChange={(e) => {
                    const v = e.target.value;
                    if (colorTarget === 'arabic') onChangeConfig({ arabicTextColor: v });
                    else if (colorTarget === 'translation') onChangeConfig({ translationTextColor: v });
                    else onChangeConfig({ badgeTextColor: v, surahTitleColor: v, progressBarColor: v });
                  }}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                />
              </label>
            </div>
          </div>
        )}

        {/* TAB 4: MORE */}
        {activeTab === 'more' && (
          <div className="space-y-2.5 animate-in fade-in duration-150">
            {/* Reciter quick info */}
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-700 dark:text-slate-300 font-semibold">Voice Reciter:</span>
              <button
                onClick={() => setIsReciterModalOpen(true)}
                className="text-emerald-600 dark:text-emerald-400 hover:underline font-bold"
              >
                Change Reciter →
              </button>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Mic2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <span className="text-xs font-bold text-slate-900 dark:text-white block">{currentReciter.name}</span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 block">{currentReciter.style || 'Murattal'}</span>
                </div>
              </div>
              <button
                onClick={handlePreDownloadAudio}
                disabled={isDownloadingAudio || isAudioCached}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all ${
                  isAudioCached
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400 cursor-default'
                    : isDownloadingAudio
                    ? 'bg-amber-500/15 border-amber-500/30 text-amber-700 dark:text-amber-400 animate-pulse'
                    : 'bg-white dark:bg-slate-700 hover:bg-emerald-50 dark:hover:bg-slate-600 border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-200'
                }`}
                title={
                  isAudioCached
                    ? 'Recitation audio is cached for offline playback'
                    : 'Pre-download recitation audio for offline playback'
                }
              >
                {isDownloadingAudio ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : isAudioCached ? (
                  <>
                    <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                    <span>Voice Ready</span>
                  </>
                ) : (
                  <>
                    <Download className="w-3 h-3" />
                    <span>Cache Voice</span>
                  </>
                )}
              </button>
            </div>

            {/* Aspect Ratio Framing */}
            <div className="space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">Aspect Ratio:</span>
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => onChangeConfig({ aspectRatio: '9:16' })}
                  className={`p-2 rounded-xl border text-center transition-all ${
                    config.aspectRatio === '9:16'
                      ? 'border-emerald-500 dark:border-emerald-400 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Smartphone className="w-4 h-4 mx-auto mb-0.5" />
                  <span className="text-[10px] font-bold block">9:16 Reel</span>
                </button>
                <button
                  onClick={() => onChangeConfig({ aspectRatio: '1:1' })}
                  className={`p-2 rounded-xl border text-center transition-all ${
                    config.aspectRatio === '1:1'
                      ? 'border-emerald-500 dark:border-emerald-400 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Square className="w-4 h-4 mx-auto mb-0.5" />
                  <span className="text-[10px] font-bold block">1:1 Square</span>
                </button>
                <button
                  onClick={() => onChangeConfig({ aspectRatio: '16:9' })}
                  className={`p-2 rounded-xl border text-center transition-all ${
                    config.aspectRatio === '16:9'
                      ? 'border-emerald-500 dark:border-emerald-400 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Monitor className="w-4 h-4 mx-auto mb-0.5" />
                  <span className="text-[10px] font-bold block">16:9 Wide</span>
                </button>
              </div>
            </div>

            {/* Creator Channel Watermark & Branding */}
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Channel Watermark / Handle
                </span>
                <button
                  type="button"
                  onClick={() => onChangeConfig({ showWatermark: !config.showWatermark })}
                  className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold border transition-all cursor-pointer ${
                    config.showWatermark !== false
                      ? 'bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-300'
                      : 'bg-slate-200 dark:bg-slate-700 border-slate-300 dark:border-slate-600 text-slate-500'
                  }`}
                >
                  {config.showWatermark !== false ? 'Visible' : 'Hidden'}
                </button>
              </div>
              {config.showWatermark !== false && (
                <input
                  type="text"
                  maxLength={42}
                  value={config.watermarkText ?? ''}
                  onChange={(e) => onChangeConfig({ watermarkText: e.target.value })}
                  placeholder="@YourChannel • Quran Video Studio"
                  className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
                />
              )}
            </div>

            {/* Video & Voice Speed Selector in a Single Row */}
            <div className="flex items-center justify-between gap-1.5 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 shrink-0">
                <span className="hidden sm:inline">Video &amp; Voice </span>Speed:
              </span>
              <div className="flex items-center gap-1 shrink-0">
                {[0.75, 1.0, 1.25, 1.5, 2.0].map((s) => {
                  const isSelected = (config.playbackSpeed || 1.0) === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => onChangeConfig({ playbackSpeed: s })}
                      className={`py-1 px-2 rounded-lg text-center transition-all text-xs font-semibold border ${
                        isSelected
                          ? 'border-emerald-500 dark:border-emerald-400 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shadow-2xs font-bold'
                          : 'border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-700/60 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {s}x
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Projects & Reset Defaults */}
            <div className="flex items-center justify-between gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => setIsProjectsModalOpen(true)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs text-slate-700 dark:text-slate-300 font-semibold border border-slate-200 dark:border-slate-700 transition-colors"
                title="Projects & Drafts"
              >
                <FolderKanban className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Projects</span>
              </button>

              <button
                type="button"
                onClick={handleResetDefaults}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-semibold border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                title="Reset all parameters to default"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Defaults</span>
              </button>
            </div>
          </div>
        )}
      </VideoPreviewCanvas>

      {/* Video Export Modal */}
      <VideoExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        verses={verses}
        allChapterVerses={allChapterVerses}
        audioUrls={audioUrls}
        chapterAudioMap={chapterAudioMap}
        chapter={chapter}
        config={config}
        onChangeConfig={applyConfig}
        reciter={currentReciter}
        selectedTranslationId={selectedTranslationId}
        onViewInCreations={onViewInCreations}
        onExportComplete={onExportComplete}
      />

      {/* Reciter Modal */}
      <ReciterModal
        isOpen={isReciterModalOpen}
        onClose={() => setIsReciterModalOpen(false)}
        selectedReciterId={currentReciter.id}
        onSelectReciter={onSelectReciter}
        currentChapter={chapter}
      />

      {/* Video Interval Picker Modal */}
      {pendingVideoInterval && (
        <VideoIntervalModal
          key={pendingVideoInterval.objectUrl}
          isOpen={true}
          videoUrl={pendingVideoInterval.objectUrl}
          fileName={pendingVideoInterval.fileName}
          initialStartTime={pendingVideoInterval.initialStartTime}
          initialEndTime={pendingVideoInterval.initialEndTime}
          onConfirm={handleConfirmVideoInterval}
          onCancel={handleCancelVideoInterval}
        />
      )}

      {/* Projects & Drafts Modal */}
      {onLoadProject && onResetNewProject && (
        <ProjectsModal
          isOpen={isProjectsModalOpen}
          onClose={() => setIsProjectsModalOpen(false)}
          chapter={chapter}
          selectedVerseKeys={Array.from(selectedVerseKeys)}
          currentReciter={currentReciter}
          selectedTranslationId={selectedTranslationId}
          videoConfig={config}
          onLoadProject={onLoadProject}
          onResetNewProject={onResetNewProject}
        />
      )}
    </div>
  );
};
