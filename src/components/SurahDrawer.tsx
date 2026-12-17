'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { Chapter } from '@/types/quran';
import {
  formatShortDateLabel,
  getLocalDateKey,
  getOrCreateDailySuggestions,
  resolveSafeEndAyah,
} from '@/lib/daily-suggestions';
import {
  BookmarkedAyah,
  LastReadPosition,
  MOOD_COLLECTIONS,
  JUZ_START_INDEX,
  getContextualSpiritualPrompt,
} from '@/lib/user-engagement';
import { searchQuranVerses, QuranSearchHit } from '@/lib/quran-api';
import {
  Search,
  X,
  Sparkles,
  BookOpen,
  Bookmark,
  ArrowRight,
  Clock,
  Trash2,
  Heart,
  Loader2,
  Video,
  Compass,
} from 'lucide-react';

interface SurahDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  chapters: Chapter[];
  currentChapterId: number;
  onSelectChapter: (chapterId: number, startAyah?: number, endAyah?: number) => void;
  onCreateReelFromPassage?: (
    chapterId: number,
    startAyah: number,
    endAyah: number,
    templateId?: string
  ) => void;
  bookmarks?: BookmarkedAyah[];
  onRemoveBookmark?: (verseKey: string) => void;
  lastRead?: LastReadPosition | null;
}

type FilterTab = 'all' | 'moods' | 'bookmarks' | 'juz' | 'juz-amma' | 'makkah' | 'madinah';

const FAMOUS_ALIASES: Array<{
  keywords: string[];
  title: string;
  subtitle: string;
  surahId: number;
  startAyah: number;
  endAyah: number;
}> = [
  {
    keywords: ['kursi', 'throne', '2:255', 'ayat al kursi', 'ayatul kursi'],
    title: 'Ayat Al-Kursi (2:255)',
    subtitle: 'Surah Al-Baqarah • Verse of the Throne',
    surahId: 2,
    startAyah: 255,
    endAyah: 255,
  },
  {
    keywords: ['amanar rasul', 'last two', '2:285', '2:286'],
    title: 'Last 2 Ayahs of Al-Baqarah (2:285–286)',
    subtitle: 'Surah Al-Baqarah • Nightly protection',
    surahId: 2,
    startAyah: 285,
    endAyah: 286,
  },
  {
    keywords: ['kahf', 'cave', 'friday', 'jumuah'],
    title: 'Surah Al-Kahf Opening (18:1–10)',
    subtitle: 'Friday Sunnah recitation',
    surahId: 18,
    startAyah: 1,
    endAyah: 10,
  },
  {
    keywords: ['mulk', 'sovereignty', 'sleep', 'night'],
    title: 'Surah Al-Mulk Opening (67:1–5)',
    subtitle: 'Evening protection before sleep',
    surahId: 67,
    startAyah: 1,
    endAyah: 5,
  },
  {
    keywords: ['yasin', 'ya-sin', 'ya sin', 'heart'],
    title: 'Surah Ya-Sin Opening (36:1–12)',
    subtitle: 'Heart of the Quran',
    surahId: 36,
    startAyah: 1,
    endAyah: 12,
  },
  {
    keywords: ['rahman', 'beneficent', 'mercy'],
    title: 'Surah Ar-Rahman (55:1–13)',
    subtitle: 'The Most Compassionate',
    surahId: 55,
    startAyah: 1,
    endAyah: 13,
  },
  {
    keywords: ['light', 'nur', '24:35'],
    title: 'Ayat An-Nur — Verse of Light (24:35)',
    subtitle: 'Surah An-Nur • Parable of Divine Light',
    surahId: 24,
    startAyah: 35,
    endAyah: 35,
  },
];

