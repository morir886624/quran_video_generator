'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Chapter, Verse, VideoConfig } from '@/types/quran';
import {
  createParticles,
  getCanvasDimensions,
  Particle,
  renderVideoFrame,
} from '@/lib/video-engine';
import { StitchedAudioPlayer } from '@/lib/audio-stitcher';
import { BACKGROUND_PRESETS } from '@/lib/constants';
import { fetchPersianTafsirSurah } from '@/lib/quran-api';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  Volume2,
  Volume1,
  VolumeX,
  Smartphone,
  Camera,
  Check,
  SlidersHorizontal,
  Heart,
  MessageCircle,
  Share2,
} from 'lucide-react';
import { useBackButton } from '@/lib/back-button';
import {
  updateBackgroundAudioSession,
  stopBackgroundAudioSession,
} from '@/lib/background-audio';
import {
  incrementEngagementMetric,
  buildShareableVerseUrl,
} from '@/lib/user-engagement';
import { useToast } from './ToastProvider';

export const TriangleIcon: React.FC<{ direction: 'down' | 'up'; className?: string }> = ({
  direction,
  className = 'w-3.5 h-3.5 fill-current',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    className={`${className} transition-transform duration-200 origin-center ${
      direction === 'up' ? 'rotate-180' : ''
    }`}
    aria-hidden="true"
  >
    <path d="M12 17.5a1.3 1.3 0 0 1-1.08-.58L3.42 6.92A1.25 1.25 0 0 1 4.5 5h15a1.25 1.25 0 0 1 1.08 1.92l-7.5 10a1.3 1.3 0 0 1-1.08.58z" />
  </svg>
);

interface VideoPreviewCanvasProps {
  verses: Verse[];
  audioUrls: string[];
  chapter: Chapter | null;
  config: VideoConfig;
  onChangeConfig?: (updates: Partial<VideoConfig>) => void;
  onActiveVerseChange?: (verse: Verse, index: number) => void;
  topBar?: React.ReactNode;
  quickStrip?: React.ReactNode;
  categoryTabs?: React.ReactNode;
  studioHeaderActions?: React.ReactNode;
  children?: React.ReactNode;
  isModalOpen?: boolean;
}

export const VideoPreviewCanvas: React.FC<VideoPreviewCanvasProps> = ({
  verses,
  audioUrls,
  chapter,
  config,
  onChangeConfig,
  onActiveVerseChange,
  topBar,
  quickStrip,
  categoryTabs,
  studioHeaderActions,
  children,
  isModalOpen = false,
}) => {
  const { showToast } = useToast();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const playerRef = useRef<StitchedAudioPlayer | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const animFrameIdRef = useRef<number | null>(null);
  const customMediaElRef = useRef<HTMLVideoElement | HTMLImageElement | null>(null);
  const hasActiveBackgroundSessionRef = useRef<boolean>(false);
  const videoIntervalRef = useRef<{ start: number; end: number | null }>({
    start: Math.max(0, config.customVideoStartTime ?? 0),
    end:
      typeof config.customVideoEndTime === 'number' && config.customVideoEndTime > 0
        ? config.customVideoEndTime
        : null,
  });

  useEffect(() => {
    const start = Math.max(0, config.customVideoStartTime ?? 0);
    const end =
      typeof config.customVideoEndTime === 'number' && config.customVideoEndTime > start
        ? config.customVideoEndTime
        : null;
    videoIntervalRef.current = { start, end };

    const el = customMediaElRef.current;
    if (el instanceof HTMLVideoElement && el.readyState >= 1) {
      const vidDur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : null;
      const effectiveEnd = end != null ? (vidDur ? Math.min(end, vidDur) : end) : vidDur;
      const effectiveStart =
        effectiveEnd != null ? Math.min(start, Math.max(0, effectiveEnd - 0.1)) : start;
      el.loop =
        effectiveStart <= 0 &&
        (effectiveEnd == null || (vidDur != null && effectiveEnd >= vidDur - 0.05));
      try {
        el.currentTime = effectiveStart;
      } catch {}
    }
  }, [config.customVideoStartTime, config.customVideoEndTime]);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isPageHidden, setIsPageHidden] = useState(false);
  const [mediaRevision, setMediaRevision] = useState(0);
  const [currentAyahIndex, setCurrentAyahIndex] = useState(0);
  const [verseProgress, setVerseProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(0);
  const [volume, setVolume] = useState(1.0);
  const [isMuted, setIsMuted] = useState(false);
  const playbackSpeed = config.playbackSpeed || 1.0;
  const [persianTafsirMap, setPersianTafsirMap] = useState<Record<number, string>>({});
  const [isToolsOpen, setIsToolsOpen] = useState(false);
  const [showSafeZones, setShowSafeZones] = useState(false);
  const [justSavedCard, setJustSavedCard] = useState(false);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleVis = () => setIsPageHidden(document.hidden);
    handleVis();
    document.addEventListener('visibilitychange', handleVis);
    return () => document.removeEventListener('visibilitychange', handleVis);
  }, []);

  useBackButton(isToolsOpen, () => setIsToolsOpen(false), 20);

  const currentStitchKey = `${audioUrls.join(',')}|${verses.map((v) => v.verse_key).join(',')}`;
  const currentVerse = verses[currentAyahIndex] || verses[0] || null;

  useEffect(() => {
    if (!chapter?.id || !config.showPersianTafsir) return;
    let isMounted = true;
    fetchPersianTafsirSurah(chapter.id, config.persianTafsirEdition)
      .then((map) => {
        if (isMounted) setPersianTafsirMap(map);
      })
      .catch((err) => console.error('Failed to load Persian tafsir for canvas:', err));
    return () => {
      isMounted = false;
    };
  }, [chapter?.id, config.showPersianTafsir, config.persianTafsirEdition]);

  useEffect(() => {
    const { width, height } = getCanvasDimensions(config.aspectRatio, 1080);
    particlesRef.current = createParticles(45, width, height);
  }, [config.aspectRatio, config.backgroundPreset]);

  useEffect(() => {
    if (config.backgroundPreset === 'api-image' && currentVerse?.image_url) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => setMediaRevision((r) => r + 1);
      img.src = `https:${currentVerse.image_url}`;
      customMediaElRef.current = img;
      return;
    }

    if (!config.customMediaUrl) {
      const preset = BACKGROUND_PRESETS.find((p) => p.id === config.backgroundPreset);
      if (preset?.imageUrl) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => setMediaRevision((r) => r + 1);
        img.src = preset.imageUrl;
        customMediaElRef.current = img;
      } else {
        customMediaElRef.current = null;
      }
      return;
    }

    if (config.customMediaType === 'video') {
      const vid = document.createElement('video');
      vid.src = config.customMediaUrl;
      vid.crossOrigin = 'anonymous';
      vid.muted = true;
      vid.playsInline = true;
      vid.preload = 'metadata';

      const enforceInterval = () => {
        const { start, end } = videoIntervalRef.current;
        const vidDur = Number.isFinite(vid.duration) && vid.duration > 0 ? vid.duration : null;
        const effectiveEnd =
          end != null && end > start ? (vidDur ? Math.min(end, vidDur) : end) : vidDur;
        const effectiveStart =
          effectiveEnd != null ? Math.min(start, Math.max(0, effectiveEnd - 0.1)) : start;

        vid.loop =
          effectiveStart <= 0 &&
          (effectiveEnd == null || (vidDur != null && effectiveEnd >= vidDur - 0.05));

        if (!vid.seeking) {
          if (
            (effectiveEnd != null && vid.currentTime >= effectiveEnd) ||
            vid.currentTime < effectiveStart - 0.05
          ) {
            vid.currentTime = effectiveStart;
          }
        }
      };

      const onLoadedMetadata = () => {
        const { start } = videoIntervalRef.current;
        try {
          vid.currentTime = start > 0 ? start : 0.01;
        } catch {}
        enforceInterval();
        setMediaRevision((r) => r + 1);
      };

      const onFrameReady = () => setMediaRevision((r) => r + 1);

      const onEnded = () => {
        const { start } = videoIntervalRef.current;
        try {
          vid.currentTime = start;
        } catch {}
        if (!vid.paused) vid.play().catch(() => {});
      };

      vid.addEventListener('loadedmetadata', onLoadedMetadata);
      vid.addEventListener('loadeddata', onFrameReady);
      vid.addEventListener('seeked', onFrameReady);
      vid.addEventListener('timeupdate', enforceInterval);
      vid.addEventListener('ended', onEnded);
      customMediaElRef.current = vid;

      return () => {
        vid.removeEventListener('loadedmetadata', onLoadedMetadata);
        vid.removeEventListener('loadeddata', onFrameReady);
        vid.removeEventListener('seeked', onFrameReady);
        vid.removeEventListener('timeupdate', enforceInterval);
        vid.removeEventListener('ended', onEnded);
        try {
          vid.pause();
          vid.removeAttribute('src');
          vid.load();
        } catch {}
        if (customMediaElRef.current === vid) {
          customMediaElRef.current = null;
        }
      };
    } else {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => setMediaRevision((r) => r + 1);
      img.src = config.customMediaUrl;
      customMediaElRef.current = img;
    }
  }, [config.customMediaUrl, config.customMediaType, config.backgroundPreset, currentVerse?.image_url]);

  useEffect(() => {
    const el = customMediaElRef.current;
    if (!(el instanceof HTMLVideoElement)) return;
    if (isPlaying && !isPageHidden && !isModalOpen) {
      el.play().catch(() => {});
    } else {
      try {
        el.pause();
      } catch {}
    }
  }, [isPlaying, isPageHidden, isModalOpen, mediaRevision]);

  useEffect(() => {
    if (currentVerse && onActiveVerseChange) {
      onActiveVerseChange(currentVerse, currentAyahIndex);
    }
  }, [currentVerse, currentAyahIndex, onActiveVerseChange]);

  useEffect(() => {
    if (isModalOpen && playerRef.current) {
      playerRef.current.pause();
      setIsPlaying(false);
    }
  }, [isModalOpen]);

  useEffect(() => {
    if (audioUrls.length === 0 || verses.length === 0) return;
    let isCancelled = false;

    if (!playerRef.current) {
      playerRef.current = new StitchedAudioPlayer();
    }
    const player = playerRef.current;
    player.setPlaybackRate(playbackSpeed);
    player.stop();
    setIsPlaying(false);
    setCurrentAyahIndex(0);
    setCurrentTime(0);
    setVerseProgress(0);

    const verseKeys = verses.map((v) => v.verse_key);
    player.setFallbackAudio(audioUrls, verseKeys);

    player.onTimeUpdate = (cur, total, activeIdx, vProg) => {
      if (!isCancelled) {
        setCurrentTime(cur);
        setTotalDuration(total);
        setCurrentAyahIndex(activeIdx);
        setVerseProgress(vProg);
      }
    };

    player.onEnded = () => {
      if (!isCancelled) {
        hasActiveBackgroundSessionRef.current = false;
        setIsPlaying(false);
        stopBackgroundAudioSession();
      }
    };

    return () => {
      isCancelled = true;
      if (playerRef.current) {
        playerRef.current.stop();
      }
      hasActiveBackgroundSessionRef.current = false;
      setIsPlaying(false);
      stopBackgroundAudioSession();
    };
  }, [audioUrls, verses, currentStitchKey]);

  useEffect(() => {
    return () => {
      hasActiveBackgroundSessionRef.current = false;
      stopBackgroundAudioSession();
      if (playerRef.current) {
        playerRef.current.destroy();
        playerRef.current = null;
      }
      if (animFrameIdRef.current) {
        cancelAnimationFrame(animFrameIdRef.current);
      }
    };
  }, []);

  const togglePlay = useCallback(async () => {
    if (!playerRef.current) return;
    const player = playerRef.current;
    if (isPlaying) {
      player.pause();
      setIsPlaying(false);
    } else {
      setIsPlaying(true);
      await player.play();
    }
  }, [isPlaying]);

  const handleNext = useCallback(() => {
    if (!playerRef.current) return;
    if (currentAyahIndex < verses.length - 1) {
      playerRef.current.seekToVerseIndex(currentAyahIndex + 1);
    } else {
      playerRef.current.seek(0);
    }
  }, [currentAyahIndex, verses.length]);

  const handlePrev = useCallback(() => {
    if (!playerRef.current) return;
    if (currentAyahIndex > 0) {
      playerRef.current.seekToVerseIndex(currentAyahIndex - 1);
    } else {
      playerRef.current.seek(0);
    }
  }, [currentAyahIndex]);

  useEffect(() => {
    if (isPlaying) {
      hasActiveBackgroundSessionRef.current = true;
    } else if (!hasActiveBackgroundSessionRef.current) {
      return;
    }
    const surahName = chapter?.name_simple ? `Surah ${chapter.name_simple}` : 'Quran Recitation';
    const ayahLabel = currentVerse ? `Ayah ${currentVerse.verse_number}` : '';
    updateBackgroundAudioSession({
      title: ayahLabel ? `${surahName} • ${ayahLabel}` : surahName,
      artist: 'Quran Video Studio',
      album: surahName,
      isPlaying,
      duration: totalDuration,
      position: currentTime,
      playbackSpeed,
      controls: {
        onPlay: () => {
          if (playerRef.current && !playerRef.current.getIsPlaying()) {
            setIsPlaying(true);
            playerRef.current.play();
          }
        },
        onPause: () => {
          if (playerRef.current && playerRef.current.getIsPlaying()) {
            playerRef.current.pause();
            setIsPlaying(false);
          }
        },
        onStop: () => {
          hasActiveBackgroundSessionRef.current = false;
          if (playerRef.current && playerRef.current.getIsPlaying()) {
            playerRef.current.pause();
          }
          setIsPlaying(false);
          stopBackgroundAudioSession();
        },
        onNext: handleNext,
        onPrev: handlePrev,
        onSeek: (seekSec: number) => {
          playerRef.current?.seek(seekSec);
        },
      },
    });
  }, [isPlaying, currentVerse, chapter?.name_simple, currentTime, totalDuration, playbackSpeed, handleNext, handlePrev]);

  const handleRestart = useCallback(() => {
    playerRef.current?.seek(0);
  }, []);

  const handleScrubberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!playerRef.current || totalDuration === 0) return;
    const seekTime = (parseFloat(e.target.value) / 100) * totalDuration;
    playerRef.current.seek(seekTime);
  };

  const handleToggleMute = useCallback(() => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (playerRef.current) {
      playerRef.current.setVolume(nextMuted ? 0 : volume);
    }
  }, [isMuted, volume]);

  const handleVolumeChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = parseFloat(e.target.value);
      setVolume(val);
      if (val > 0 && isMuted) setIsMuted(false);
      playerRef.current?.setVolume(val);
    },
    [isMuted]
  );

  useEffect(() => {
    if (playerRef.current) {
      playerRef.current.setPlaybackRate(playbackSpeed);
    }
    if (customMediaElRef.current instanceof HTMLVideoElement) {
      const vid = customMediaElRef.current;
      vid.preservesPitch = true;
      (vid as HTMLVideoElement & { webkitPreservesPitch?: boolean }).webkitPreservesPitch = true;
      (vid as HTMLVideoElement & { mozPreservesPitch?: boolean }).mozPreservesPitch = true;
      vid.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed]);

  const handleCycleSpeed = useCallback(() => {
    const speeds = [0.75, 1.0, 1.25, 1.5, 2.0];
    const nextIdx = (speeds.indexOf(playbackSpeed) + 1) % speeds.length;
    const nextSpeed = speeds[nextIdx];
    onChangeConfig?.({ playbackSpeed: nextSpeed });
  }, [playbackSpeed, onChangeConfig]);

  const handleCycleAspectRatio = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      const order: Array<VideoConfig['aspectRatio']> = ['9:16', '1:1', '16:9'];
      const idx = order.indexOf(config.aspectRatio);
      const nextRatio = order[(idx + 1) % order.length];
      onChangeConfig?.({ aspectRatio: nextRatio });
      showToast({
        message:
          nextRatio === '9:16'
            ? 'Format: 9:16 Reels, TikTok & Shorts'
            : nextRatio === '1:1'
            ? 'Format: 1:1 Square Feed Post'
            : 'Format: 16:9 YouTube Widescreen',
        type: 'info',
        duration: 2000,
      });
    },
    [config.aspectRatio, onChangeConfig, showToast]
  );

  // Desktop keyboard shortcuts: Space = Play/Pause, Left/Right = Prev/Next Ayah
  useEffect(() => {
    if (isModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isModalOpen, togglePlay, handleNext, handlePrev]);

  // 1-Tap Instant 1080p Ayah Quote Card (PNG) Snapshot + Native Share support
  const handleSaveInstantCard = (e: React.MouseEvent, preferShare = false) => {
    e.stopPropagation();
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      canvas.toBlob(async (blob) => {
        if (!blob) return;
        const surahSlug = (chapter?.name_simple || 'quran').toLowerCase().replace(/\s+/g, '-');
        const ayahNum = currentVerse?.verse_number || 1;
        const filename = `${surahSlug}-ayah-${ayahNum}-card.png`;

        if (preferShare && typeof navigator !== 'undefined' && navigator.share) {
          try {
            const file = new File([blob], filename, { type: 'image/png' });
            const shareUrl = buildShareableVerseUrl({
              surahId: chapter?.id || 1,
              startAyah: ayahNum,
              endAyah: ayahNum,
              tab: 'studio',
            });
            if (navigator.canShare && navigator.canShare({ files: [file] })) {
              await navigator.share({
                title: `Surah ${chapter?.name_simple || 'Quran'} • Ayah ${ayahNum}`,
                text: `Surah ${chapter?.name_simple || 'Quran'} (${chapter?.id || 1}:${ayahNum}) — Created with Quran Video Studio\n${shareUrl}`,
                files: [file],
              });
              incrementEngagementMetric('cardsSaved', 1);
              return;
            }
          } catch {
            // Fall through to instant download if share cancelled or unsupported
          }
        }

        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 3000);
        incrementEngagementMetric('cardsSaved', 1);
        setJustSavedCard(true);
        setTimeout(() => setJustSavedCard(false), 2000);
        showToast({
          message: `Saved HD Ayah Quote Card (${chapter?.name_simple || 'Surah'} : ${ayahNum})!`,
          type: 'success',
        });
      }, 'image/png');
    } catch {
      showToast({
        message: 'Could not export image card from custom media.',
        type: 'error',
      });
    }
  };

  // Main Canvas Render Loop
  useEffect(() => {
    if (isPageHidden) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width, height } = getCanvasDimensions(config.aspectRatio, 1080);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    const startTime = performance.now();

    const drawFrame = (timestamp: number, animateParticles: boolean) => {
      const live = isPlaying && playerRef.current ? playerRef.current.getProgress() : null;
      const frameVerseProgress = live ? live.verseProgress : verseProgress;
      const frameTotalProgress = live
        ? live.totalProgress
        : totalDuration > 0
        ? Math.min(currentTime / totalDuration, 1)
        : verseProgress;
      const activeVerseObj =
        live && verses[live.currentVerseIndex] ? verses[live.currentVerseIndex] : currentVerse;

      const activeMedia = customMediaElRef.current;
      if (
        activeMedia instanceof HTMLVideoElement &&
        activeMedia.readyState >= 1 &&
        !activeMedia.seeking
      ) {
        const { start, end } = videoIntervalRef.current;
        const vidDur =
          Number.isFinite(activeMedia.duration) && activeMedia.duration > 0
            ? activeMedia.duration
            : null;
        const effectiveEnd =
          end != null && end > start ? (vidDur ? Math.min(end, vidDur) : end) : vidDur;
        const effectiveStart =
          effectiveEnd != null ? Math.min(start, Math.max(0, effectiveEnd - 0.1)) : start;
        if (
          (effectiveEnd != null && activeMedia.currentTime >= effectiveEnd) ||
          activeMedia.currentTime < effectiveStart - 0.05
        ) {
          activeMedia.currentTime = effectiveStart;
        }
      }

      const activePersianText = activeVerseObj
        ? persianTafsirMap[activeVerseObj.verse_number] || activeVerseObj.persianTafsir
        : undefined;

      renderVideoFrame({
        ctx,
        width,
        height,
        config,
        chapter,
        currentVerse: activeVerseObj,
        verseProgress: frameVerseProgress,
        totalProgress: frameTotalProgress,
        particles: animateParticles ? particlesRef.current : [],
        time: animateParticles ? Math.max(0, timestamp - startTime) : 0,
        customMediaElement: customMediaElRef.current,
        persianTafsirText: activePersianText,
      });
    };

    const shouldAnimate = isPlaying && !isModalOpen && !isPageHidden;

    if (!shouldAnimate) {
      drawFrame(performance.now(), false);
      let cancelled = false;
      if (typeof document !== 'undefined' && document.fonts?.ready) {
        document.fonts.ready
          .then(() => {
            if (!cancelled) drawFrame(performance.now(), false);
          })
          .catch(() => {});
      }
      return () => {
        cancelled = true;
      };
    }

    const loop = (timestamp: number) => {
      drawFrame(timestamp, true);
      animFrameIdRef.current = requestAnimationFrame(loop);
    };

    animFrameIdRef.current = requestAnimationFrame(loop);

    return () => {
      if (animFrameIdRef.current) {
        cancelAnimationFrame(animFrameIdRef.current);
        animFrameIdRef.current = null;
      }
    };
  }, [
    config,
    chapter,
    verses,
    currentVerse,
    verseProgress,
    currentTime,
    totalDuration,
    persianTafsirMap,
    isPlaying,
    isPageHidden,
    isModalOpen,
    mediaRevision,
  ]);

  const formatSeconds = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className="w-full max-w-[420px] sm:max-w-xl lg:max-w-6xl mx-auto">
      {/* Desktop 2-Column Studio Grid | Mobile Single-Column Portrait Studio */}
      <div className="lg:grid lg:grid-cols-12 lg:gap-5 lg:items-start">
        {/* LEFT COLUMN (Mobile Full Frame): Preview Canvas + Audio Console */}
        <div className="lg:col-span-6 xl:col-span-6 rounded-3xl border border-slate-200 dark:border-slate-800/80 shadow-2xl shadow-slate-300/40 dark:shadow-black overflow-hidden flex flex-col relative bg-white dark:bg-[#0E1626] transition-all h-[calc(100dvh-4rem-env(safe-area-inset-bottom,0px)-4.5rem)] sm:h-[calc(100dvh-9rem-env(safe-area-inset-bottom,0px))] lg:h-[calc(100dvh-6.2rem)] lg:min-h-[600px] lg:max-h-[880px]">
          {/* Joint Top Bar */}
          <div className="shrink-0 z-20">{topBar}</div>

          {/* Video Canvas Container */}
          <div
            className="relative w-full flex-1 min-h-0 flex items-center justify-center overflow-hidden cursor-pointer bg-slate-950 group"
            onClick={togglePlay}
          >
            <canvas ref={canvasRef} className="w-full h-full object-contain" />

            {/* Top Floating Canvas Utility Pills (Format, Safe Zone & Instant PNG Quote Card) */}
            <div
              className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1.5"
              onClick={(e) => e.stopPropagation()}
            >
              {onChangeConfig && (
                <button
                  type="button"
                  onClick={handleCycleAspectRatio}
                  title="Switch video aspect ratio (9:16 Reels / 1:1 Square / 16:9 YouTube)"
                  className="px-2 py-1 rounded-full text-[10px] font-mono font-extrabold backdrop-blur-md bg-black/55 hover:bg-black/75 text-white/90 border border-white/15 transition-all active:scale-95 cursor-pointer"
                >
                  {config.aspectRatio}
                </button>
              )}

              {config.aspectRatio === '9:16' && (
                <button
                  type="button"
                  onClick={() => setShowSafeZones((prev) => !prev)}
                  title="Preview TikTok / Reels / Shorts UI safe zones"
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold backdrop-blur-md border transition-all cursor-pointer ${
                    showSafeZones
                      ? 'bg-emerald-500/90 text-white border-emerald-400 shadow-md'
                      : 'bg-black/55 hover:bg-black/75 text-white/85 border-white/15'
                  }`}
                >
                  <Smartphone className="w-3 h-3" />
                  <span className="hidden sm:inline">Safe Zone</span>
                </button>
              )}

              <button
                type="button"
                onClick={(e) => handleSaveInstantCard(e, false)}
                title="Save instant 1080p Ayah Quote Card (PNG) for Stories & Status"
                className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold backdrop-blur-md border transition-all cursor-pointer ${
                  justSavedCard
                    ? 'bg-emerald-500 text-white border-emerald-400 shadow-md'
                    : 'bg-black/55 hover:bg-black/75 text-white/90 border-white/15'
                }`}
              >
                {justSavedCard ? (
                  <>
                    <Check className="w-3 h-3 stroke-[3]" />
                    <span>Saved!</span>
                  </>
                ) : (
                  <>
                    <Camera className="w-3 h-3 text-amber-300" />
                    <span>Card</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={(e) => handleSaveInstantCard(e, true)}
                title="Share Ayah Quote Card directly to WhatsApp, Stories & Apps"
                className="p-1.5 rounded-full backdrop-blur-md bg-black/55 hover:bg-emerald-600/90 text-white/90 border border-white/15 transition-all active:scale-95 cursor-pointer"
                aria-label="Share Ayah Quote Card"
              >
                <Share2 className="w-3 h-3" />
              </button>
            </div>

            {/* Active Ayah Counter Pill (Bottom Left so it never collides with top utility pills on mobile) */}
            {verses.length > 1 && (
              <div className="absolute bottom-10 lg:bottom-3 left-2.5 z-20 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-[10px] font-mono font-bold text-white/90 pointer-events-none">
                Ayah {currentVerse?.verse_number || 1} ({currentAyahIndex + 1}/{verses.length})
              </div>
            )}

            {/* Subtle Tap-to-Preview Pill (Bottom-centered so it NEVER obscures Arabic calligraphy) */}
            {!isPlaying && (
              <div className="absolute bottom-9 lg:bottom-4 inset-x-0 flex justify-center pointer-events-none z-10">
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/55 group-hover:bg-emerald-600/90 backdrop-blur-md border border-white/20 text-white text-[11px] font-bold shadow-lg transition-all duration-200 group-hover:scale-105">
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Tap to Preview</span>
                </div>
              </div>
            )}

            {/* 9:16 TikTok / Reels / Shorts Safe-Zone Guide Overlay (Preview-only, never exported!) */}
            {showSafeZones && config.aspectRatio === '9:16' && (
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center z-10">
                <div className="relative h-full aspect-[9/16] max-w-full border border-dashed border-emerald-400/50">
                  {/* Top platform header danger zone */}
                  <div className="absolute top-0 inset-x-0 h-[11%] bg-rose-500/10 border-b border-dashed border-rose-400/40 flex items-center justify-center">
                    <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-rose-200/90 bg-black/50 px-2 py-0.5 rounded">
                      Reels / TikTok Top Bar
                    </span>
                  </div>
                  {/* Right-side social action icons zone */}
                  <div className="absolute right-1.5 bottom-[20%] flex flex-col items-center gap-3 opacity-70">
                    <div className="w-7 h-7 rounded-full bg-white/20 border border-white/30 flex items-center justify-center text-white">
                      <Heart className="w-3.5 h-3.5" />
                    </div>
                    <div className="w-7 h-7 rounded-full bg-white/20 border border-white/30 flex items-center justify-center text-white">
                      <MessageCircle className="w-3.5 h-3.5" />
                    </div>
                    <div className="w-7 h-7 rounded-full bg-white/20 border border-white/30 flex items-center justify-center text-white">
                      <Share2 className="w-3.5 h-3.5" />
                    </div>
                  </div>
                  {/* Bottom caption & audio marquee zone */}
                  <div className="absolute bottom-0 inset-x-0 h-[18%] bg-rose-500/10 border-t border-dashed border-rose-400/40 flex flex-col justify-end p-2.5">
                    <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-rose-200/90 bg-black/50 px-2 py-0.5 rounded w-fit">
                      Caption &amp; Hashtags Overlay Zone
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Mobile Open/Close Customize Drawer Handle (Hidden on lg+ since right panel is always open!) */}
          <div
            className={`lg:hidden relative w-full flex justify-end -mb-px z-30 pointer-events-none transition-all duration-200 ease-in-out shrink-0 ${
              isToolsOpen ? '-mt-8' : '-mt-8'
            }`}
          >
            <button
              type="button"
              onClick={() => setIsToolsOpen(!isToolsOpen)}
              className={`pointer-events-auto relative flex items-center gap-1.5 px-3.5 py-1.5 rounded-tab-top text-xs font-bold transition-all shadow-md border active:scale-95 cursor-pointer ${
                isToolsOpen
                  ? 'bg-white/95 dark:bg-[#0E1626]/95 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200/90 dark:border-slate-700/90 border-b-0'
                  : 'bg-emerald-500 hover:bg-emerald-600 text-white dark:text-slate-950 border-emerald-400 border-b-0 shadow-emerald-500/20'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{isToolsOpen ? 'Hide Style Tools' : 'Customize Style'}</span>
              <TriangleIcon
                direction={isToolsOpen ? 'down' : 'up'}
                className="w-2.5 h-2.5 fill-current"
              />
            </button>
          </div>

          {/* Docked Audio Console & Mobile Drawer */}
          <div
            className={`shrink-0 bg-white/95 dark:bg-[#0E1626]/95 backdrop-blur-md border-t border-slate-200/90 dark:border-slate-800/80 px-3.5 sm:px-5 pt-2.5 pb-3 flex flex-col gap-2 z-20 transition-all duration-300 ease-in-out ${
              isToolsOpen ? 'shadow-[0_-12px_30px_rgba(0,0,0,0.3)]' : ''
            }`}
          >
            {/* Mobile Quick Strip when drawer is closed (1-tap templates & voice!) */}
            {!isToolsOpen && quickStrip && (
              <div className="lg:hidden pb-1 border-b border-slate-100 dark:border-slate-800/70">
                {quickStrip}
              </div>
            )}

            {/* Mobile Expanded Drawer Tools */}
            {isToolsOpen && studioHeaderActions && (
              <div className="lg:hidden flex items-center justify-between gap-2 pb-1">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  Style Controls
                </span>
                {studioHeaderActions}
              </div>
            )}
            {isToolsOpen && categoryTabs && (
              <div className="lg:hidden shrink-0 border-b border-slate-200/80 dark:border-slate-800/80 pb-1.5">
                {categoryTabs}
              </div>
            )}

            {isToolsOpen && (
              <div className="lg:hidden flex flex-col gap-2.5 max-h-[250px] sm:max-h-[290px] overflow-y-auto no-scrollbar animate-in fade-in slide-in-from-bottom-2 duration-200">
                {children}
              </div>
            )}

            {/* Audio Scrubber & Transport Controls */}
            <div
              className={`space-y-2 transition-colors ${
                isToolsOpen ? 'lg:pt-0 pt-2 lg:border-t-0 border-t border-slate-200/80 dark:border-slate-800/80' : ''
              }`}
            >
              <div className="flex items-center gap-2.5 px-0.5">
                <span className="text-[11px] font-mono font-medium text-slate-500 dark:text-slate-400 min-w-[28px] tabular-nums">
                  {formatSeconds(currentTime)}
                </span>
                <div className="relative flex-1 flex items-center">
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="0.1"
                    value={totalDuration > 0 ? (currentTime / totalDuration) * 100 : 0}
                    onChange={handleScrubberChange}
                    className="w-full accent-emerald-500 dark:accent-emerald-400 bg-slate-200 dark:bg-slate-800 h-1.5 rounded-full cursor-pointer transition-colors"
                    title="Seek position"
                  />
                </div>
                <span className="text-[11px] font-mono font-medium text-slate-500 dark:text-slate-400 min-w-[28px] text-right tabular-nums">
                  {formatSeconds(totalDuration)}
                </span>
              </div>

              <div className="flex items-center justify-between px-1 sm:px-2">
                <div className="flex items-center gap-1 sm:gap-2 flex-1 justify-start">
                  <button
                    onClick={handleCycleSpeed}
                    className="min-w-[40px] px-2 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700/80 text-[11px] font-bold font-mono text-slate-700 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 border border-slate-200/60 dark:border-slate-700/60 active:scale-95 transition-all cursor-pointer"
                    title="Cycle playback speed"
                  >
                    {playbackSpeed % 1 === 0 ? `${playbackSpeed.toFixed(1)}x` : `${playbackSpeed}x`}
                  </button>

                  <button
                    onClick={handleRestart}
                    className="p-1.5 sm:p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60 active:scale-95 transition-all cursor-pointer"
                    title="Restart recitation"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>

                  <button
                    onClick={handlePrev}
                    disabled={currentAyahIndex === 0}
                    className="p-1.5 sm:p-2 rounded-xl text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60 disabled:opacity-25 disabled:pointer-events-none active:scale-95 transition-all cursor-pointer"
                    title="Previous Ayah"
                  >
                    <SkipBack className="w-4 h-4 fill-current" />
                  </button>
                </div>

                <div className="flex items-center justify-center shrink-0 px-2">
                  <button
                    onClick={togglePlay}
                    className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-emerald-500 dark:bg-emerald-400 hover:bg-emerald-600 dark:hover:bg-emerald-300 text-white dark:text-slate-950 flex items-center justify-center shadow-lg shadow-emerald-500/25 active:scale-95 transition-all cursor-pointer"
                    title={isPlaying ? 'Pause' : 'Play'}
                  >
                    {isPlaying ? (
                      <Pause className="w-5 h-5 fill-current" />
                    ) : (
                      <Play className="w-5 h-5 fill-current ml-0.5" />
                    )}
                  </button>
                </div>

                <div className="flex items-center gap-1 sm:gap-1.5 flex-1 justify-end">
                  <button
                    onClick={handleNext}
                    disabled={currentAyahIndex >= verses.length - 1}
                    className="p-1.5 sm:p-2 rounded-xl text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60 disabled:opacity-25 disabled:pointer-events-none active:scale-95 transition-all cursor-pointer"
                    title="Next Ayah"
                  >
                    <SkipForward className="w-4 h-4 fill-current" />
                  </button>

                  <button
                    onClick={handleToggleMute}
                    className="p-1.5 sm:p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                    title={isMuted || volume === 0 ? 'Unmute' : 'Mute'}
                  >
                    {isMuted || volume === 0 ? (
                      <VolumeX className="w-4 h-4 text-rose-500 dark:text-rose-400" />
                    ) : volume < 0.5 ? (
                      <Volume1 className="w-4 h-4" />
                    ) : (
                      <Volume2 className="w-4 h-4" />
                    )}
                  </button>

                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={isMuted ? 0 : volume}
                    onChange={handleVolumeChange}
                    className="hidden sm:block w-14 accent-emerald-500 dark:accent-emerald-400 bg-slate-200 dark:bg-slate-800 h-1 rounded-full cursor-pointer"
                    title="Volume"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (Always Visible on Desktop lg+): Full Studio Customization Workspace */}
        <div className="hidden lg:flex lg:col-span-6 xl:col-span-6 rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0E1626] shadow-xl p-5 flex-col gap-4 lg:h-[calc(100dvh-6.2rem)] lg:min-h-[600px] lg:max-h-[880px]">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                Studio Design &amp; Audio Controls
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Pick a 1-tap template or fine-tune backdrop, subtitles, colors &amp; branding
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {studioHeaderActions}
              <span className="hidden xl:inline-flex items-center gap-1 text-[10px] font-mono text-slate-400 bg-slate-100 dark:bg-slate-800/80 px-2.5 py-1 rounded-lg border border-slate-200/70 dark:border-slate-700/60 whitespace-nowrap shrink-0">
                Space: Play • ←/→: Ayah
              </span>
            </div>
          </div>

          {categoryTabs && (
            <div className="shrink-0 border-b border-slate-200/80 dark:border-slate-800/80 pb-2">
              {categoryTabs}
            </div>
          )}

          <div className="flex-1 overflow-y-auto pr-1 space-y-3 custom-scrollbar">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
};
