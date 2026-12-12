'use client';

import React, { useState, useEffect } from 'react';
import { fetchAyahTafsirText } from '@/lib/quran-api';
import { AVAILABLE_TAFSIRS } from '@/lib/constants';
import { TafsirEditionId } from '@/types/quran';
import { BookOpen, X, Copy, Check, Loader2 } from 'lucide-react';

interface TafsirModalProps {
  isOpen: boolean;
  onClose: () => void;
  verseKey: string | null;
  verseTextArabic?: string;
}

export const TafsirModal: React.FC<TafsirModalProps> = ({
  isOpen,
  onClose,
  verseKey,
  verseTextArabic,
}) => {
  const [selectedSource, setSelectedSource] = useState<TafsirEditionId>('ibn-kathir');
  const [tafsirData, setTafsirData] = useState<{ text: string; resourceName: string } | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const activeEdition =
    AVAILABLE_TAFSIRS.find((t) => t.id === selectedSource) || AVAILABLE_TAFSIRS[0];

  const currentKey = isOpen && verseKey ? `${verseKey}_${selectedSource}` : null;
  const isLoading = currentKey !== null && loadedKey !== currentKey;

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !verseKey) return;

    const requestKey = `${verseKey}_${selectedSource}`;
    let isMounted = true;
    const editionMeta =
      AVAILABLE_TAFSIRS.find((t) => t.id === selectedSource) || AVAILABLE_TAFSIRS[0];

    fetchAyahTafsirText(verseKey, selectedSource)
      .then((text) => {
        if (isMounted) {
          setTafsirData({
            text: text || `No commentary available for Ayah ${verseKey} in ${editionMeta.name}.`,
            resourceName: editionMeta.name,
          });
          setLoadedKey(requestKey);
        }
      })
      .catch((err) => {
        if (isMounted) {
          console.error('Error fetching tafsir:', err);
          setTafsirData({
            text: 'Unable to load Tafsir. Please check your network connection.',
            resourceName: editionMeta.name,
          });
          setLoadedKey(requestKey);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, verseKey, selectedSource]);

  if (!isOpen || !verseKey) return null;

  const handleCopy = () => {
    if (!tafsirData) return;
    const plainText = tafsirData.text.replace(/<[^>]+>/g, '').trim();
    navigator.clipboard.writeText(`${tafsirData.resourceName} — Ayah ${verseKey}:\n\n${plainText}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const isRtl = activeEdition.direction === 'rtl';
  const isPersian =
    selectedSource === 'persian-mokhtasar' || selectedSource === 'fr-tafsir-as-saadi';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700/90 rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[88vh] overflow-hidden transition-colors"
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center border border-amber-500/20 shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white truncate">
                {tafsirData?.resourceName || activeEdition.name}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Ayah {verseKey} • {activeEdition.language} Commentary
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {tafsirData && !isLoading && (
              <button
                onClick={handleCopy}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 transition-colors border border-slate-200 dark:border-transparent cursor-pointer"
                title="Copy Tafsir"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            )}

            <button
              onClick={onClose}
              aria-label="Close Tafsir modal"
              className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* All 5 Tafsir Edition Selector Tabs */}
        <div className="flex items-center gap-1.5 px-4 py-2.5 bg-slate-50 dark:bg-slate-900/90 border-b border-slate-200 dark:border-slate-800/80 overflow-x-auto no-scrollbar">
          {AVAILABLE_TAFSIRS.map((ed) => {
            const isActive = selectedSource === ed.id;
            return (
              <button
                key={ed.id}
                type="button"
                onClick={() => setSelectedSource(ed.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap border cursor-pointer ${
                  isActive
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                    : 'bg-white dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-500/40'
                }`}
              >
                {ed.language}: {ed.name.split('(')[0].trim()}
              </button>
            );
          })}
        </div>

        {/* Verse Arabic pill in header if available */}
        {verseTextArabic && (
          <div
            dir="rtl"
            className="px-6 py-3 bg-emerald-50/40 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800/80 text-right font-quran text-xl sm:text-2xl text-emerald-950 dark:text-amber-200/95 leading-loose"
          >
            {verseTextArabic}
          </div>
        )}

        {/* Content Area */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-4 custom-scrollbar">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-14 gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-emerald-600 dark:text-emerald-400" />
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Loading {activeEdition.name}...
              </span>
            </div>
          ) : (
            <p
              className={`max-w-none text-slate-700 dark:text-slate-200 leading-loose whitespace-pre-line select-text ${
                isRtl
                  ? isPersian
                    ? 'font-persian text-right text-[15px] sm:text-base'
                    : 'font-quran text-right text-xl'
                  : 'font-sans text-left text-sm sm:text-[15px]'
              }`}
              dir={isRtl ? 'rtl' : 'ltr'}
            >
              {tafsirData?.text || ''}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
