'use client';

import React from 'react';
import { Chapter } from '@/types/quran';
import { Sparkles, MapPin, Hash, Layers, Info, Video, Share2 } from 'lucide-react';

interface SurahBannerProps {
  chapter: Chapter;
  onOpenSurahInfo?: () => void;
  onCreateSurahReel?: () => void;
  onShareSurah?: () => void;
}

export const SurahBanner: React.FC<SurahBannerProps> = ({
  chapter,
  onOpenSurahInfo,
  onCreateSurahReel,
  onShareSurah,
}) => {
  const showBismillah = chapter.id !== 1 && chapter.id !== 9;

  return (
    <div className="w-full mb-5">
      {/* Quran.com Signature Surah Decorative Card */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-b from-emerald-50/70 via-white to-slate-50 dark:from-[#162544] dark:via-[#111C33] dark:to-[#0E1830] border border-slate-200 dark:border-slate-700/80 p-4 sm:p-6 text-center shadow-md shadow-slate-200/40 dark:shadow-slate-950/30 transition-colors">
        {/* Subtle geometric background watermark */}
        <div className="absolute inset-0 opacity-[0.04] dark:opacity-[0.06] pointer-events-none flex items-center justify-center text-slate-800 dark:text-emerald-300">
          <svg className="w-72 h-72 max-w-full" viewBox="0 0 200 200" fill="currentColor">
            <polygon points="100,10 120,70 180,50 145,100 180,150 120,130 100,190 80,130 20,150 55,100 20,50 80,70" />
          </svg>
        </div>

        {/* Revelation Badge */}
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-800 dark:text-emerald-400 text-[10.5px] sm:text-xs font-bold uppercase tracking-wider mb-3 shadow-2xs">
          <MapPin className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
          <span>{chapter.revelation_place}</span>
          <span className="text-emerald-500 font-bold">•</span>
          <Hash className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
          <span>{chapter.verses_count} VERSES</span>
        </div>

        {/* Grand Arabic Surah Calligraphy */}
        <h1 className="font-quran text-4xl sm:text-5xl text-slate-900 dark:text-amber-200/95 font-bold mb-1.5 drop-shadow-sm">
          {chapter.name_arabic}
        </h1>

        {/* English Title & Translation */}
        <div className="flex flex-col items-center justify-center">
          <h2 className="text-base sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Surah {chapter.name_simple}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 font-medium">
            {chapter.translated_name.name}
          </p>
        </div>

        {/* Meta badges + Interactive Quick Actions */}
        <div className="relative z-10 flex flex-wrap items-center justify-center gap-2 mt-3.5 text-[11px] text-slate-600 dark:text-slate-400">
          <span className="flex items-center gap-1 bg-slate-100/90 dark:bg-slate-800/80 px-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-700/60 font-semibold">
            <Layers className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
            #{chapter.id}
          </span>
          <span className="flex items-center gap-1 bg-slate-100/90 dark:bg-slate-800/80 px-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-700/60 font-semibold">
            <Sparkles className="w-3 h-3 text-amber-500 dark:text-amber-400" />
            Order #{chapter.revelation_order}
          </span>

          {onOpenSurahInfo && (
            <button
              type="button"
              onClick={onOpenSurahInfo}
              className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-white hover:bg-slate-100 dark:bg-slate-800/90 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold transition-all active:scale-95 cursor-pointer"
            >
              <Info className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
              <span>About</span>
            </button>
          )}

          {onCreateSurahReel && (
            <button
              type="button"
              onClick={onCreateSurahReel}
              className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-xs transition-all active:scale-95 cursor-pointer"
            >
              <Video className="w-3 h-3" />
              <span>Make Reel</span>
            </button>
          )}

          {onShareSurah && (
            <button
              type="button"
              onClick={onShareSurah}
              className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-white hover:bg-slate-100 dark:bg-slate-800/90 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold transition-all active:scale-95 cursor-pointer"
            >
              <Share2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
              <span>Share</span>
            </button>
          )}
        </div>
      </div>

      {/* Ornate Bismillah Header */}
      {showBismillah && (
        <div className="mt-4 mb-2 text-center">
          <div className="inline-block relative px-6 py-1.5">
            <span className="font-quran text-3xl sm:text-4xl text-slate-800 dark:text-slate-100 font-bold drop-shadow-sm">
              بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ
            </span>
            <div className="w-32 h-0.5 bg-gradient-to-r from-transparent via-emerald-500/40 to-transparent mx-auto mt-1.5" />
          </div>
        </div>
      )}
    </div>
  );
};

