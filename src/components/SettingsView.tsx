'use client';

import React, { useState, useEffect } from 'react';
import { useToast } from '@/components/ToastProvider';
import {
  Star,
  HelpCircle,
  Shield,
  FileText,
  Mail,
  ChevronRight,
  Sun,
  Moon,
  Mic2,
  Languages,
  Sparkles,
  HardDrive,
  Trash2,
  ExternalLink,
  Check,
  CheckCircle2,
  AlertTriangle,
  X,
  BookOpen,
  Info,
  Heart,
  Loader2,
  Flame,
  Share2,
  Type,
  Layers,
  Bookmark,
  Target,
  Scroll,
  Download,
} from 'lucide-react';
import {
  getStorageUsageSummary,
  clearAllExportedVideos,
  formatBytes,
} from '@/lib/storage-db';
import { getAudioCacheStats, clearEntireAudioCache } from '@/lib/audio-cache';
import { UserPreferences, FONT_SIZE_PRESETS } from '@/lib/preferences';
import { Reciter, ArabicScriptType } from '@/types/quran';
import {
  DailyGoalId,
  UserEngagementStats,
  loadAndTouchDailyStreak,
  updateDailyGoal,
  getLastSevenDaysActivity,
  getDailyGoalProgress,
  getCanonicalAppOrigin,
} from '@/lib/user-engagement';
import { useBackButton } from '@/lib/back-button';

