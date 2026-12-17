'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { fetchAvailableTranslations } from '@/lib/quran-api';
import { POPULAR_TRANSLATIONS } from '@/lib/preferences';
import { Languages, X, Check, Search, Sparkles } from 'lucide-react';

interface TranslationSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedTranslationId: number;
  onSelectTranslation: (id: number, name: string) => void;
}

const QUICK_LANGUAGES = [
  'All',
  'English',
  'French',
  'Spanish',
  'Urdu',
  'Indonesian',
  'Turkish',
  'Russian',
  'Bengali',
];

export const TranslationSelectorModal: React.FC<TranslationSelectorModalProps> = ({
  isOpen,
  onClose,
  selectedTranslationId,
  onSelectTranslation,
}) => {
  const [translations, setTranslations] = useState<
    Array<{ id: number; name: string; author_name: string; language_name: string }>
  >(() =>
    POPULAR_TRANSLATIONS.map((p) => ({
      id: p.id,
      name: p.name,
      author_name: p.author,
      language_name: p.language,
    }))
  );
  const [search, setSearch] = useState('');
  const [activeLang, setActiveLang] = useState('All');

  useEffect(() => {
    if (!isOpen) return;
    fetchAvailableTranslations()
      .then((list) => {
        if (list && list.length > 0) {
          setTranslations(list);
        }
      })
      .catch(() => {});
  }, [isOpen]);

  const filtered = useMemo(() => {
    return translations.filter((t) => {
      if (
        activeLang !== 'All' &&
        t.language_name.toLowerCase() !== activeLang.toLowerCase()
      ) {
        return false;
      }
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        t.name.toLowerCase().includes(q) ||
        t.language_name.toLowerCase().includes(q) ||
        t.author_name.toLowerCase().includes(q)
      );
    });
  }, [translations, search, activeLang]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Select Translation Language"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700/90 rounded-3xl shadow-2xl flex flex-col max-h-[86vh] overflow-hidden transition-colors"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/20">
              <Languages className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-base sm:text-lg text-slate-900 dark:text-white">
                Select Translation Language
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Used across Reader &amp; Video Studio subtitles
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search & Quick Language Chips */}
        <div className="px-4 pt-3 pb-2.5 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search language, scholar, or edition..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-8 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 transition-colors"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {QUICK_LANGUAGES.map((lang) => {
              const isSel = activeLang === lang;
              return (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setActiveLang(lang)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap border transition-all cursor-pointer ${
                    isSel
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                      : 'bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-500/40'
                  }`}
                >
                  {lang}
                </button>
              );
            })}
          </div>
        </div>

        {/* List */}
        <div className="p-4 overflow-y-auto space-y-2 flex-1">
          {!search.trim() && activeLang === 'All' && (
            <div className="pb-2 mb-2 border-b border-slate-100 dark:border-slate-800 space-y-1.5">
              <div className="flex items-center gap-1 text-[11px] font-bold text-amber-600 dark:text-amber-400 px-1">
                <Sparkles className="w-3 h-3" />
                <span>Recommended Editions</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {POPULAR_TRANSLATIONS.slice(0, 4).map((p) => {
                  const isSel = p.id === selectedTranslationId;
                  return (
                    <button
                      key={`rec-${p.id}`}
                      type="button"
                      onClick={() => {
                        onSelectTranslation(p.id, p.name);
                        onClose();
                      }}
                      className={`p-2.5 rounded-xl border text-left transition-all flex items-center justify-between gap-2 cursor-pointer ${
                        isSel
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500'
                          : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/70 hover:border-emerald-500/40'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {p.name}
                        </div>
                        <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                          {p.language}
                        </div>
                      </div>
                      {isSel && (
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              No translations matched &ldquo;{search}&rdquo;.
            </div>
          ) : (
            filtered.map((t) => {
              const isSelected = t.id === selectedTranslationId;
              return (
                <div
                  key={t.id}
                  onClick={() => {
                    onSelectTranslation(t.id, t.name);
                    onClose();
                  }}
                  className={`flex items-center justify-between p-3 rounded-2xl border cursor-pointer transition-all active:scale-[0.99] ${
                    isSelected
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 text-emerald-900 dark:text-emerald-200 ring-1 ring-emerald-500/40'
                      : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-800 dark:text-slate-300'
                  }`}
                >
                  <div className="min-w-0 pr-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-md bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-emerald-700 dark:text-emerald-400">
                        {t.language_name}
                      </span>
                      <span className="font-semibold text-xs sm:text-sm text-slate-900 dark:text-white truncate">
                        {t.author_name || t.name}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {t.name}
                    </p>
                  </div>

                  {isSelected && (
                    <span className="w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow shrink-0">
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
