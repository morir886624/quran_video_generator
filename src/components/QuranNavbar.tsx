'use client';

import React from 'react';
import { Chapter } from '@/types/quran';
import {
  ChevronDown,
  Sun,
  Moon,
  Search,
  Flame,
  BookOpen,
  Video,
  Film,
  Settings,
} from 'lucide-react';
import { QuranLogo } from './QuranLogo';

interface QuranNavbarProps {
  currentChapter: Chapter | null;
  onOpenSurahDrawer: () => void;
  activeTab?: 'reader' | 'studio' | 'creations' | 'settings';
  setActiveTab: (tab: 'reader' | 'studio' | 'creations' | 'settings') => void;
  selectedVersesCount?: number;
  creationsCount?: number;
  streakDays?: number;
  bookmarksCount?: number;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

export const QuranNavbar: React.FC<QuranNavbarProps> = ({
  currentChapter,
  onOpenSurahDrawer,
  activeTab = 'studio',
  setActiveTab,
  selectedVersesCount = 0,
  creationsCount = 0,
  streakDays = 1,
  theme,
  onToggleTheme,
}) => {
  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 dark:bg-[#0B1329]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800/80 transition-colors safe-top">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
        {/* Left: Brand Logo */}
        <button
          onClick={() => setActiveTab('studio')}
          title="Quran Video Studio"
          className="flex items-center gap-2 sm:gap-2.5 shrink-0 cursor-pointer select-none hover:opacity-90 active:scale-95 transition-all text-left"
        >
          <div className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center shrink-0">
            <QuranLogo variant="icon" className="w-full h-full" />
          </div>
          <div className="hidden sm:flex flex-col">
            <div className="flex items-center gap-1 font-extrabold text-sm sm:text-base tracking-tight text-slate-900 dark:text-white leading-none">
              <span>Quran</span>
              <span className="text-[10px] tracking-wider uppercase font-extrabold px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-300 border border-emerald-500/30">
                Studio
              </span>
            </div>
            <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
              Read • Listen • Create
            </span>
          </div>
        </button>

        {/* Center-Left: Surah & Verse Search Pill */}
        <button
          onClick={onOpenSurahDrawer}
          title="Search Surahs, Moods, Phrases, or Jump to Ayah (e.g. 2:255)"
          className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800/90 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/70 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 transition-all active:scale-95 shadow-2xs cursor-pointer min-w-0"
        >
          <Search className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span className="w-5 h-5 rounded-full bg-emerald-500/15 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-[10px] font-bold flex items-center justify-center shrink-0">
            {currentChapter?.id || 1}
          </span>
          <span className="font-bold text-slate-900 dark:text-white truncate max-w-[108px] sm:max-w-[155px]">
            {currentChapter?.name_simple || 'Al-Fatihah'}
          </span>
          <span className="text-slate-500 dark:text-slate-300 font-quran text-sm hidden md:inline">
            {currentChapter?.name_arabic}
          </span>
          <kbd className="hidden xl:inline-flex items-center px-1.5 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[9.5px] font-mono font-bold text-slate-400">
            Ctrl K
          </kbd>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        </button>

        {/* Desktop Segmented Navigation (Visible on lg+) */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/70"
        >
          <button
            onClick={() => setActiveTab('studio')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'studio'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Video className="w-3.5 h-3.5" />
            <span>Studio</span>
            {selectedVersesCount > 0 && (
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                  activeTab === 'studio'
                    ? 'bg-amber-300 text-slate-950'
                    : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                }`}
              >
                {selectedVersesCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('reader')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'reader'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Read</span>
          </button>

          <button
            onClick={() => setActiveTab('creations')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'creations'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Film className="w-3.5 h-3.5" />
            <span>Library</span>
            {creationsCount > 0 && (
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                  activeTab === 'creations'
                    ? 'bg-white/25 text-white'
                    : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                }`}
              >
                {creationsCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('settings')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'settings'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Profile</span>
          </button>
        </nav>

        {/* Right: Daily Streak Badge + Theme Switcher */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {streakDays >= 1 && (
            <button
              onClick={() => setActiveTab('settings')}
              title={`Daily Quran Streak: ${streakDays} ${streakDays === 1 ? 'day' : 'days'}`}
              className="flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-full bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/25 text-amber-700 dark:text-amber-300 text-[11px] font-extrabold transition-colors cursor-pointer"
            >
              <Flame className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
              <span>{streakDays}d</span>
            </button>
          )}

          <button
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/90 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/70 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-all active:scale-95 shadow-2xs cursor-pointer"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400" />
                <span className="hidden xl:inline text-xs font-medium">Light</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-600" />
                <span className="hidden xl:inline text-xs font-medium">Dark</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
