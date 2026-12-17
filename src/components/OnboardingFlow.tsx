'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Sparkles,
  ArrowRight,
  Check,
  Video,
  BookOpen,
  ChevronLeft,
  Sun,
  Moon,
  Play,
  Pause,
  Mic2,
  Languages,
  Palette,
} from 'lucide-react';
import { QuranLogo } from './QuranLogo';
import { ArabicScriptType, Reciter } from '@/types/quran';
import { POPULAR_RECITERS, getReciterPreviewUrl } from '@/lib/constants';
import { POPULAR_TRANSLATIONS } from '@/lib/preferences';
import { VIRAL_STUDIO_TEMPLATES } from '@/lib/user-engagement';

export interface OnboardingSetupSelection {
  startTab: 'studio' | 'reader';
  reciter: Reciter;
  translationId: number;
  translationName: string;
  templateId: string;
  arabicScriptType?: ArabicScriptType;
  warmPaperMode?: boolean;
}

interface OnboardingFlowProps {
  onComplete: () => void;
  onExploreAsGuest?: () => void;
  theme?: 'dark' | 'light';
  onSetTheme?: (nextTheme: 'dark' | 'light') => void;
  initialReciterId?: number;
  initialTranslationId?: number;
  onApplySetup?: (selection: OnboardingSetupSelection) => void;
}