interface SettingsViewProps {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onGoToStudio?: () => void;
  preferences: UserPreferences;
  onUpdatePreferences: (updates: Partial<UserPreferences>) => void;
  onResetPreferences: () => void;
  currentReciter: Reciter;
  onSelectReciter: (reciter: Reciter) => void;
  selectedTranslationId: number;
  selectedTranslationName: string;
  onSelectTranslation: (id: number, name: string) => void;
  onOpenRecitersModal: () => void;
  onOpenTranslationModal: () => void;
  onReplayOnboarding?: () => void;
  engagementStats?: UserEngagementStats;
  bookmarksCount?: number;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  theme,
  onToggleTheme,
  preferences,
  onUpdatePreferences,
  onResetPreferences,
  currentReciter,
  selectedTranslationName,
  onOpenRecitersModal,
  onOpenTranslationModal,
  onReplayOnboarding,
  engagementStats,
  bookmarksCount = 0,
}) => {
  const [localStats, setLocalStats] = useState<UserEngagementStats>(() =>
    loadAndTouchDailyStreak()
  );
  const stats = engagementStats
    ? { ...localStats, ...engagementStats, dailyGoal: localStats.dailyGoal || engagementStats.dailyGoal }
    : localStats;
  const weekDays = getLastSevenDaysActivity(stats.activeDates);
  const dailyGoalProgress = getDailyGoalProgress(stats);

  // Progressive Web App (PWA) install prompt state (web only)
  const [installPromptEvent, setInstallPromptEvent] = useState<{
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
  } | null>(null);

  useEffect(() => {
    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPromptEvent(
        e as unknown as {
          prompt: () => Promise<void>;
          userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
        }
      );
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
  }, []);

  const handleInstallPwa = async () => {
    if (!installPromptEvent) return;
    try {
      await installPromptEvent.prompt();
      const choice = await installPromptEvent.userChoice;
      if (choice.outcome === 'accepted') {
        setInstallPromptEvent(null);
        showToast({ message: 'Quran Video Studio installed to your device!', type: 'success' });
      }
    } catch {
      // ignore
    }
  };

  // Modal visibility states
  const [activeModal, setActiveModal] = useState<
    'rate' | 'help' | 'privacy' | 'terms' | 'contact' | 'storage' | null
  >(null);

  useBackButton(activeModal !== null, () => setActiveModal(null), 25);

  useEffect(() => {
    if (activeModal === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveModal(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal]);

  const handleSelectDailyGoal = (goal: DailyGoalId) => {
    const updated = updateDailyGoal(goal);
    setLocalStats(updated);
    showToast({
      message:
        goal === 'light'
          ? 'Daily goal set: 3 Ayahs a day'
          : goal === 'steady'
          ? 'Daily goal set: 10 Ayahs a day'
          : 'Daily goal set: 1 Quran Reel or Card a day',
      type: 'success',
    });
  };

  // Rate Us State
  const [ratingStars, setRatingStars] = useState<number>(5);
  const [hasRated, setHasRated] = useState<boolean>(false);

  // Storage management
  const [storageUsage, setStorageUsage] = useState({ videoCount: 0, totalSizeBytes: 0 });
  const [audioStats, setAudioStats] = useState<{
    totalSizeBytes: number;
    totalFiles: number;
    reciterStats: Record<number, { name: string; count: number }>;
  }>({ totalSizeBytes: 0, totalFiles: 0, reciterStats: {} });
  const [isLoadingStorage, setIsLoadingStorage] = useState<boolean>(true);
  const { showToast } = useToast();

  const loadStorage = async () => {
    setIsLoadingStorage(true);
    try {
      const summary = await getStorageUsageSummary();
      setStorageUsage(summary);
      const aStats = await getAudioCacheStats();
      setAudioStats(aStats);
    } catch {
      // ignore
    } finally {
      setIsLoadingStorage(false);
    }
  };

  useEffect(() => {
    loadStorage();
  }, []);

  const handleClearVideos = async () => {
    try {
      await clearAllExportedVideos();
      showToast({ message: 'All exported videos cleared successfully.', type: 'success' });
      setActiveModal(null);
      await loadStorage();
    } catch {
      showToast({ message: 'Failed to clear video storage.', type: 'error' });
    }
  };

  const handleClearAudioCache = async () => {
    try {
      await clearEntireAudioCache();
      showToast({ message: 'All cached reciter voices cleared.', type: 'success' });
      await loadStorage();
    } catch {
      showToast({ message: 'Failed to clear reciter audio cache.', type: 'error' });
    }
  };

  const handleSubmitRating = () => {
    setHasRated(true);
    setTimeout(() => {
      setActiveModal(null);
      setHasRated(false);
      showToast({ message: 'Thank you for rating Quran Video Studio! ⭐', type: 'success' });
    }, 1200);
  };

  const handleInviteFriends = async () => {
    const shareUrl = getCanonicalAppOrigin();
    const shareMessage =
      'Create stunning 9:16 Quran Reels, Shorts & Quote Cards or read with color-coded Tajweed, word-by-word meanings & gapless Qaris — 100% free on Quran Video Studio!';
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: 'Quran Video Studio • Read & Create Reels',
          text: shareMessage,
          url: shareUrl,
        });
        return;
      } catch {
        // user cancelled or fallback
      }
    }
    try {
      await navigator.clipboard.writeText(`${shareMessage}\n${shareUrl}`);
      showToast({
        message: 'Invite link copied! Share it with friends & family.',
        type: 'success',
      });
    } catch {
      showToast({
        message: 'Share Quran Video Studio with your friends & family!',
        type: 'info',
      });
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto px-4 sm:px-6 py-4 pb-32 select-none animate-in fade-in duration-200">
      {/* Centered Header */}
      <div className="text-center py-2 mb-3">
        <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Profile &amp; Settings
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Your daily Quran journey, preferences &amp; offline storage
        </p>
      </div>

      <div className="space-y-6">
        {/* =================================================================== */}
        {/* 0. YOUR SPIRITUAL & CREATOR JOURNEY + 7-DAY ISTIQAMAH TRACKER       */}
        {/* =================================================================== */}
        <section className="space-y-3">
          <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 text-white shadow-lg shadow-emerald-900/20 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-white/15 backdrop-blur-xs flex items-center justify-center">
                  <Flame className="w-5 h-5 text-amber-300 fill-amber-300" />
                </div>
                <div>
                  <div className="text-sm sm:text-base font-extrabold">
                    {stats?.currentStreak || 1}-Day Quran Streak
                  </div>
                  <div className="text-[11px] text-emerald-100">
                    Best streak: {stats?.bestStreak || 1}d • {stats?.totalActiveDays || 1} active days
                  </div>
                </div>
              </div>
              <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/15 text-amber-200">
                Istiqamah
              </span>
            </div>

            {/* 7-Day Visual Consistency Dots */}
            <div className="p-2.5 rounded-2xl bg-black/20 backdrop-blur-xs">
              <div className="grid grid-cols-7 gap-1 text-center">
                {weekDays.map((d) => (
                  <div key={d.dateKey} className="flex flex-col items-center gap-1">
                    <span
                      className={`text-[10px] font-bold ${
                        d.isToday ? 'text-amber-200' : 'text-emerald-100/80'
                      }`}
                    >
                      {d.dayShort}
                    </span>
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center border transition-all ${
                        d.isActive
                          ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-sm'
                          : 'bg-white/10 text-white/30 border-white/15'
                      } ${d.isToday ? 'ring-2 ring-white/60' : ''}`}
                    >
                      {d.isActive ? (
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      ) : (
                        <span className="w-1.5 h-1.5 rounded-full bg-white/25" />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 rounded-2xl bg-black/20 backdrop-blur-xs">
                <div className="text-sm sm:text-base font-extrabold">{stats?.ayahsListened || 0}</div>
                <div className="text-[10px] text-emerald-100">Ayahs Recited</div>
              </div>
              <div className="p-2.5 rounded-2xl bg-black/20 backdrop-blur-xs">
                <div className="text-sm sm:text-base font-extrabold">
                  {(stats?.videosExported || 0) + (stats?.cardsSaved || 0)}
                </div>
                <div className="text-[10px] text-emerald-100">Reels &amp; Cards</div>
              </div>
              <div className="p-2.5 rounded-2xl bg-black/20 backdrop-blur-xs">
                <div className="text-sm sm:text-base font-extrabold flex items-center justify-center gap-1">
                  <Bookmark className="w-3 h-3 text-amber-300 fill-amber-300" />
                  <span>{bookmarksCount}</span>
                </div>
                <div className="text-[10px] text-emerald-100">Saved Ayahs</div>
              </div>
            </div>

            {/* Gentle Daily Micro-Goal Picker & Live Progress */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-emerald-100">
                <span className="flex items-center gap-1.5">
                  <Target className="w-3.5 h-3.5 text-amber-300" />
                  <span>Daily Micro-Goal</span>
                </span>
                <span className="text-[10.5px] font-extrabold text-amber-200">
                  {dailyGoalProgress.isComplete
                    ? 'Completed today ✓'
                    : `${dailyGoalProgress.current} / ${dailyGoalProgress.target} ${dailyGoalProgress.unit} today`}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-black/25 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-300 to-emerald-300 transition-all duration-500"
                  style={{ width: `${Math.max(dailyGoalProgress.percent, dailyGoalProgress.current > 0 ? 12 : 4)}%` }}
                />
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'light', title: 'Gentle', sub: '3 Ayahs / day' },
                    { id: 'steady', title: 'Steady', sub: '10 Ayahs / day' },
                    { id: 'creator', title: 'Creator', sub: '1 Reel / day' },
                  ] as const
                ).map((g) => {
                  const isActive = (stats.dailyGoal || 'steady') === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => handleSelectDailyGoal(g.id)}
                      className={`p-2 rounded-xl text-left border transition-all cursor-pointer ${
                        isActive
                          ? 'bg-white text-emerald-950 border-white shadow-sm'
                          : 'bg-black/20 hover:bg-black/30 text-white border-white/15'
                      }`}
                    >
                      <div className="text-xs font-extrabold">{g.title}</div>
                      <div
                        className={`text-[10px] ${
                          isActive ? 'text-emerald-700 font-semibold' : 'text-emerald-100/80'
                        }`}
                      >
                        {g.sub}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={handleInviteFriends}
              className="w-full py-2.5 px-4 rounded-2xl bg-white hover:bg-emerald-50 text-emerald-900 font-extrabold text-xs flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-all cursor-pointer"
            >
              <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
              <span>Invite Friends &amp; Share the Reward (Sadaqah Jariyah)</span>
              <Share2 className="w-3.5 h-3.5 text-emerald-600" />
            </button>
          </div>
        </section>
        {/* =================================================================== */}
        {/* 1. STUDIO & READING SECTION (PRIMARY SETTINGS FIRST!)               */}
        {/* =================================================================== */}
        <section>
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-2 mb-2">
            Studio &amp; Reading
          </h2>
          <div className="bg-white dark:bg-[#111B33] rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-800 shadow-xs transition-colors">
            {/* Theme Toggle */}
            <div className="flex items-center justify-between px-4 py-3.5">
              <div className="flex items-center gap-3.5">
                {theme === 'dark' ? (
                  <Moon className="w-5 h-5 text-slate-700 dark:text-slate-300 stroke-[1.75]" />
                ) : (
                  <Sun className="w-5 h-5 text-slate-700 dark:text-slate-300 stroke-[1.75]" />
                )}
                <div>
                  <span className="text-[15px] font-medium text-slate-900 dark:text-white block">
                    Appearance
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                    {theme === 'dark' ? 'Dark theme active' : 'Light theme active (Base)'}
                  </span>
                </div>
              </div>
              <button
                onClick={onToggleTheme}
                aria-label="Toggle theme"
                className={`w-12 h-7 rounded-full transition-colors relative cursor-pointer ${
                  theme === 'dark' ? 'bg-emerald-600' : 'bg-slate-300'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white transition-transform absolute top-1 shadow-sm flex items-center justify-center ${
                    theme === 'dark' ? 'left-6' : 'left-1'
                  }`}
                >
                  {theme === 'dark' ? (
                    <Moon className="w-2.5 h-2.5 text-emerald-700" />
                  ) : (
                    <Sun className="w-2.5 h-2.5 text-amber-500" />
                  )}
                </div>
              </button>
            </div>

            <div className="border-t border-slate-200/70 dark:border-slate-800/80 ml-12 mr-3" />

            {/* Reciter Selector */}
            <button
              onClick={onOpenRecitersModal}
              className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-slate-200/40 dark:hover:bg-white/5 active:bg-slate-200/60 dark:active:bg-white/10 transition-colors text-left group cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <Mic2 className="w-5 h-5 text-slate-700 dark:text-slate-300 stroke-[1.75]" />
                <div>
                  <span className="text-[15px] font-medium text-slate-900 dark:text-white block">
                    Default Reciter
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate max-w-[200px]">
                    {currentReciter.name}
                  </span>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-transform group-hover:translate-x-0.5" />
            </button>

            <div className="border-t border-slate-200/70 dark:border-slate-800/80 ml-12 mr-3" />

            {/* Translation Selector */}
            <button
              onClick={onOpenTranslationModal}
              className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-slate-200/40 dark:hover:bg-white/5 active:bg-slate-200/60 dark:active:bg-white/10 transition-colors text-left group cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <Languages className="w-5 h-5 text-slate-700 dark:text-slate-300 stroke-[1.75]" />
                <div>
                  <span className="text-[15px] font-medium text-slate-900 dark:text-white block">
                    Primary Translation
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate max-w-[200px]">
                    {selectedTranslationName}
                  </span>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-transform group-hover:translate-x-0.5" />
            </button>

            <div className="border-t border-slate-200/70 dark:border-slate-800/80 ml-12 mr-3" />

            {/* Reading Font Size Presets */}
            <div className="px-4 py-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3.5">
                  <Type className="w-5 h-5 text-slate-700 dark:text-slate-300 stroke-[1.75]" />
                  <div>
                    <span className="text-[15px] font-medium text-slate-900 dark:text-white block">
                      Reading Text Size
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                      Arabic {preferences.arabicFontSize}px • Translation {preferences.translationFontSize}px
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onResetPreferences}
                  className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  Reset
                </button>
              </div>
              <div className="grid grid-cols-4 gap-1.5 pl-8">
                {FONT_SIZE_PRESETS.map((preset) => {
                  const isActive = preferences.arabicFontSize === preset.arabic;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        onUpdatePreferences({
                          arabicFontSize: preset.arabic,
                          translationFontSize: preset.translation,
                        })
                      }
                      className={`py-1.5 px-2 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                        isActive
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-slate-200/70 dark:border-slate-800/80 ml-12 mr-3" />

            {/* Word-by-Word Reading Default */}
            <div className="flex items-center justify-between px-4 py-3.5">
              <div className="flex items-center gap-3.5">
                <Layers className="w-5 h-5 text-slate-700 dark:text-slate-300 stroke-[1.75]" />
                <div>
                  <span className="text-[15px] font-medium text-slate-900 dark:text-white block">
                    Word-by-Word Meanings
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                    Show word translations &amp; tap-to-hear audio in Reader
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdatePreferences({ showWordByWord: !preferences.showWordByWord })
                }
                aria-label="Toggle word by word meanings"
                className={`w-12 h-7 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                  preferences.showWordByWord ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white transition-transform absolute top-1 shadow-sm ${
                    preferences.showWordByWord ? 'left-6' : 'left-1'
                  }`}
                />
              </button>
            </div>

            <div className="border-t border-slate-200/70 dark:border-slate-800/80 ml-12 mr-3" />

            {/* Warm Mushaf Paper Mode */}
            <div className="flex items-center justify-between px-4 py-3.5">
              <div className="flex items-center gap-3.5">
                <Scroll className="w-5 h-5 text-amber-600 dark:text-amber-400 stroke-[1.75]" />
                <div>
                  <span className="text-[15px] font-medium text-slate-900 dark:text-white block">
                    Warm Mushaf Paper
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                    Soft sepia parchment verse cards for gentle eye comfort
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdatePreferences({ warmPaperMode: !preferences.warmPaperMode })
                }
                aria-label="Toggle warm Mushaf paper mode"
                className={`w-12 h-7 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                  preferences.warmPaperMode ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white transition-transform absolute top-1 shadow-sm ${
                    preferences.warmPaperMode ? 'left-6' : 'left-1'
                  }`}
                />
              </button>
            </div>

            <div className="border-t border-slate-200/70 dark:border-slate-800/80 ml-12 mr-3" />

            {/* Quran Script Preference */}
            <div className="px-4 py-3.5 space-y-2.5">
              <div className="flex items-center gap-3.5">
                <BookOpen className="w-5 h-5 text-slate-700 dark:text-slate-300 stroke-[1.75]" />
                <div>
                  <span className="text-[15px] font-medium text-slate-900 dark:text-white block">
                    Quran Reading Script
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                    Choose your preferred Mushaf calligraphy style
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-1.5 pl-8">
                {(
                  [
                    { id: 'text_uthmani_tajweed', label: 'Tajweed (تجويد)' },
                    { id: 'text_uthmani', label: 'Uthmani (عثماني)' },
                    { id: 'text_indopak', label: 'IndoPak' },
                  ] as Array<{ id: ArabicScriptType; label: string }>
                ).map((s) => {
                  const active = (preferences.arabicScriptType || 'text_uthmani_tajweed') === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onUpdatePreferences({ arabicScriptType: s.id })}
                      className={`py-1.5 px-2 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                        active
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-slate-200/70 dark:border-slate-800/80 ml-12 mr-3" />

            {/* Storage Management */}
            <button
              onClick={() => setActiveModal('storage')}
              className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-slate-200/40 dark:hover:bg-white/5 active:bg-slate-200/60 dark:active:bg-white/10 transition-colors text-left group cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <HardDrive className="w-5 h-5 text-slate-700 dark:text-slate-300 stroke-[1.75]" />
                <div>
                  <span className="text-[15px] font-medium text-slate-900 dark:text-white block">
                    Storage &amp; Offline Voices
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                    {storageUsage.videoCount} videos ({formatBytes(storageUsage.totalSizeBytes)}) • {audioStats.totalFiles} audio ({formatBytes(audioStats.totalSizeBytes)})
                  </span>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-transform group-hover:translate-x-0.5" />
            </button>

            {installPromptEvent && (
              <>
                <div className="border-t border-slate-200/70 dark:border-slate-800/80 ml-12 mr-3" />
                <button
                  type="button"
                  onClick={handleInstallPwa}
                  className="w-full flex items-center justify-between px-4 py-3.5 bg-emerald-50/70 hover:bg-emerald-50 dark:bg-emerald-950/30 dark:hover:bg-emerald-950/50 transition-colors text-left group cursor-pointer"
                >
                  <div className="flex items-center gap-3.5">
                    <Download className="w-5 h-5 text-emerald-600 dark:text-emerald-400 stroke-[1.75]" />
                    <div>
                      <span className="text-[15px] font-bold text-emerald-800 dark:text-emerald-300 block">
                        Install App on Device
                      </span>
                      <span className="text-[11px] text-emerald-700/80 dark:text-emerald-400/80 block">
                        Faster launch, full-screen Studio &amp; offline access
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-emerald-600 dark:text-emerald-400 transition-transform group-hover:translate-x-0.5" />
                </button>
              </>
            )}

            {onReplayOnboarding && (
              <>
                <div className="border-t border-slate-200/70 dark:border-slate-800/80 ml-12 mr-3" />
                {/* Starter Walkthrough */}
                <button
                  onClick={onReplayOnboarding}
                  className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-slate-50 dark:hover:bg-white/5 active:bg-slate-100 dark:active:bg-white/10 transition-colors text-left group cursor-pointer"
                >
                  <div className="flex items-center gap-3.5">
                    <Sparkles className="w-5 h-5 text-slate-700 dark:text-slate-300 stroke-[1.75]" />
                    <span className="text-[15px] font-medium text-slate-900 dark:text-white">
                      Starter Walkthrough &amp; Tour
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-transform group-hover:translate-x-0.5" />
                </button>
              </>
            )}
          </div>
        </section>

        {/* =================================================================== */}
        {/* 2. SUPPORT & COMMUNITY SECTION                                      */}
        {/* =================================================================== */}
        <section>
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-2 mb-2">
            Support &amp; Trust
          </h2>
          <div className="bg-white dark:bg-[#111B33] rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-800 shadow-xs transition-colors">
            <button
              onClick={() => setActiveModal('rate')}
              className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors text-left group cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <Star className="w-5 h-5 text-amber-500 stroke-[1.75]" />
                <span className="text-[15px] font-medium text-slate-900 dark:text-white">
                  Rate Us
                </span>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-transform group-hover:translate-x-0.5" />
            </button>

            <div className="border-t border-slate-200/70 dark:border-slate-800/80 ml-12 mr-3" />

            <button
              onClick={() => setActiveModal('help')}
              className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors text-left group cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <HelpCircle className="w-5 h-5 text-emerald-600 dark:text-emerald-400 stroke-[1.75]" />
                <span className="text-[15px] font-medium text-slate-900 dark:text-white">
                  Help Center &amp; Guides
                </span>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-transform group-hover:translate-x-0.5" />
            </button>

            <div className="border-t border-slate-200/70 dark:border-slate-800/80 ml-12 mr-3" />

            <button
              onClick={() => setActiveModal('privacy')}
              className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors text-left group cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <Shield className="w-5 h-5 text-slate-600 dark:text-slate-300 stroke-[1.75]" />
                <span className="text-[15px] font-medium text-slate-900 dark:text-white">
                  Privacy Policy
                </span>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-transform group-hover:translate-x-0.5" />
            </button>

            <div className="border-t border-slate-200/70 dark:border-slate-800/80 ml-12 mr-3" />

            <button
              onClick={() => setActiveModal('terms')}
              className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors text-left group cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <FileText className="w-5 h-5 text-slate-600 dark:text-slate-300 stroke-[1.75]" />
                <span className="text-[15px] font-medium text-slate-900 dark:text-white">
                  Terms of Use
                </span>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-transform group-hover:translate-x-0.5" />
            </button>

            <div className="border-t border-slate-200/70 dark:border-slate-800/80 ml-12 mr-3" />

            <button
              onClick={() => setActiveModal('contact')}
              className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors text-left group cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <Mail className="w-5 h-5 text-slate-600 dark:text-slate-300 stroke-[1.75]" />
                <span className="text-[15px] font-medium text-slate-900 dark:text-white">
                  Contact Us
                </span>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>
        </section>

        {/* =================================================================== */}
        {/* FOOTER ATTRIBUTION (POWERED BY QURAN.COM API)                       */}
        {/* =================================================================== */}
        <div className="pt-2 text-center space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 dark:bg-emerald-500/15 border border-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-[11px] font-bold">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Powered by Quran.com API</span>
          </div>
          <p className="text-[11px] text-slate-400 dark:text-slate-500">
            Quran Video Studio • Version 1.0.6
          </p>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* MODAL 1: RATE US                                                      */}
      {/* ===================================================================== */}
      {activeModal === 'rate' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Rate Quran Video Studio"
          onClick={() => setActiveModal(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 text-center space-y-4 shadow-2xl relative"
          >
            <button
              onClick={() => setActiveModal(null)}
              className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-full transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="w-14 h-14 rounded-2xl bg-amber-500/15 text-amber-500 mx-auto flex items-center justify-center">
              <Star className="w-7 h-7 fill-amber-400" />
            </div>

            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Enjoying Quran Video Studio?
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Your feedback helps us bring the words of Allah to more hearts worldwide.
              </p>
            </div>

            {/* Interactive 5 Stars */}
            <div className="flex items-center justify-center gap-2 py-2">
              {[1, 2, 3, 4, 5].map((s) => (
                <button
                  key={s}
                  onClick={() => setRatingStars(s)}
                  className="p-1 transition-transform active:scale-125 focus:outline-none"
                >
                  <Star
                    className={`w-7 h-7 ${
                      s <= ratingStars
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-slate-300 dark:text-slate-700'
                    }`}
                  />
                </button>
              ))}
            </div>

            <button
              onClick={handleSubmitRating}
              disabled={hasRated}
              className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white text-xs font-bold transition-all shadow-md shadow-emerald-600/20"
            >
              {hasRated ? 'Thank You!' : 'Submit Rating'}
            </button>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 2: HELP CENTER & GUIDES                                         */}
      {/* ===================================================================== */}
      {activeModal === 'help' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Help Center and Guides"
          onClick={() => setActiveModal(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[85vh] bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 flex flex-col shadow-2xl relative"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                <HelpCircle className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <span>Help Center &amp; Guides</span>
              </div>
              <button
                onClick={() => setActiveModal(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-full transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-4 text-xs text-slate-600 dark:text-slate-300 pr-1">
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <h4 className="font-bold text-slate-900 dark:text-white">
                  1. How to create 9:16 short videos
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  Go to <strong>Studio</strong> tab, select your Surah &amp; ayah range, customize the calligraphy size, choose an animated backdrop, and tap <strong>Export Video</strong>.
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <h4 className="font-bold text-slate-900 dark:text-white">
                  2. Word-by-word karaoke highlighting
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  Our canvas engine synchronizes each Arabic word using verified recitation timestamp segments so the text lights up in real-time.
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <h4 className="font-bold text-slate-900 dark:text-white">
                  3. Are the texts and recitations authentic?
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  Yes! All Quranic texts, translations, and audio recordings are fetched directly from the official, verified <strong>Quran.com REST API v4</strong> and EveryAyah mirrors.
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <h4 className="font-bold text-slate-900 dark:text-white">
                  4. Can I share directly to TikTok &amp; Reels?
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  Yes! When video export completes, tap <strong>Share</strong> to send directly to Instagram Reels, TikTok, YouTube Shorts, or save to your phone gallery.
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <h4 className="font-bold text-slate-900 dark:text-white">
                  5. Need more help?
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  Feel free to reach out to our support team directly at{' '}
                  <a href="mailto:moeid6624@gmail.com" className="text-emerald-600 dark:text-emerald-400 hover:underline font-semibold">
                    moeid6624@gmail.com
                  </a>
                  . We are happy to help!
                </p>
              </div>
            </div>

            <button
              onClick={() => setActiveModal(null)}
              className="w-full py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 transition-colors"
            >
              Close Guide
            </button>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 3: PRIVACY POLICY                                               */}
      {/* ===================================================================== */}
      {activeModal === 'privacy' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Privacy Policy"
          onClick={() => setActiveModal(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[85vh] bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 flex flex-col shadow-2xl relative"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                <Shield className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                <span>Privacy Policy</span>
              </div>
              <button
                onClick={() => setActiveModal(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-full transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed pr-1">
              <p>
                <strong>Quran Video Studio</strong> is committed to user privacy and simplicity.
              </p>
              <div className="space-y-1.5 p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                <h5 className="font-bold text-slate-900 dark:text-white">No Personal Data Collection</h5>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  We do not require accounts, passwords, or emails. We do not track your location or use third-party advertising SDKs.
                </p>
              </div>
              <div className="space-y-1.5 p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                <h5 className="font-bold text-slate-900 dark:text-white">Client-Side Video Processing</h5>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  All video synthesis, audio stitching, and rendering happens locally on your device hardware. Your creations are never uploaded to our servers.
                </p>
              </div>
              <div className="space-y-1.5 p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                <h5 className="font-bold text-slate-900 dark:text-white">Third-Party Quran API</h5>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  The app communicates with public CDNs (api.quran.com) only to retrieve the requested Quran text and recitation audio files.
                </p>
              </div>
            </div>

            <div className="flex gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <a
                href="/privacy.html"
                target="_blank"
                rel="noreferrer"
                className="flex-1 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 transition-colors flex items-center justify-center gap-1"
              >
                <span>Full Web Page</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <button
                onClick={() => setActiveModal(null)}
                className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white transition-colors"
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 4: TERMS OF USE                                                 */}
      {/* ===================================================================== */}
      {activeModal === 'terms' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Terms of Use"
          onClick={() => setActiveModal(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[85vh] bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 flex flex-col shadow-2xl relative"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                <FileText className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                <span>Terms of Use</span>
              </div>
              <button
                onClick={() => setActiveModal(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-full transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed pr-1">
              <div className="space-y-1.5 p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                <h5 className="font-bold text-slate-900 dark:text-white">1. Reverence &amp; Sacred Text</h5>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  This application is designed solely for spreading the noble teachings of the Holy Quran. Users agree not to use the generated media in defamatory, disrespectful, or inappropriate contexts.
                </p>
              </div>

              <div className="space-y-1.5 p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                <h5 className="font-bold text-slate-900 dark:text-white">2. Attribution &amp; Reciters</h5>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  All Quranic audio remains the intellectual property of the respected reciters and Quran.com. When sharing on social networks, reciter credits are automatically added to preserve authenticity.
                </p>
              </div>

              <div className="space-y-1.5 p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                <h5 className="font-bold text-slate-900 dark:text-white">3. Non-Commercial Personal Sharing</h5>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  You are free to export and publish Quranic videos to personal channels (TikTok, Instagram Reels, YouTube Shorts, WhatsApp Status) for da&apos;wah and remembrance.
                </p>
              </div>
            </div>

            <button
              onClick={() => setActiveModal(null)}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white transition-colors"
            >
              I Understand &amp; Agree
            </button>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 5: CONTACT US                                                   */}
      {/* ===================================================================== */}
      {activeModal === 'contact' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Contact and Support"
          onClick={() => setActiveModal(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 text-center space-y-4 shadow-2xl relative"
          >
            <button
              onClick={() => setActiveModal(null)}
              className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-full transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="w-14 h-14 rounded-2xl bg-rose-500/15 text-rose-500 mx-auto flex items-center justify-center">
              <Mail className="w-7 h-7" />
            </div>

            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Contact &amp; Support
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Have a suggestion, bug report, or feature request? We would love to hear from you.
              </p>
            </div>

            <div className="space-y-2 pt-1">
              <a
                href="mailto:moeid6624@gmail.com"
                className="w-full py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white text-xs font-bold transition-all shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2"
              >
                <Mail className="w-4 h-4" />
                <span>Email Support (moeid6624@gmail.com)</span>
              </a>

              <a
                href="https://github.com/morir886624/quran_video_generator/issues"
                target="_blank"
                rel="noreferrer"
                className="w-full py-3 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 transition-colors flex items-center justify-center gap-2"
              >
                <span>GitHub Issues &amp; Feedback</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 6: STORAGE MANAGEMENT                                           */}
      {/* ===================================================================== */}
      {activeModal === 'storage' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Offline Storage Management"
          onClick={() => setActiveModal(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 text-center space-y-4 shadow-2xl relative"
          >
            <button
              onClick={() => setActiveModal(null)}
              className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-full transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="w-14 h-14 rounded-2xl bg-orange-500/15 text-orange-500 mx-auto flex items-center justify-center">
              <HardDrive className="w-7 h-7" />
            </div>

            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Offline Storage
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Manage local videos and downloaded reciter voices
              </p>

              <div className="space-y-2.5 mt-4 text-left">
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-slate-900 dark:text-white block">Saved Videos</span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                      {storageUsage.videoCount} videos ({formatBytes(storageUsage.totalSizeBytes)})
                    </span>
                  </div>
                  <button
                    onClick={handleClearVideos}
                    disabled={storageUsage.videoCount === 0}
                    className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 disabled:opacity-30 disabled:pointer-events-none transition-colors"
                    title="Clear saved videos"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-slate-900 dark:text-white block">Downloaded Voices</span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                      {audioStats.totalFiles} ayahs ({formatBytes(audioStats.totalSizeBytes)})
                    </span>
                  </div>
                  <button
                    onClick={handleClearAudioCache}
                    disabled={audioStats.totalFiles === 0}
                    className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 disabled:opacity-30 disabled:pointer-events-none transition-colors"
                    title="Clear cached reciter audio"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-1">
              <button
                onClick={() => setActiveModal(null)}
                className="w-full py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
