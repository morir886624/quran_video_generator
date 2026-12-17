'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Chapter, Verse, VideoConfig } from '@/types/quran';
import { DEFAULT_VIDEO_CONFIG } from '@/lib/constants';
import { cleanTranslationText } from '@/lib/quran-api';
import { renderVideoFrame, getCanvasDimensions } from '@/lib/video-engine';
import {
  buildShareableVerseUrl,
  incrementEngagementMetric,
  VIRAL_STUDIO_TEMPLATES,
} from '@/lib/user-engagement';
import { useBackButton } from '@/lib/back-button';
import { useToast } from './ToastProvider';
import {
  X,
  Share2,
  Download,
  Copy,
  Link2,
  Check,
  Video,
  Sparkles,
  Smartphone,
  Square,
  Heart,
} from 'lucide-react';

interface VerseShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  chapter: Chapter;
  verse: Verse | null;
  onMakeReel?: (verseNumber: number, templateId?: string) => void;
}

const CARD_THEMES = VIRAL_STUDIO_TEMPLATES.slice(0, 5);

export const VerseShareModal: React.FC<VerseShareModalProps> = ({
  isOpen,
  onClose,
  chapter,
  verse,
  onMakeReel,
}) => {
  const { showToast } = useToast();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(CARD_THEMES[0].id);
  const [aspectRatio, setAspectRatio] = useState<'9:16' | '1:1'>('1:1');
  const [copiedText, setCopiedText] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [savedCard, setSavedCard] = useState(false);

  useBackButton(isOpen, onClose, 30);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const activeTemplate =
    CARD_THEMES.find((t) => t.id === selectedTemplateId) || CARD_THEMES[0];

  // Render live high-resolution quote card preview on canvas
  useEffect(() => {
    if (!isOpen || !verse || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width, height } = getCanvasDimensions(aspectRatio, 1080);
    canvas.width = width;
    canvas.height = height;

    const cardConfig: VideoConfig = {
      ...DEFAULT_VIDEO_CONFIG,
      ...activeTemplate.configUpdates,
      aspectRatio,
      showProgressBar: false,
      showWatermark: true,
      watermarkText: 'Quran Video Studio',
      wordHighlight: false,
      textMotion: false,
      arabicFontSize: aspectRatio === '1:1' ? 42 : 46,
      translationFontSize: aspectRatio === '1:1' ? 22 : 24,
      surahTitleFontSize: 34,
      badgeFontSize: 22,
    };

    const draw = () => {
      renderVideoFrame({
        ctx,
        width,
        height,
        config: cardConfig,
        chapter,
        currentVerse: verse,
        verseProgress: 0,
        totalProgress: 0,
        particles: [],
        time: 0,
      });
    };

    draw();
    let cancelled = false;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) draw();
      }).catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, [isOpen, verse, chapter, activeTemplate, aspectRatio]);

  if (!isOpen || !verse) return null;

  const shareUrl = buildShareableVerseUrl({
    surahId: chapter.id,
    startAyah: verse.verse_number,
    endAyah: verse.verse_number,
    tab: 'reader',
    templateId: activeTemplate.id,
  });

  const cleanArabic = cleanTranslationText(verse.text_uthmani);
  const cleanTrans = cleanTranslationText(verse.translations?.[0]?.text || '');
  const formattedText = `${cleanArabic}\n\n"${cleanTrans}"\n— Surah ${chapter.name_simple} (${verse.verse_key})\n✨ ${shareUrl}`;

  const exportCardBlob = (): Promise<Blob | null> => {
    return new Promise((resolve) => {
      const canvas = canvasRef.current;
      if (!canvas) {
        resolve(null);
        return;
      }
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    });
  };

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  };

  const filename = `${chapter.name_simple.toLowerCase().replace(/\s+/g, '-')}-ayah-${verse.verse_number}-card.png`;

  const handleSaveCard = async () => {
    const blob = await exportCardBlob();
    if (!blob) {
      showToast({ message: 'Could not generate quote card', type: 'error' });
      return;
    }
    triggerDownload(blob, filename);
    incrementEngagementMetric('cardsSaved', 1);
    setSavedCard(true);
    setTimeout(() => setSavedCard(false), 2000);
    showToast({
      message: `Saved HD Quote Card (${chapter.name_simple} ${verse.verse_key})`,
      type: 'success',
    });
  };

  const handleShareCard = async () => {
    const blob = await exportCardBlob();
    if (blob && typeof navigator !== 'undefined' && navigator.share) {
      try {
        const file = new File([blob], filename, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: `Surah ${chapter.name_simple} • Ayah ${verse.verse_key}`,
            text: formattedText,
            files: [file],
          });
          incrementEngagementMetric('cardsSaved', 1);
          onClose();
          return;
        }
        await navigator.share({
          title: `Surah ${chapter.name_simple} • Ayah ${verse.verse_key}`,
          text: formattedText,
          url: shareUrl,
        });
        onClose();
        return;
      } catch {
        // User cancelled or file share unsupported — fall through gently
      }
    }
    if (blob) {
      triggerDownload(blob, filename);
      incrementEngagementMetric('cardsSaved', 1);
      showToast({
        message: 'Card saved! Ready to post on WhatsApp, Stories & Reels.',
        type: 'success',
      });
    }
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(formattedText);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2000);
      showToast({ message: 'Verse & share link copied!', type: 'success' });
    } catch {
      showToast({ message: 'Could not copy verse text', type: 'error' });
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
      showToast({ message: 'Direct Ayah link copied!', type: 'success' });
    } catch {
      showToast({ message: 'Could not copy link', type: 'error' });
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Share Surah ${chapter.name_simple} Ayah ${verse.verse_number}`}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/20 shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">
                Share Ayah Quote Card
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate flex items-center gap-1">
                <Heart className="w-3 h-3 text-rose-500 fill-rose-500 shrink-0" />
                <span>
                  Surah {chapter.name_simple} ({verse.verse_key}) • Sadaqah Jariyah
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share sheet"
            className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 custom-scrollbar">
          {/* Live HD Card Preview */}
          <div className="flex flex-col items-center gap-2.5">
            <div
              className={`relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700/80 shadow-xl bg-slate-950 transition-all ${
                aspectRatio === '9:16'
                  ? 'w-[180px] sm:w-[200px] aspect-[9/16]'
                  : 'w-[240px] sm:w-[260px] aspect-square'
              }`}
            >
              <canvas ref={canvasRef} className="w-full h-full object-contain" />
            </div>

            {/* Format + Theme Swatch Strip */}
            <div className="w-full flex items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                {CARD_THEMES.map((tpl) => {
                  const isSel = tpl.id === selectedTemplateId;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setSelectedTemplateId(tpl.id)}
                      title={tpl.name}
                      style={{ background: tpl.previewGradient }}
                      className={`w-8 h-8 rounded-full border-2 flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                        isSel
                          ? 'border-emerald-500 scale-110 ring-2 ring-emerald-500/30'
                          : 'border-slate-300 dark:border-slate-700 opacity-80 hover:opacity-100'
                      }`}
                    >
                      {isSel ? (
                        <Check className="w-3.5 h-3.5 text-white stroke-[3]" />
                      ) : (
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: tpl.accentDot }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="inline-flex rounded-xl p-0.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0">
                <button
                  type="button"
                  onClick={() => setAspectRatio('1:1')}
                  className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[10.5px] font-bold transition-all cursor-pointer ${
                    aspectRatio === '1:1'
                      ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Square className="w-3 h-3" />
                  <span>Post</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAspectRatio('9:16')}
                  className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[10.5px] font-bold transition-all cursor-pointer ${
                    aspectRatio === '9:16'
                      ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Smartphone className="w-3 h-3" />
                  <span>Story</span>
                </button>
              </div>
            </div>
          </div>

          {/* Primary Share & Download Row */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleShareCard}
              className="flex items-center justify-center gap-1.5 py-3 px-4 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs sm:text-sm shadow-md shadow-emerald-600/20 active:scale-[0.98] transition-all cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              <span>Share Card</span>
            </button>

            <button
              type="button"
              onClick={handleSaveCard}
              className="flex items-center justify-center gap-1.5 py-3 px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-900 dark:text-white font-bold text-xs sm:text-sm border border-slate-200 dark:border-slate-700 active:scale-[0.98] transition-all cursor-pointer"
            >
              {savedCard ? (
                <>
                  <Check className="w-4 h-4 text-emerald-500" />
                  <span>Saved PNG!</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Save PNG</span>
                </>
              )}
            </button>
          </div>

          {/* Secondary Row: Copy Text, Copy Link, Animate as Reel */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={handleCopyText}
              className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/70 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-200 text-[11px] font-bold transition-colors cursor-pointer"
            >
              {copiedText ? (
                <Check className="w-4 h-4 text-emerald-500" />
              ) : (
                <Copy className="w-4 h-4 text-slate-500 dark:text-slate-400" />
              )}
              <span>{copiedText ? 'Copied!' : 'Copy Text'}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyLink}
              className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/70 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-200 text-[11px] font-bold transition-colors cursor-pointer"
            >
              {copiedLink ? (
                <Check className="w-4 h-4 text-emerald-500" />
              ) : (
                <Link2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              )}
              <span>{copiedLink ? 'Copied!' : 'Copy Link'}</span>
            </button>

            {onMakeReel ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onMakeReel(verse.verse_number, activeTemplate.id);
                }}
                className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/50 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold transition-colors cursor-pointer"
              >
                <Video className="w-4 h-4" />
                <span>Make Reel</span>
              </button>
            ) : (
              <div />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
