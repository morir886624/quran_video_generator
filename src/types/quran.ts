export interface Chapter {
  id: number;
  revelation_place: string;
  revelation_order: number;
  bismillah_pre: boolean;
  name_simple: string;
  name_complex: string;
  name_arabic: string;
  verses_count: number;
  pages: number[];
  translated_name: {
    language_name: string;
    name: string;
  };
}

export interface Word {
  id: number;
  position: number;
  audio_url: string | null;
  char_type_name: string;
  text: string;
  text_uthmani?: string;
  text_uthmani_simple?: string;
  text_indopak?: string;
  text_imlaei?: string;
  text_imlaei_simple?: string;
  text_uthmani_tajweed?: string;
  translation: {
    text: string;
    language_name: string;
  };
  transliteration: {
    text: string | null;
    language_name: string;
  };
}

export interface VerseTranslation {
  id: number;
  resource_id: number;
  text: string;
}

export type ArabicScriptType = 
  | 'text_uthmani' 
  | 'text_uthmani_simple' 
  | 'text_indopak' 
  | 'text_imlaei' 
  | 'text_imlaei_simple' 
  | 'text_uthmani_tajweed';

export interface Verse {
  id: number;
  verse_number: number;
  verse_key: string;
  text_uthmani: string;
  text_uthmani_simple?: string;
  text_indopak?: string;
  text_imlaei?: string;
  text_imlaei_simple?: string;
  text_uthmani_tajweed?: string;
  image_url?: string;
  words?: Word[];
  translations?: VerseTranslation[];
  persianTafsir?: string;
}

export interface Reciter {
  id: number;
  name: string;
  style?: string | null;
  description?: string;
  audioSubfolder?: string;
}

export interface AyahAudioFile {
  verse_key: string;
  url: string;
}

export type AspectRatio = '9:16' | '1:1' | '16:9';

export type BackgroundPresetCategory = 'simple' | 'pictures';

export type BackgroundPresetId =
  | 'parchment'
  | 'dark-paper'
  | 'terracotta'
  | 'canyon'
  | 'city-gate'
  | 'arch-garden'
  | 'mountain-sunrise'
  | 'village'
  | 'olive-valley'
  | 'oasis'
  | 'persian-valley'
  | 'calm-sea'
  | 'sea-frameless'
  | 'dawn-awakening'
  | 'celestial-aurora'
  | 'desert-miracle'
  | 'moonlit-ocean'
  | 'luminous-woods'
  | 'eclipse-crown'
  | 'sakura-breeze'
  | 'cascading-waterfall'
  | 'starry-oasis'
  | 'crystal-cavern'
  | 'autumn-stream'
  | 'alpine-alpenglow'
  | 'ocean-cathedral'
  | 'moonlit-lotus'
  | 'sacred-gorge'
  | 'primordial-earth'
  | 'nordic-fjord'
  | 'rain-garden'
  | 'cosmic-pillars'
  | 'emerald-bamboo'
  | 'aurora'
  | 'dusk'
  | 'dawn'
  | 'nebula'
  | 'abyss'
  | 'twilight'
  | 'crimson-sky'
  | 'sandstorm'
  | 'ocean-deep'
  | 'forest-mist'
  | 'golden-hour'
  | 'moonlight'
  | 'starlight'
  | 'midnight'
  | 'emerald'
  | 'gold'
  | 'rain'
  | 'oled'
  | 'desert'
  | 'sapphire'
  | 'ruby'
  | 'amethyst'
  | 'forest'
  | 'api-image';

export interface BackgroundPreset {
  id: BackgroundPresetId;
  name: string;
  subtitle?: string;
  description: string;
  category: BackgroundPresetCategory;
  gradientColors: [string, string, string];
  accentColor: string;
  particleType: 'stars' | 'geometric' | 'dust' | 'rain' | 'minimal' | 'glow';
  imageUrl?: string;
}

export type PersianTafsirPosition = 'under' | 'above';
export type PersianTafsirEdition = 'persian-mokhtasar' | 'fr-tafsir-as-saadi';

export type TafsirEditionId =
  | 'persian-mokhtasar'
  | 'fr-tafsir-as-saadi'
  | 'ibn-kathir'
  | 'muyassar'
  | 'jalalayn';

export interface TafsirOption {
  id: TafsirEditionId;
  name: string;
  language: string;
  direction: 'rtl' | 'ltr';
  description: string;
}

export interface VideoConfig {
  aspectRatio: AspectRatio;
  backgroundPreset: BackgroundPresetId;
  customMediaUrl: string | null;
  customMediaType: 'video' | 'image' | null;
  customVideoStartTime?: number | null;
  customVideoEndTime?: number | null;
  videoFilter?: string;
  cardBackgroundPreset?: string;

  // Text Sizing
  arabicFontSize: number;
  translationFontSize: number;
  surahTitleFontSize: number;
  badgeFontSize: number;
  watermarkFontSize: number;

  // Text & UI Colors
  arabicTextColor: string;
  translationTextColor: string;
  surahTitleColor: string;
  badgeTextColor: string;
  watermarkColor: string;
  watermarkText?: string;
  progressBarColor: string;

  // Typography & Toggles
  arabicScriptType?: ArabicScriptType;
  arabicFontFamily: 'Amiri' | 'Amiri Quran' | 'Scheherazade New' | 'Lateef' | 'Harmattan' | 'Aref Ruqaa';
  showTranslation: boolean;
  showSurahBadge: boolean;
  showAyahNumber: boolean;
  showProgressBar: boolean;
  progressBarScope: 'overall' | 'verse';
  showWatermark: boolean;

  // Persian Tafsir Options
  showPersianTafsir: boolean;
  persianTafsirPosition: PersianTafsirPosition;
  persianTafsirEdition: PersianTafsirEdition;
  persianFontSize: number;
  persianTextColor: string;

  overlayOpacity: number;
  glowEffect: boolean;
  textMotion?: boolean;
  fps: 30 | 60;
  playbackSpeed?: number;

  // Atmosphere & Particles
  enableParticles?: boolean;
  particleType?: 'none' | 'stars' | 'geometric' | 'dust' | 'rain' | 'glow' | 'minimal';

  // Studio UX & Sync Enhancements
  wordHighlight?: boolean;
  showSafeZones?: boolean;
}

export interface Tafsir {
  id: number;
  resource_id: number;
  text: string;
  verse_key: string;
}

export interface ChapterInfo {
  id: number;
  chapter_id: number;
  language_name: string;
  short_text: string;
  text: string;
  source: string;
}

export interface TranslationResource {
  id: number;
  name: string;
  author_name: string;
  slug: string;
  language_name: string;
  translated_name: {
    name: string;
    language_name: string;
  };
}
