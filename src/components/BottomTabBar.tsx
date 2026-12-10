'use client';

import React from 'react';
import { BookOpen, Video, Film, Settings } from 'lucide-react';

interface BottomTabBarProps {
  activeTab: 'reader' | 'studio' | 'creations' | 'settings';
  setActiveTab: (tab: 'reader' | 'studio' | 'creations' | 'settings') => void;
  selectedVersesCount: number;
  creationsCount?: number;
  onOpenSettings?: () => void;
}

export const BottomTabBar: React.FC<BottomTabBarProps> = ({
  activeTab,
  setActiveTab,
  selectedVersesCount,
  creationsCount = 0,
}) => {
  return (
    <nav
      aria-label="Mobile navigation"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#0B1329]/95 backdrop-blur-lg border-t border-slate-200 dark:border-slate-800/90 transition-colors safe-bottom"
    >
      <div className="max-w-md mx-auto px-3 h-16 flex items-center justify-around">
        {/* 1. Reader Page */}
        <button
          onClick={() => setActiveTab('reader')}
          aria-current={activeTab === 'reader' ? 'page' : undefined}
          className={`flex flex-col items-center justify-center gap-0.5 w-16 py-1 transition-all active:scale-95 cursor-pointer ${
            activeTab === 'reader'
              ? 'text-emerald-600 dark:text-emerald-400 font-bold'
              : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 font-medium'
          }`}
        >
          <div
            className={`px-3 py-1 rounded-full transition-all ${
              activeTab === 'reader' ? 'bg-emerald-500/15' : ''
            }`}
          >
            <BookOpen className="w-5 h-5" />
          </div>
          <span className="text-[10px] tracking-tight">Read</span>
        </button>

        {/* 2. Video Studio Page (Center Spotlight) */}
        <button
          onClick={() => setActiveTab('studio')}
          aria-current={activeTab === 'studio' ? 'page' : undefined}
          className={`relative flex flex-col items-center justify-center gap-0.5 w-20 py-1 transition-all active:scale-95 cursor-pointer ${
            activeTab === 'studio'
              ? 'text-emerald-600 dark:text-emerald-400 font-bold'
              : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 font-medium'
          }`}
        >
          <div
            className={`relative px-3.5 py-1.5 rounded-2xl transition-all shadow-md ${
              activeTab === 'studio'
                ? 'bg-gradient-to-tr from-emerald-500 to-teal-400 text-white shadow-emerald-950/25 dark:shadow-emerald-950/60'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Video className="w-5 h-5" />
            {selectedVersesCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-amber-400 text-slate-950 font-extrabold text-[9px] flex items-center justify-center shadow">
                {selectedVersesCount}
              </span>
            )}
          </div>
          <span className="text-[10px] tracking-tight">Create</span>
        </button>

        {/* 3. Creations Page */}
        <button
          onClick={() => setActiveTab('creations')}
          aria-current={activeTab === 'creations' ? 'page' : undefined}
          className={`relative flex flex-col items-center justify-center gap-0.5 w-16 py-1 transition-all active:scale-95 cursor-pointer ${
            activeTab === 'creations'
              ? 'text-emerald-600 dark:text-emerald-400 font-bold'
              : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 font-medium'
          }`}
        >
          <div
            className={`relative px-3 py-1 rounded-full transition-all ${
              activeTab === 'creations' ? 'bg-emerald-500/15' : ''
            }`}
          >
            <Film className="w-5 h-5" />
            {creationsCount > 0 && (
              <span className="absolute -top-0.5 right-0.5 min-w-[14px] h-3.5 px-1 rounded-full bg-emerald-500 text-white font-bold text-[8px] flex items-center justify-center shadow">
                {creationsCount > 9 ? '9+' : creationsCount}
              </span>
            )}
          </div>
          <span className="text-[10px] tracking-tight">Library</span>
        </button>

        {/* 4. Settings Page */}
        <button
          onClick={() => setActiveTab('settings')}
          aria-current={activeTab === 'settings' ? 'page' : undefined}
          className={`flex flex-col items-center justify-center gap-0.5 w-16 py-1 transition-all active:scale-95 cursor-pointer ${
            activeTab === 'settings'
              ? 'text-emerald-600 dark:text-emerald-400 font-bold'
              : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 font-medium'
          }`}
        >
          <div
            className={`px-3 py-1 rounded-full transition-all ${
              activeTab === 'settings' ? 'bg-emerald-500/15' : ''
            }`}
          >
            <Settings className="w-5 h-5" />
          </div>
          <span className="text-[10px] tracking-tight">Settings</span>
        </button>
      </div>
    </nav>
  );
};
