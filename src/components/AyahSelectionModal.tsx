'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { Chapter, Verse } from '@/types/quran';
import {
  isAyahEndingWithWaqfLa,
  resolveSafeEndAyah,
} from '@/lib/daily-suggestions';
import {
  X,
  Check,
  Video,
  Clock,
  AlertTriangle,
  Sparkles,
  BookOpen,
  ArrowRight,
} from 'lucide-react';

interface AyahSelectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  chapter: Chapter | null;
  verses: Verse[];
  selectedVerseKeys: Set<string>;
  onToggleVerse?: (verseKey: string) => void;
  onSelectRange: (start: number, end: number) => void;
  onSelectAllVerses: () => void;
  onClearVerses: () => void;
  onOpenSurahDrawer?: () => void;
}

export const AyahSelectionModal: React.FC<AyahSelectionModalProps> = ({
  isOpen,
  onClose,
  chapter,
  verses,
  selectedVerseKeys,
  onSelectRange,
  onSelectAllVerses,
  onOpenSurahDrawer,
}) => {
  // Derive current start and end ayah from selectedVerseKeys
  const selectedBounds = useMemo(() => {
    const nums = Array.from(selectedVerseKeys)
      .map((k) => parseInt(k.split(':')[1], 10))
      .filter((n) => !Number.isNaN(n))
      .sort((a, b) => a - b);
    if (nums.length === 0) {
      return { start: 1, end: Math.min(chapter?.verses_count || 5, 5) };
    }
    return { start: nums[0], end: nums[nums.length - 1] };
  }, [selectedVerseKeys, chapter?.verses_count]);

  const [rangeStart, setRangeStart] = useState<number>(selectedBounds.start);
  const [rangeEnd, setRangeEnd] = useState<number>(selectedBounds.end);
  const [anchorAyah, setAnchorAyah] = useState<number | null>(null);
  const [prevBoundsKey, setPrevBoundsKey] = useState<string>(
    `${isOpen}-${selectedBounds.start}-${selectedBounds.end}`
  );

  const currentBoundsKey = `${isOpen}-${selectedBounds.start}-${selectedBounds.end}`;
  if (currentBoundsKey !== prevBoundsKey) {
    setPrevBoundsKey(currentBoundsKey);
    setRangeStart(selectedBounds.start);
    setRangeEnd(selectedBounds.end);
    if (!isOpen) setAnchorAyah(null);
  }

  const estimatedSeconds = useMemo(() => {
    const chosen = verses.filter((v) => selectedVerseKeys.has(v.verse_key));
    if (chosen.length === 0) return 0;
    return chosen.reduce(
      (sum, v) => sum + Math.max(3, Math.round((v.text_uthmani?.length || 45) * 0.12)),
      0
    );
  }, [verses, selectedVerseKeys]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !chapter) return null;

  const activeStart = selectedBounds.start;
  const activeEnd = selectedBounds.end;
  const endsWithWaqfLa = isAyahEndingWithWaqfLa(chapter.id, activeEnd);
  const suggestedSafeEnd = endsWithWaqfLa
    ? resolveSafeEndAyah(chapter.id, activeStart, activeEnd, chapter.verses_count)
    : activeEnd;

  const applyClampedRange = (s: number, e: number) => {
    const maxV = chapter.verses_count;
    const clampedA = Math.max(1, Math.min(s, maxV));
    const clampedB = Math.max(1, Math.min(e, maxV));
    const start = Math.min(clampedA, clampedB);
    const end = Math.max(clampedA, clampedB);
    setRangeStart(start);
    setRangeEnd(end);
    onSelectRange(start, end);
  };

  // Effortless 2-tap range selection on grid:
  // 1st tap sets a single ayah (and remembers it as anchor);
  // 2nd tap spans a clean contiguous range from anchor -> tapped ayah!
  const handleGridTap = (ayahNum: number) => {
    if (anchorAyah === null) {
      setAnchorAyah(ayahNum);
      applyClampedRange(ayahNum, ayahNum);
    } else if (anchorAyah === ayahNum) {
      setAnchorAyah(null);
      applyClampedRange(ayahNum, ayahNum);
    } else {
      const s = Math.min(anchorAyah, ayahNum);
      const e = Math.max(anchorAyah, ayahNum);
      setAnchorAyah(null);
      applyClampedRange(s, e);
    }
  };

  const applyLengthPreset = (count: number) => {
    setAnchorAyah(null);
    const start = activeStart || 1;
    const rawEnd = Math.min(chapter.verses_count, start + count - 1);
    const safeEnd =
      count > 1
        ? resolveSafeEndAyah(chapter.id, start, rawEnd, chapter.verses_count)
        : rawEnd;
    applyClampedRange(start, safeEnd);
  };

  const formatDurationHint = (sec: number) => {
    if (sec <= 0) return '';
    if (sec < 60) return `~${sec}s`;
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `~${m}m ${s}s`;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Select Passage for Video"
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200"
    >
      <div className="absolute inset-0 bg-slate-900/65 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full sm:max-w-md bg-white dark:bg-[#0B1120] sm:rounded-3xl rounded-t-3xl shadow-2xl flex flex-col max-h-[88vh] sm:max-h-[90vh] overflow-hidden border border-slate-200/60 dark:border-slate-800/70 animate-in slide-in-from-bottom-8 sm:slide-in-from-bottom-4 duration-300">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/60 dark:bg-slate-900/40">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shrink-0">
              <Video className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-white leading-tight">
                Select Passage for Video
              </h2>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 truncate">
                  Surah {chapter.name_simple} ({chapter.verses_count} ayahs)
                </span>
                {onOpenSurahDrawer && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenSurahDrawer();
                    }}
                    className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-0.5 shrink-0 cursor-pointer"
                  >
                    <BookOpen className="w-3 h-3" />
                    <span>Change Surah</span>
                  </button>
                )}
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 custom-scrollbar">
          {/* Live Summary & Duration Pill */}
          <div className="flex items-center justify-between p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-500/25">
            <div>
              <div className="text-xs font-extrabold text-emerald-800 dark:text-emerald-200">
                {activeStart === activeEnd
                  ? `Ayah ${activeStart} (1 Ayah)`
                  : `Ayahs ${activeStart} – ${activeEnd} (${selectedVerseKeys.size} Ayahs)`}
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                <Clock className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                <span>
                  Est. {formatDurationHint(estimatedSeconds)} •{' '}
                  {estimatedSeconds <= 60
                    ? 'Ideal for Reels, TikTok & Shorts'
                    : 'Long-form recitation'}
                </span>
              </div>
            </div>
          </div>

          {/* Scholarly Waqf "لا" Meaning Completion Guard */}
          {endsWithWaqfLa && suggestedSafeEnd > activeEnd && (
            <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300/70 dark:border-amber-800/60 flex items-center justify-between gap-2.5 animate-in fade-in">
              <div className="flex items-start gap-2 min-w-0">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="text-[11px] text-amber-900 dark:text-amber-200 leading-snug">
                  <strong>Ayah {activeEnd}</strong> ends with a continuation mark (لا). Extend to{' '}
                  <strong>Ayah {suggestedSafeEnd}</strong> for complete meaning.
                </div>
              </div>
              <button
                type="button"
                onClick={() => applyClampedRange(activeStart, suggestedSafeEnd)}
                className="px-2.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold shrink-0 flex items-center gap-1 shadow-2xs cursor-pointer"
              >
                <span>Fix</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          )}

          {/* 1-Tap Reel Length Presets */}
          <section className="space-y-2">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>1-Tap Length Presets (from Ayah {activeStart})</span>
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              <button
                type="button"
                onClick={() => applyLengthPreset(1)}
                className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                  selectedVerseKeys.size === 1
                    ? 'bg-emerald-500 text-white border-emerald-500 shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-500/40'
                }`}
              >
                1 Ayah
              </button>
              <button
                type="button"
                onClick={() => applyLengthPreset(3)}
                className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                  selectedVerseKeys.size === 3
                    ? 'bg-emerald-500 text-white border-emerald-500 shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-500/40'
                }`}
              >
                3 Ayahs
              </button>
              <button
                type="button"
                onClick={() => applyLengthPreset(5)}
                className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                  selectedVerseKeys.size === 5
                    ? 'bg-emerald-500 text-white border-emerald-500 shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-500/40'
                }`}
              >
                5 Ayahs
              </button>
              <button
                type="button"
                onClick={() => {
                  setAnchorAyah(null);
                  setRangeStart(1);
                  setRangeEnd(chapter.verses_count);
                  onSelectAllVerses();
                }}
                className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                  selectedVerseKeys.size === chapter.verses_count
                    ? 'bg-emerald-500 text-white border-emerald-500 shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-500/40'
                }`}
              >
                Full Surah
              </button>
            </div>
          </section>

          {/* Exact From / To Range Inputs */}
          <section className="space-y-2">
            <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Exact Range
            </h3>
            <div className="flex items-center gap-2 p-1.5 bg-slate-100 dark:bg-slate-800/50 rounded-xl border border-slate-200/80 dark:border-slate-700/50">
              <div className="flex-1 flex items-center bg-white dark:bg-[#0E1626] rounded-lg border border-slate-200/60 dark:border-slate-700/60 overflow-hidden focus-within:ring-2 focus-within:ring-emerald-500/20">
                <span className="pl-2.5 text-[11px] font-semibold text-slate-400 select-none">
                  From
                </span>
                <input
                  type="number"
                  min={1}
                  max={chapter.verses_count}
                  value={rangeStart}
                  onChange={(e) => setRangeStart(Number(e.target.value))}
                  className="w-full bg-transparent px-2 py-2 text-sm font-bold text-slate-900 dark:text-white focus:outline-none"
                />
              </div>
              <div className="flex-1 flex items-center bg-white dark:bg-[#0E1626] rounded-lg border border-slate-200/60 dark:border-slate-700/60 overflow-hidden focus-within:ring-2 focus-within:ring-emerald-500/20">
                <span className="pl-2.5 text-[11px] font-semibold text-slate-400 select-none">
                  To
                </span>
                <input
                  type="number"
                  min={1}
                  max={chapter.verses_count}
                  value={rangeEnd}
                  onChange={(e) => setRangeEnd(Number(e.target.value))}
                  className="w-full bg-transparent px-2 py-2 text-sm font-bold text-slate-900 dark:text-white focus:outline-none"
                />
              </div>
              <button
                onClick={() => {
                  setAnchorAyah(null);
                  applyClampedRange(rangeStart, rangeEnd);
                }}
                className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold transition-all shadow-sm active:scale-95 cursor-pointer"
              >
                Apply
              </button>
            </div>
          </section>

          {/* Effortless 2-Tap Ayah Grid */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300">
                {anchorAyah !== null
                  ? `Tap ending Ayah (starting from Ayah ${anchorAyah})...`
                  : 'Tap an Ayah to start, tap another to select range'}
              </h3>
              {anchorAyah !== null && (
                <button
                  type="button"
                  onClick={() => setAnchorAyah(null)}
                  className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  Keep Single
                </button>
              )}
            </div>

            <div className="grid grid-cols-6 gap-1.5 max-h-48 overflow-y-auto pr-1 custom-scrollbar">
              {verses.map((v) => {
                const isSelected = selectedVerseKeys.has(v.verse_key);
                const isAnchor = anchorAyah === v.verse_number;
                return (
                  <button
                    key={v.verse_key}
                    onClick={() => handleGridTap(v.verse_number)}
                    className={`relative flex items-center justify-center py-2 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                      isAnchor
                        ? 'bg-amber-500 border-amber-500 text-white ring-2 ring-amber-400/50 scale-105'
                        : isSelected
                        ? 'bg-emerald-500 border-emerald-500 text-white shadow-xs'
                        : 'bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/40 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {v.verse_number}
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Sticky Footer */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800/80 bg-white dark:bg-[#0B1120]">
          <button
            onClick={onClose}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-sm font-bold shadow-md transition-all active:scale-[0.98] cursor-pointer"
          >
            <span>Use {selectedVerseKeys.size === 1 ? 'This Ayah' : `These ${selectedVerseKeys.size} Ayahs`}</span>
            <Check className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