const FEATURED_ONBOARDING_RECITERS = [
  POPULAR_RECITERS[0], // Mishari Rashid Al-Afasy
  POPULAR_RECITERS[2], // Maher Al-Muaiqly
  POPULAR_RECITERS[4], // Yasser Al-Dosari
  POPULAR_RECITERS[6], // AbdulBaset AbdulSamad
].filter(Boolean);

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({
  onComplete,
  onExploreAsGuest,
  theme = 'light',
  onSetTheme,
  initialReciterId = 7,
  initialTranslationId = 131,
  onApplySetup,
}) => {
  const [currentStep, setCurrentStep] = useState<number>(0);
  const [startTab, setStartTab] = useState<'studio' | 'reader'>('studio');
  const [selectedReciter, setSelectedReciter] = useState<Reciter>(
    () =>
      POPULAR_RECITERS.find((r) => r.id === initialReciterId) ||
      POPULAR_RECITERS[0]
  );
  const [selectedTranslation, setSelectedTranslation] = useState(() => {
    return (
      POPULAR_TRANSLATIONS.find((t) => t.id === initialTranslationId) ||
      POPULAR_TRANSLATIONS[1] || // The Clear Quran
      POPULAR_TRANSLATIONS[0]
    );
  });
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('tiktok-glass');
  const [selectedScriptType, setSelectedScriptType] = useState<ArabicScriptType>(
    'text_uthmani_tajweed'
  );
  const [selectedWarmPaper, setSelectedWarmPaper] = useState<boolean>(false);

  const [playingReciterId, setPlayingReciterId] = useState<number | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  const stopPreview = useCallback(() => {
    if (previewAudioRef.current) {
      try {
        previewAudioRef.current.pause();
        previewAudioRef.current.removeAttribute('src');
        previewAudioRef.current.load();
      } catch {
        // ignore
      }
      previewAudioRef.current = null;
    }
    setPlayingReciterId(null);
  }, []);

  useEffect(() => {
    return () => {
      stopPreview();
    };
  }, [stopPreview]);

  const handlePreviewReciter = (reciter: Reciter, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedReciter(reciter);

    if (playingReciterId === reciter.id) {
      stopPreview();
      return;
    }

    stopPreview();
    const url = getReciterPreviewUrl(reciter);
    const audio = new Audio(url);
    previewAudioRef.current = audio;
    setPlayingReciterId(reciter.id);
    audio.onended = () => setPlayingReciterId(null);
    audio.onerror = () => setPlayingReciterId(null);
    audio.play().catch(() => setPlayingReciterId(null));
  };

  const handleFinish = useCallback(() => {
    stopPreview();
    try {
      localStorage.setItem('quran_onboarding_completed', 'true');
    } catch {
      // ignore
    }
    onApplySetup?.({
      startTab,
      reciter: selectedReciter,
      translationId: selectedTranslation.id,
      translationName: selectedTranslation.name,
      templateId: selectedTemplateId,
      arabicScriptType: selectedScriptType,
      warmPaperMode: selectedWarmPaper,
    });
    onComplete();
  }, [
    stopPreview,
    onApplySetup,
    startTab,
    selectedReciter,
    selectedTranslation,
    selectedTemplateId,
    selectedScriptType,
    selectedWarmPaper,
    onComplete,
  ]);

  const handleGuest = () => {
    stopPreview();
    try {
      localStorage.setItem('quran_onboarding_completed', 'true');
    } catch {
      // ignore
    }
    if (onExploreAsGuest) {
      onExploreAsGuest();
    } else {
      onComplete();
    }
  };

  const handleNext = () => {
    stopPreview();
    if (currentStep < 2) {
      setCurrentStep((prev) => prev + 1);
    } else {
      handleFinish();
    }
  };

  const handleBack = () => {
    stopPreview();
    if (currentStep > 0) {
      setCurrentStep((prev) => prev - 1);
    }
  };

  // Lock background scroll when onboarding is mounted
  useEffect(() => {
    const originalBodyOverflow = document.body.style.overflow;
    const originalHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalBodyOverflow;
      document.documentElement.style.overflow = originalHtmlOverflow;
    };
  }, []);

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStartX(e.touches[0].clientX);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX === null) return;
    const diff = touchStartX - e.changedTouches[0].clientX;
    if (diff > 60 && currentStep < 2) {
      handleNext();
    } else if (diff < -60 && currentStep > 0) {
      handleBack();
    }
    setTouchStartX(null);
  };

  const activeTemplate =
    VIRAL_STUDIO_TEMPLATES.find((t) => t.id === selectedTemplateId) ||
    VIRAL_STUDIO_TEMPLATES[0];

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="fixed inset-0 z-[100] flex flex-col justify-between bg-[#F8FAFC] dark:bg-[#0B1329] bg-gradient-to-b from-white via-[#F8FAFC] to-[#ECFDF5] dark:from-[#0B1329] dark:via-[#0F172A] dark:to-[#070B16] text-slate-900 dark:text-slate-100 overflow-hidden select-none safe-top safe-bottom transition-colors duration-300"
    >
      {/* TOP BAR */}
      <header className="w-full max-w-lg mx-auto px-5 pt-3 sm:pt-4 shrink-0 flex items-center justify-between min-h-[48px]">
        <div className="flex items-center gap-2">
          {currentStep > 0 && (
            <button
              onClick={handleBack}
              aria-label="Previous step"
              className="p-1.5 -ml-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}
          <div className="flex items-center gap-1.5">
            {[0, 1, 2].map((idx) => (
              <button
                key={idx}
                onClick={() => {
                  stopPreview();
                  setCurrentStep(idx);
                }}
                aria-label={`Step ${idx + 1}`}
                className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                  currentStep === idx
                    ? 'w-7 bg-emerald-600 dark:bg-emerald-400'
                    : currentStep > idx
                    ? 'w-2.5 bg-emerald-500/50'
                    : 'w-2.5 bg-slate-300 dark:bg-slate-700'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onSetTheme && (
            <button
              type="button"
              onClick={() => onSetTheme(theme === 'dark' ? 'light' : 'dark')}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              title="Switch appearance"
            >
              {theme === 'dark' ? (
                <>
                  <Moon className="w-3.5 h-3.5 text-amber-400" />
                  <span>Dark</span>
                </>
              ) : (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-500" />
                  <span>Light</span>
                </>
              )}
            </button>
          )}
          <button
            onClick={handleGuest}
            className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
          >
            Skip
          </button>
        </div>
      </header>

      {/* CENTER CONTENT */}
      <main className="flex-1 w-full max-w-lg mx-auto px-5 sm:px-6 py-2 flex flex-col justify-center overflow-y-auto no-scrollbar">
        {/* =================================================================
            STEP 0: WELCOME & CHOOSE YOUR GOAL
           ================================================================= */}
        {currentStep === 0 && (
          <div className="w-full space-y-5 animate-in fade-in zoom-in-95 duration-200 text-center">
            <div className="flex flex-col items-center space-y-2.5">
              <div className="w-20 h-20 sm:w-22 sm:h-22 flex items-center justify-center">
                <QuranLogo variant="icon" className="w-full h-full" />
              </div>

              <div
                dir="rtl"
                className="font-quran text-2xl sm:text-3xl text-slate-900 dark:text-amber-100 font-bold leading-relaxed"
              >
                اقْرَأْ بِاسْمِ رَبِّكَ الَّذِي خَلَقَ
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 italic">
                &ldquo;Read in the name of your Lord who created&rdquo; • Al-&apos;Alaq 96:1
              </p>
            </div>

            <div className="space-y-1">
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                How would you like to begin?
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                Switch between reading and creating anytime with one tap.
              </p>
            </div>

            {/* Goal Selection Cards */}
            <div className="grid grid-cols-1 gap-2.5 text-left">
              <button
                type="button"
                onClick={() => setStartTab('studio')}
                className={`p-4 rounded-2xl border-2 transition-all flex items-center gap-3.5 text-left cursor-pointer ${
                  startTab === 'studio'
                    ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 shadow-md shadow-emerald-500/10'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131E3A] hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                    startTab === 'studio'
                      ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30'
                      : 'bg-slate-100 dark:bg-slate-800 text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  <Video className="w-6 h-6" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white">
                      Create Quran Reels &amp; Cards
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300">
                      9:16 Studio
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">
                    Turn any Ayah into HD TikTok, Reels, Shorts &amp; WhatsApp Status videos in seconds.
                  </p>
                </div>
                <div
                  className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                    startTab === 'studio'
                      ? 'bg-emerald-500 border-emerald-500 text-white'
                      : 'border-slate-300 dark:border-slate-600'
                  }`}
                >
                  {startTab === 'studio' && <Check className="w-3 h-3 stroke-[3]" />}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setStartTab('reader')}
                className={`p-4 rounded-2xl border-2 transition-all flex items-center gap-3.5 text-left cursor-pointer ${
                  startTab === 'reader'
                    ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 shadow-md shadow-emerald-500/10'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131E3A] hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                    startTab === 'reader'
                      ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30'
                      : 'bg-slate-100 dark:bg-slate-800 text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  <BookOpen className="w-6 h-6" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white">
                      Read, Listen &amp; Reflect
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                      114 Surahs
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">
                    Distraction-free Mushaf scripts, Tajweed colors, word-by-word meanings &amp; Tafsir.
                  </p>
                </div>
                <div
                  className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                    startTab === 'reader'
                      ? 'bg-emerald-500 border-emerald-500 text-white'
                      : 'border-slate-300 dark:border-slate-600'
                  }`}
                >
                  {startTab === 'reader' && <Check className="w-3 h-3 stroke-[3]" />}
                </div>
              </button>
            </div>
          </div>
        )}

        {/* =================================================================
            STEP 1: PERSONALIZE RECITER VOICE & TRANSLATION LANGUAGE
           ================================================================= */}
        {currentStep === 1 && (
          <div className="w-full space-y-4 animate-in fade-in slide-in-from-right-4 duration-200">
            <div className="text-center space-y-1">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-[11px] font-bold">
                <Mic2 className="w-3.5 h-3.5" />
                <span>Personalize Voice &amp; Language</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
                Choose Your Favorite Voice
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tap play to preview — 19+ world-renowned Qaris included free.
              </p>
            </div>

            {/* Featured Reciters with Live Audio Sample */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {FEATURED_ONBOARDING_RECITERS.map((rec) => {
                const isSelected = selectedReciter.id === rec.id;
                const isPreviewing = playingReciterId === rec.id;
                return (
                  <div
                    key={rec.id}
                    onClick={() => setSelectedReciter(rec)}
                    className={`p-3 rounded-2xl border transition-all flex items-center justify-between gap-2 cursor-pointer ${
                      isSelected
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 ring-1 ring-emerald-500/40'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131E3A] hover:border-slate-300'
                    }`}
                  >
                    <div className="min-w-0 text-left">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {rec.name}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                        {rec.description?.split('•')[0]?.trim() || rec.style || 'Murattal'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => handlePreviewReciter(rec, e)}
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                        isPreviewing
                          ? 'bg-emerald-500 text-white shadow-md animate-pulse'
                          : 'bg-slate-100 dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/15'
                      }`}
                      title="Preview voice"
                    >
                      {isPreviewing ? (
                        <Pause className="w-3.5 h-3.5 fill-current" />
                      ) : (
                        <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Translation Language Pills */}
            <div className="p-3.5 rounded-2xl bg-white dark:bg-[#131E3A] border border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                  <Languages className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Subtitle &amp; Reading Translation</span>
                </span>
                <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                  {selectedTranslation.language}
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {POPULAR_TRANSLATIONS.map((tr) => {
                  const isSel = selectedTranslation.id === tr.id;
                  const shortEdition =
                    tr.name === 'Saheeh International'
                      ? 'Saheeh Intl'
                      : tr.name === 'Tafhim commentary'
                      ? 'Tafhim'
                      : tr.name === 'Muhammad Hamidullah'
                      ? 'Hamidullah'
                      : tr.name === 'Muhammad Isa Garcia'
                      ? 'Isa Garcia'
                      : tr.name;
                  return (
                    <button
                      key={tr.id}
                      type="button"
                      onClick={() => setSelectedTranslation(tr)}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition-all cursor-pointer ${
                        isSel
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                          : 'bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-500/40'
                      }`}
                    >
                      {tr.language} • {shortEdition}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* =================================================================
            STEP 2: ADAPTIVE FINAL STEP (STUDIO STYLE OR READER COMFORT)
           ================================================================= */}
        {currentStep === 2 && startTab === 'reader' && (
          <div className="w-full space-y-4 animate-in fade-in slide-in-from-right-4 duration-200 text-center">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                <BookOpen className="w-3.5 h-3.5" />
                <span>Personalized Reading Comfort</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
                Set Your Calm Mushaf Style
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tajweed colors, Hifz recall mode &amp; 1-tap verse cards — ready whenever you are.
              </p>
            </div>

            {/* Live Reader Card Preview */}
            <div
              className={`w-full rounded-3xl p-4 sm:p-5 border text-center space-y-2.5 shadow-md transition-all ${
                selectedWarmPaper
                  ? 'mushaf-warm-card'
                  : 'bg-white dark:bg-[#131E3A] border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                <span>Al-Fatihah • 1:1</span>
                <span>{selectedReciter.name.split(' ').slice(0, 2).join(' ')}</span>
              </div>
              <div
                dir="rtl"
                className="font-quran text-2xl sm:text-3xl font-bold leading-loose text-slate-900 dark:text-white"
              >
                {selectedScriptType === 'text_uthmani_tajweed' ? (
                  <span>
                    بِسْمِ <span className="laam_shamsiyah">ٱ</span>للَّهِ{' '}
                    <span className="laam_shamsiyah">ٱل</span>رَّحْمَ<span className="madda_normal">ـٰ</span>نِ{' '}
                    <span className="laam_shamsiyah">ٱل</span>رَّحِ<span className="madda_permissible">ي</span>مِ{' '}
                    <span className="text-emerald-600 dark:text-emerald-400 text-xl">۝١</span>
                  </span>
                ) : (
                  <span>
                    بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ{' '}
                    <span className="text-emerald-600 dark:text-emerald-400 text-xl">۝١</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                In the Name of Allah—the Most Compassionate, Most Merciful.
              </p>
            </div>

            {/* Script Selector */}
            <div className="space-y-1.5 text-left">
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 px-1">
                Quran Script Style
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'text_uthmani_tajweed', title: 'Tajweed', sub: 'Color Rules' },
                    { id: 'text_uthmani', title: 'Uthmani', sub: 'Madinah' },
                    { id: 'text_indopak', title: 'IndoPak', sub: 'South Asian' },
                  ] as const
                ).map((s) => {
                  const active = selectedScriptType === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedScriptType(s.id)}
                      className={`p-2.5 rounded-2xl border text-center transition-all cursor-pointer ${
                        active
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                          : 'bg-white dark:bg-[#131E3A] text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:border-emerald-500/40'
                      }`}
                    >
                      <div className="text-xs font-extrabold">{s.title}</div>
                      <div
                        className={`text-[10px] ${
                          active ? 'text-emerald-100' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {s.sub}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Surface Comfort Selector */}
            <div className="space-y-1.5 text-left">
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 px-1">
                Reading Surface Comfort
              </span>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedWarmPaper(false);
                    onSetTheme?.('light');
                  }}
                  className={`p-2.5 rounded-2xl border text-center transition-all cursor-pointer ${
                    theme === 'light' && !selectedWarmPaper
                      ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 ring-1 ring-emerald-500/40'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131E3A]'
                  }`}
                >
                  <div className="text-xs font-extrabold text-slate-900 dark:text-white">Crisp Light</div>
                  <div className="text-[10px] text-slate-500">Clean white</div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedWarmPaper(true);
                    onSetTheme?.('light');
                  }}
                  className={`p-2.5 rounded-2xl border text-center transition-all cursor-pointer ${
                    selectedWarmPaper
                      ? 'border-amber-500 bg-[#FBF7EE] dark:bg-amber-950/40 ring-1 ring-amber-500/40'
                      : 'border-slate-200 dark:border-slate-800 bg-[#FBF7EE] dark:bg-[#161A26]'
                  }`}
                >
                  <div className="text-xs font-extrabold text-amber-950 dark:text-amber-200">Warm Paper</div>
                  <div className="text-[10px] text-amber-800/75 dark:text-amber-300/75">Eye comfort</div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedWarmPaper(false);
                    onSetTheme?.('dark');
                  }}
                  className={`p-2.5 rounded-2xl border text-center transition-all cursor-pointer ${
                    theme === 'dark' && !selectedWarmPaper
                      ? 'border-emerald-500 bg-slate-900 ring-1 ring-emerald-500/40'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-900'
                  }`}
                >
                  <div className="text-xs font-extrabold text-white">Night Mode</div>
                  <div className="text-[10px] text-slate-400">Low light</div>
                </button>
              </div>
            </div>
          </div>
        )}

        {currentStep === 2 && startTab === 'studio' && (
          <div className="w-full space-y-4 animate-in fade-in slide-in-from-right-4 duration-200 text-center">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[11px] font-bold">
                <Palette className="w-3.5 h-3.5" />
                <span>1-Tap Aesthetic Presets</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
                Pick Your Signature Video Style
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                57+ backgrounds, custom videos, dual subtitles &amp; instant PNG cards await.
              </p>
            </div>

            {/* Live Interactive Preview Mockup */}
            <div
              className="w-full max-w-[260px] mx-auto rounded-3xl p-4 border-2 border-emerald-500/50 shadow-xl space-y-2 text-center relative overflow-hidden transition-all duration-300"
              style={{ background: activeTemplate.previewGradient }}
            >
              <div className="space-y-0.5">
                <div
                  dir="rtl"
                  className="font-quran text-base font-bold text-amber-100/95 leading-none"
                >
                  سورة الفاتحة
                </div>
                <div className="text-[10px] font-semibold text-white/75 tracking-wider uppercase">
                  Surah Al-Fatihah • Ayah 1
                </div>
              </div>
              <div
                dir="rtl"
                className="font-quran text-xl font-bold leading-loose py-1"
                style={{
                  color: activeTemplate.configUpdates.arabicTextColor || '#FFFFFF',
                }}
              >
                بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ۝١
              </div>
              <p className="text-[11px] text-white/85 leading-snug">
                In the Name of Allah—the Most Compassionate, Most Merciful.
              </p>
              <div className="pt-1 flex items-center justify-center gap-1.5 text-[10px] text-emerald-300 font-semibold">
                <Sparkles className="w-3 h-3" />
                <span>{selectedReciter.name.split(' ').slice(0, 2).join(' ')}</span>
              </div>
            </div>

            {/* Template Selector Grid */}
            <div className="grid grid-cols-3 gap-2">
              {VIRAL_STUDIO_TEMPLATES.slice(0, 6).map((tpl) => {
                const isSel = selectedTemplateId === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setSelectedTemplateId(tpl.id)}
                    className={`p-2.5 rounded-2xl border text-left transition-all relative overflow-hidden cursor-pointer ${
                      isSel
                        ? 'border-2 border-emerald-500 ring-2 ring-emerald-500/25 shadow-md'
                        : 'border-slate-200 dark:border-slate-800 opacity-85 hover:opacity-100'
                    }`}
                    style={{ background: tpl.previewGradient }}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: tpl.accentDot }}
                      />
                      {isSel && (
                        <span className="w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-bold text-white truncate drop-shadow">
                      {tpl.name}
                    </div>
                    <div className="text-[9px] text-white/75 truncate">{tpl.tag}</div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </main>

      {/* BOTTOM CTA */}
      <footer className="w-full max-w-lg mx-auto px-5 pb-5 pt-2 shrink-0 flex flex-col items-center gap-2.5">
        <button
          onClick={handleNext}
          className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 active:scale-[0.98] text-white font-extrabold text-sm sm:text-base tracking-wide flex items-center justify-center gap-2 shadow-xl shadow-emerald-600/25 dark:shadow-emerald-950/50 transition-all cursor-pointer"
        >
          {currentStep < 2 ? (
            <>
              <span>Continue</span>
              <ArrowRight className="w-4 h-4 stroke-[2.5]" />
            </>
          ) : (
            <>
              <span>
                {startTab === 'reader'
                  ? 'Start Reading & Listening'
                  : 'Open My Personalized Studio'}
              </span>
              <Sparkles className="w-4 h-4 text-amber-300 fill-amber-300" />
            </>
          )}
        </button>

        <div className="flex items-center justify-center gap-2.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          <span>100% Free • No Account Required</span>
          <span>•</span>
          <a
            href="/privacy.html"
            target="_blank"
            rel="noreferrer"
            className="hover:text-slate-900 dark:hover:text-white underline decoration-slate-300 dark:decoration-slate-700"
          >
            Privacy
          </a>
        </div>
      </footer>
    </div>
  );
};