export const SurahDrawer: React.FC<SurahDrawerProps> = ({
  isOpen,
  onClose,
  chapters,
  currentChapterId,
  onSelectChapter,
  onCreateReelFromPassage,
  bookmarks = [],
  onRemoveBookmark,
  lastRead,
}) => {
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterTab>('all');
  const [dateKey, setDateKey] = useState<string | null>(null);
  const [verseHits, setVerseHits] = useState<QuranSearchHit[]>([]);
  const [isSearchingVerses, setIsSearchingVerses] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    const syncDateKey = () => {
      const current = getLocalDateKey();
      setDateKey((prev) => (prev === current ? prev : current));
    };
    syncDateKey();
  }, [isOpen]);

  const shouldSearchVerses = useMemo(() => {
    const q = search.trim();
    const isDirectRef = /^\d{1,3}\s*[:.]\s*\d{1,3}/.test(q);
    return isOpen && q.length >= 3 && !isDirectRef && !/^\d+$/.test(q);
  }, [search, isOpen]);

  // Debounced full-text Quran verse search via Quran.com API
  useEffect(() => {
    if (!shouldSearchVerses) return;
    const q = search.trim();
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setIsSearchingVerses(true);
      searchQuranVerses(q, controller.signal)
        .then((hits) => {
          if (!controller.signal.aborted) {
            setVerseHits(hits);
            setIsSearchingVerses(false);
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setVerseHits([]);
            setIsSearchingVerses(false);
          }
        });
    }, 360);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, shouldSearchVerses]);

  const dailySuggestions = useMemo(() => {
    if (!dateKey) return [];
    return getOrCreateDailySuggestions(chapters, dateKey).suggestions;
  }, [dateKey, chapters]);

  const contextualPrompt = useMemo(() => getContextualSpiritualPrompt(), []);

  // Parse direct verse references such as "2:255" or "18:1-10"
  const parsedVerseJump = useMemo(() => {
    const trimmed = search.trim();
    const match = trimmed.match(/^(\d{1,3})\s*[:.]\s*(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?$/);
    if (!match) return null;
    const surahId = parseInt(match[1], 10);
    if (surahId < 1 || surahId > 114) return null;
    const chap = chapters.find((c) => c.id === surahId);
    const maxV = chap?.verses_count || 286;
    const rawStart = Math.max(1, Math.min(parseInt(match[2], 10), maxV));
    const rawEnd = match[3]
      ? Math.max(rawStart, Math.min(parseInt(match[3], 10), maxV))
      : rawStart;
    return {
      surahId,
      chapterName: chap?.name_simple || `Surah #${surahId}`,
      startAyah: rawStart,
      endAyah: rawEnd,
    };
  }, [search, chapters]);

  const matchedFamousPassages = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q.length < 2) return [];
    return FAMOUS_ALIASES.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.keywords.some((k) => k.includes(q) || q.includes(k))
    );
  }, [search]);

  const filteredChapters = useMemo(() => {
    let base = chapters;
    if (activeFilter === 'juz-amma') {
      base = chapters.filter((c) => c.id >= 78);
    } else if (activeFilter === 'makkah') {
      base = chapters.filter((c) => c.revelation_place?.toLowerCase() === 'makkah');
    } else if (activeFilter === 'madinah') {
      base = chapters.filter((c) => c.revelation_place?.toLowerCase() === 'madinah');
    }

    if (!search.trim()) return base;
    const q = search.toLowerCase().trim();
    return base.filter(
      (c) =>
        c.id.toString() === q ||
        c.name_simple.toLowerCase().includes(q) ||
        c.name_simple.toLowerCase().replace(/['-]/g, '').includes(q.replace(/['-]/g, '')) ||
        c.name_arabic.includes(q) ||
        c.translated_name.name.toLowerCase().includes(q)
    );
  }, [chapters, search, activeFilter]);

  useEffect(() => {
    if (isOpen && activeFilter === 'all' && !search.trim()) {
      const timer = setTimeout(() => {
        const el = document.getElementById(`surah-drawer-item-${currentChapterId}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [isOpen, currentChapterId, activeFilter, search]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Discover Surahs and Passages"
      className="fixed inset-0 z-50 flex flex-col justify-end sm:justify-center bg-black/70 backdrop-blur-sm transition-opacity"
    >
      <div className="absolute inset-0" onClick={onClose} />

      <div className="relative w-full sm:max-w-xl sm:mx-auto bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700/80 rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[88vh] flex flex-col overflow-hidden animate-in slide-in-from-bottom duration-200 transition-colors">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <div>
              <h3 className="font-bold text-base sm:text-lg text-slate-900 dark:text-white leading-tight">
                Discover Surahs &amp; Passages
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Search any Surah, Ayah (2:255), mood, or English/Arabic phrase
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

        {/* Search Input */}
        <div className="px-4 pt-3 pb-2.5 bg-white dark:bg-[#0F172A]">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Try '2:255', 'with hardship', 'Ayat Al-Kursi', 'Mulk'..."
              value={search}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return;
                if (parsedVerseJump) {
                  onSelectChapter(
                    parsedVerseJump.surahId,
                    parsedVerseJump.startAyah,
                    parsedVerseJump.endAyah
                  );
                  onClose();
                } else if (matchedFamousPassages.length > 0) {
                  const fp = matchedFamousPassages[0];
                  onSelectChapter(fp.surahId, fp.startAyah, fp.endAyah);
                  onClose();
                } else if (filteredChapters.length > 0 && search.trim()) {
                  const ch = filteredChapters[0];
                  const safeEnd = resolveSafeEndAyah(
                    ch.id,
                    1,
                    Math.min(ch.verses_count, 5),
                    ch.verses_count
                  );
                  onSelectChapter(ch.id, 1, safeEnd);
                  onClose();
                } else if (verseHits.length > 0) {
                  const hit = verseHits[0];
                  const safeEnd = resolveSafeEndAyah(
                    hit.surahId,
                    hit.ayahNumber,
                    hit.ayahNumber
                  );
                  onSelectChapter(hit.surahId, hit.ayahNumber, safeEnd);
                  onClose();
                }
              }}
              onChange={(e) => {
                setSearch(e.target.value);
                if (
                  (activeFilter === 'bookmarks' || activeFilter === 'moods' || activeFilter === 'juz') &&
                  e.target.value.trim()
                ) {
                  setActiveFilter('all');
                }
              }}
              className="w-full pl-10 pr-9 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/80 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Filter Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto sm:flex-wrap no-scrollbar pt-2.5">
            {(
              [
                { id: 'all', label: 'All (114)' },
                { id: 'moods', label: 'By Mood', isMood: true },
                {
                  id: 'bookmarks',
                  label: `Saved (${bookmarks.length})`,
                  isBookmark: true,
                },
                { id: 'juz', label: '30 Juz', isJuz: true },
                { id: 'juz-amma', label: "Juz 'Amma" },
                { id: 'makkah', label: 'Meccan' },
                { id: 'madinah', label: 'Medinan' },
              ] as const
            ).map((tab) => {
              const isActive = activeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveFilter(tab.id)}
                  className={`flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition-all cursor-pointer ${
                    isActive
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                      : 'bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700/70 hover:border-emerald-500/40'
                  }`}
                >
                  {'isMood' in tab && tab.isMood && (
                    <Heart className="w-3 h-3 fill-current" />
                  )}
                  {'isBookmark' in tab && tab.isBookmark && (
                    <Bookmark className="w-3 h-3 fill-current" />
                  )}
                  {'isJuz' in tab && tab.isJuz && (
                    <Compass className="w-3 h-3" />
                  )}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Contextual Spotlight + Daily Suggestions (Shown when not typing search and not on Bookmarks tab) */}
        {!search.trim() && activeFilter === 'all' && (
          <div className="px-4 py-2.5 border-y border-slate-200 dark:border-slate-800/70 bg-slate-50/80 dark:bg-slate-900/40 space-y-2.5">
            {/* Contextual Card + Last Read Row */}
            <div className={`grid gap-2 ${lastRead ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
              <button
                onClick={() => {
                  onSelectChapter(
                    contextualPrompt.surahId,
                    contextualPrompt.startAyah,
                    contextualPrompt.endAyah
                  );
                  onClose();
                }}
                className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-gradient-to-r from-emerald-500/10 to-teal-500/10 dark:from-emerald-950/60 dark:to-teal-950/40 border border-emerald-500/30 text-left hover:border-emerald-500 transition-all active:scale-[0.99] cursor-pointer"
              >
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                    <Sparkles className="w-3 h-3 text-amber-500" />
                    {contextualPrompt.badge}
                  </span>
                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {contextualPrompt.title}
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              </button>

              {lastRead && (
                <button
                  onClick={() => {
                    const safeEnd = resolveSafeEndAyah(
                      lastRead.chapterId,
                      lastRead.verseNumber,
                      lastRead.verseNumber + 4
                    );
                    onSelectChapter(lastRead.chapterId, lastRead.verseNumber, safeEnd);
                    onClose();
                  }}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/70 text-left hover:border-emerald-500/50 transition-all active:scale-[0.99] cursor-pointer"
                >
                  <div className="min-w-0">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      <Clock className="w-3 h-3 text-emerald-500" />
                      Continue Last Read
                    </span>
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {lastRead.chapterName} • Ayah {lastRead.verseNumber}
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              )}
            </div>

            {/* Daily Popular Passages Pills */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  <span>Today&apos;s Curated Passages</span>
                </span>
                {dateKey && (
                  <span className="text-[10px] font-medium text-slate-400">
                    {formatShortDateLabel(dateKey)}
                  </span>
                )}
              </div>
              <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                {dailySuggestions.map((preset) => (
                  <button
                    key={`${preset.surahId}-${preset.startAyah}-${preset.endAyah}`}
                    onClick={() => {
                      onSelectChapter(preset.surahId, preset.startAyah, preset.endAyah);
                      onClose();
                    }}
                    className="whitespace-nowrap px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 border border-slate-200 dark:border-slate-700/60 hover:border-emerald-500/50 text-slate-700 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-300 transition-all active:scale-95 shadow-2xs cursor-pointer"
                  >
                    {preset.title}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Main Scrollable Area */}
        <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
          {/* Direct Verse Reference Jump Card (e.g. "2:255" or "18:1-10") */}
          {parsedVerseJump && (
            <button
              onClick={() => {
                onSelectChapter(
                  parsedVerseJump.surahId,
                  parsedVerseJump.startAyah,
                  parsedVerseJump.endAyah
                );
                onClose();
              }}
              className="w-full flex items-center justify-between p-3.5 mb-2 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white shadow-md transition-all active:scale-[0.99] cursor-pointer text-left"
            >
              <div>
                <div className="text-[10px] uppercase tracking-wider font-extrabold text-emerald-100">
                  Direct Verse Jump
                </div>
                <div className="text-sm font-extrabold">
                  {parsedVerseJump.chapterName} •{' '}
                  {parsedVerseJump.startAyah === parsedVerseJump.endAyah
                    ? `Ayah ${parsedVerseJump.startAyah}`
                    : `Ayahs ${parsedVerseJump.startAyah}–${parsedVerseJump.endAyah}`}
                </div>
              </div>
              <ArrowRight className="w-5 h-5" />
            </button>
          )}

          {/* Famous Passage Matches */}
          {matchedFamousPassages.map((fp) => (
            <button
              key={`${fp.surahId}-${fp.startAyah}`}
              onClick={() => {
                onSelectChapter(fp.surahId, fp.startAyah, fp.endAyah);
                onClose();
              }}
              className="w-full flex items-center justify-between p-3 mb-1.5 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-300/60 dark:border-amber-800/50 text-left hover:border-amber-500 transition-all cursor-pointer"
            >
              <div>
                <div className="text-xs font-extrabold text-slate-900 dark:text-amber-100 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span>{fp.title}</span>
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                  {fp.subtitle}
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            </button>
          ))}

          {/* Live Full-Text Verse Search Hits (from Quran.com API) */}
          {shouldSearchVerses && (isSearchingVerses || verseHits.length > 0) && (
            <div className="mb-3 space-y-1.5">
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3" />
                  <span>Matching Verses in Quran</span>
                </span>
                {isSearchingVerses && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-500" />
                )}
              </div>
              {verseHits.slice(0, 5).map((hit) => {
                const chap = chapters.find((c) => c.id === hit.surahId);
                return (
                  <button
                    key={hit.verseKey}
                    type="button"
                    onClick={() => {
                      const safeEnd = resolveSafeEndAyah(
                        hit.surahId,
                        hit.ayahNumber,
                        hit.ayahNumber
                      );
                      onSelectChapter(hit.surahId, hit.ayahNumber, safeEnd);
                      onClose();
                    }}
                    className="w-full p-3 rounded-2xl bg-emerald-50/60 hover:bg-emerald-50 dark:bg-emerald-950/30 dark:hover:bg-emerald-950/50 border border-emerald-500/25 text-left transition-all cursor-pointer space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300">
                        {chap?.name_simple || `Surah #${hit.surahId}`} • {hit.verseKey}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    </div>
                    {hit.arabicText && (
                      <div
                        dir="rtl"
                        className="font-quran text-right text-base sm:text-lg text-slate-900 dark:text-amber-100 leading-relaxed line-clamp-2"
                      >
                        {hit.arabicText}
                      </div>
                    )}
                    {hit.translationText && (
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2 leading-snug">
                        {hit.translationText}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Mood / Life-Moment Curated Collections Tab */}
          {activeFilter === 'moods' ? (
            <div className="space-y-2">
              <p className="text-[11px] text-slate-500 dark:text-slate-400 px-1">
                What does your heart need today? Tap to read or launch straight into a matching Reel.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {MOOD_COLLECTIONS.map((mood) => (
                  <div
                    key={mood.id}
                    onClick={() => {
                      onSelectChapter(mood.surahId, mood.startAyah, mood.endAyah);
                      onClose();
                    }}
                    className="p-3.5 rounded-2xl bg-slate-50 hover:bg-emerald-50/60 dark:bg-slate-900/80 dark:hover:bg-slate-800/80 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/40 cursor-pointer transition-all flex flex-col justify-between gap-2"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                          <span>{mood.emoji}</span>
                          <span>{mood.label}</span>
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                          {mood.surahName}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                        {mood.tagline}
                      </p>
                    </div>
                    {onCreateReelFromPassage && (
                      <div className="flex items-center justify-between pt-1 border-t border-slate-200/60 dark:border-slate-800">
                        <span className="text-[10px] font-semibold text-slate-400">
                          Tap card to open
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onCreateReelFromPassage(
                              mood.surahId,
                              mood.startAyah,
                              mood.endAyah,
                              mood.suggestedTemplateId
                            );
                            onClose();
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold shadow-xs transition-all active:scale-95 cursor-pointer"
                        >
                          <Video className="w-3 h-3" />
                          <span>Make Reel</span>
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : activeFilter === 'juz' ? (
            /* 30 Juz Quick Index */
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {JUZ_START_INDEX.map((j) => (
                <button
                  key={j.juz}
                  type="button"
                  onClick={() => {
                    const chap = chapters.find((c) => c.id === j.surahId);
                    const maxV = chap?.verses_count || j.ayah + 4;
                    const safeEnd = resolveSafeEndAyah(
                      j.surahId,
                      j.ayah,
                      Math.min(maxV, j.ayah + 4),
                      maxV
                    );
                    onSelectChapter(j.surahId, j.ayah, safeEnd);
                    onClose();
                  }}
                  className="p-3 rounded-2xl bg-slate-50 hover:bg-emerald-50/60 dark:bg-slate-900/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/40 text-left transition-all active:scale-[0.98] cursor-pointer"
                >
                  <div className="text-xs font-extrabold text-emerald-700 dark:text-emerald-400">
                    Juz {j.juz}
                  </div>
                  <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate mt-0.5">
                    {j.label}
                  </div>
                </button>
              ))}
            </div>
          ) : activeFilter === 'bookmarks' ? (
            bookmarks.length === 0 ? (
              <div className="py-12 px-4 text-center space-y-2">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                  <Bookmark className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  No Saved Ayahs Yet
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
                  Tap the bookmark icon on any verse in the Reader to save your favorite passages for quick reading or video creation.
                </p>
              </div>
            ) : (
              bookmarks.map((bm) => (
                <div
                  key={bm.verseKey}
                  onClick={() => {
                    const safeEnd = resolveSafeEndAyah(
                      bm.chapterId,
                      bm.verseNumber,
                      bm.verseNumber
                    );
                    onSelectChapter(bm.chapterId, bm.verseNumber, safeEnd);
                    onClose();
                  }}
                  className="p-3.5 rounded-2xl bg-slate-50 hover:bg-emerald-50/50 dark:bg-slate-900/80 dark:hover:bg-slate-800/80 border border-slate-200 dark:border-slate-800 cursor-pointer transition-all space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                      <Bookmark className="w-3.5 h-3.5 fill-current" />
                      <span>
                        Surah {bm.chapterName} • Ayah {bm.verseNumber}
                      </span>
                    </span>
                    <div className="flex items-center gap-1">
                      {onCreateReelFromPassage && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            const safeEnd = resolveSafeEndAyah(
                              bm.chapterId,
                              bm.verseNumber,
                              bm.verseNumber
                            );
                            onCreateReelFromPassage(bm.chapterId, bm.verseNumber, safeEnd);
                            onClose();
                          }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold cursor-pointer"
                          title="Create Reel from this Ayah"
                        >
                          <Video className="w-3 h-3" />
                          <span>Reel</span>
                        </button>
                      )}
                      {onRemoveBookmark && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRemoveBookmark(bm.verseKey);
                          }}
                          className="p-1 rounded-lg text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                          title="Remove bookmark"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div
                    dir="rtl"
                    className="font-quran text-right text-lg text-slate-900 dark:text-amber-100 line-clamp-1"
                  >
                    {bm.arabicSnippet}
                  </div>
                  {bm.translationSnippet && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                      {bm.translationSnippet}
                    </p>
                  )}
                </div>
              ))
            )
          ) : (
            /* Chapters List */
            <div className="divide-y divide-slate-100 dark:divide-slate-800/50">
              {filteredChapters.length === 0 ? (
                verseHits.length === 0 && !isSearchingVerses ? (
                  <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                    No Surahs matched &ldquo;{search}&rdquo;. Try a Surah name or verse like{' '}
                    <span className="font-mono font-bold">2:255</span>.
                  </div>
                ) : null
              ) : (
                filteredChapters.map((chapter) => {
                  const isSelected = chapter.id === currentChapterId;
                  return (
                    <button
                      key={chapter.id}
                      id={`surah-drawer-item-${chapter.id}`}
                      onClick={() => {
                        const safeEnd = resolveSafeEndAyah(
                          chapter.id,
                          1,
                          Math.min(chapter.verses_count, 5),
                          chapter.verses_count
                        );
                        onSelectChapter(chapter.id, 1, safeEnd);
                        onClose();
                      }}
                      className={`w-full flex items-center justify-between p-3 rounded-xl text-left transition-all active:scale-[0.99] cursor-pointer ${
                        isSelected
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-500/40 text-emerald-900 dark:text-emerald-200'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs ${
                            isSelected
                              ? 'bg-emerald-500 text-white shadow-md shadow-emerald-900/30'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700/70'
                          }`}
                        >
                          {chapter.id}
                        </div>
                        <div>
                          <div className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                            <span>{chapter.name_simple}</span>
                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 uppercase font-semibold">
                              {chapter.revelation_place}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {chapter.translated_name.name} • {chapter.verses_count} ayahs
                          </div>
                        </div>
                      </div>

                      <div className="font-quran text-2xl text-emerald-950 dark:text-amber-200/90 pr-1">
                        {chapter.name_arabic}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
