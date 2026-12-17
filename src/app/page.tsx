'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { useBackButton, dispatchBackButton } from '@/lib/back-button';
import { OfflineBanner } from '@/components/OfflineBanner';
import { PermissionPrompt } from '@/components/PermissionPrompt';
import { requestAppPermissions } from '@/lib/permissions';
import { Chapter, Reciter, Verse, VideoConfig } from '@/types/quran';
import { DEFAULT_VIDEO_CONFIG, POPULAR_RECITERS, getReciterAyahUrl } from '@/lib/constants';
import { fetchAudioFiles, fetchChapters, fetchVerses } from '@/lib/quran-api';
import { QuranNavbar } from '@/components/QuranNavbar';
import { ReaderView } from '@/components/ReaderView';
import { VideoStudio } from '@/components/VideoStudio';
import { AyahSelectionModal } from '@/components/AyahSelectionModal';
import { CreationsView } from '@/components/CreationsView';
import { ResumeBanner } from '@/components/ResumeBanner';
import { SurahDrawer } from '@/components/SurahDrawer';
import { BottomTabBar } from '@/components/BottomTabBar';
import { ReciterModal } from '@/components/ReciterModal';
import { SettingsView } from '@/components/SettingsView';
import { TafsirModal } from '@/components/TafsirModal';
import { SurahInfoModal } from '@/components/SurahInfoModal';
import { TranslationSelectorModal } from '@/components/TranslationSelectorModal';
import {
  ProjectDraft,
  getActiveSession,
  saveActiveSession,
  clearActiveSession,
  getStorageUsageSummary,
} from '@/lib/storage-db';
import {
  UserPreferences,
  DEFAULT_USER_PREFERENCES,
  loadUserPreferences,
  saveUserPreferences,
  resetUserPreferences,
} from '@/lib/preferences';
import {
  loadSavedVideoConfig,
  saveVideoConfig,
  clearSavedVideoConfig,
} from '@/lib/video-config-storage';
import { OnboardingFlow, OnboardingSetupSelection } from '@/components/OnboardingFlow';
import {
  BookmarkedAyah,
  LastReadPosition,
  UserEngagementStats,
  VIRAL_STUDIO_TEMPLATES,
  loadBookmarks,
  toggleBookmarkAyah,
  saveBookmarks,
  loadLastRead,
  loadAndTouchDailyStreak,
} from '@/lib/user-engagement';
import {
  getOrCreateDailySuggestions,
  resolveSafeEndAyah,
} from '@/lib/daily-suggestions';
import { cleanTranslationText } from '@/lib/quran-api';
import { Loader2 } from 'lucide-react';
import { useToast } from '@/components/ToastProvider';
import { stopBackgroundAudioSession } from '@/lib/background-audio';

export default function Home() {
  const { showToast } = useToast();
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [currentChapterId, setCurrentChapterId] = useState<number>(1);
  const [currentChapter, setCurrentChapter] = useState<Chapter | null>(null);
  const [verses, setVerses] = useState<Verse[]>([]);
  const [selectedVerseKeys, setSelectedVerseKeys] = useState<Set<string>>(
    new Set(['1:1', '1:2', '1:3', '1:4', '1:5', '1:6', '1:7'])
  );

  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_USER_PREFERENCES);
  const [currentReciter, setCurrentReciter] = useState<Reciter>(POPULAR_RECITERS[0]);
  const [chapterAudioMap, setChapterAudioMap] = useState<Record<string, string>>({});
  const [videoConfig, setVideoConfig] = useState<VideoConfig>(DEFAULT_VIDEO_CONFIG);

  const [selectedTranslationId, setSelectedTranslationId] = useState<number>(20);
  const [selectedTranslationName, setSelectedTranslationName] = useState<string>('Saheeh International');

  // Modals & Navigation
  const [activeTab, setActiveTab] = useState<'reader' | 'studio' | 'creations' | 'settings'>('studio');
  const [resumeCandidate, setResumeCandidate] = useState<ProjectDraft | null>(null);
  const [creationsCount, setCreationsCount] = useState<number>(0);
  const [isSurahDrawerOpen, setIsSurahDrawerOpen] = useState<boolean>(false);
  const [isRecitersModalOpen, setIsRecitersModalOpen] = useState<boolean>(false);
  const [isTafsirOpen, setIsTafsirOpen] = useState<boolean>(false);
  const [activeTafsirVerseKey, setActiveTafsirVerseKey] = useState<string | null>(null);
  const [activeTafsirArabic, setActiveTafsirArabic] = useState<string>('');
  const [isSurahInfoOpen, setIsSurahInfoOpen] = useState<boolean>(false);
  const [isTranslationModalOpen, setIsTranslationModalOpen] = useState<boolean>(false);
  const [isAyahSelectionOpen, setIsAyahSelectionOpen] = useState<boolean>(false);
  const [theme, setTheme] = useState<'dark' | 'light'>('light');
  const [showOnboarding, setShowOnboarding] = useState<boolean>(false);
  const [bookmarks, setBookmarks] = useState<BookmarkedAyah[]>([]);
  const [lastRead, setLastRead] = useState<LastReadPosition | null>(null);
  const [engagementStats, setEngagementStats] = useState<UserEngagementStats | undefined>(undefined);
  const [jumpTarget, setJumpTarget] = useState<{ verseKey: string; nonce: number } | null>(null);
  const inspireCursorRef = useRef<number>(0);
  const selectedVerseKeysRef = useRef<Set<string>>(selectedVerseKeys);
  useEffect(() => {
    selectedVerseKeysRef.current = selectedVerseKeys;
  }, [selectedVerseKeys]);

  // Native exit confirmation toast state
  const [showExitToast, setShowExitToast] = useState<boolean>(false);
  const lastBackPressRef = useRef<number>(0);

  // Wire hardware back button for all root modals & drawers
  useBackButton(showOnboarding, () => setShowOnboarding(false), 30);
  useBackButton(isSurahDrawerOpen, () => setIsSurahDrawerOpen(false), 20);
  useBackButton(isRecitersModalOpen, () => setIsRecitersModalOpen(false), 20);
  useBackButton(isTafsirOpen, () => setIsTafsirOpen(false), 20);
  useBackButton(isSurahInfoOpen, () => setIsSurahInfoOpen(false), 20);
  useBackButton(isTranslationModalOpen, () => setIsTranslationModalOpen(false), 20);
  useBackButton(isAyahSelectionOpen, () => setIsAyahSelectionOpen(false), 20);

  // Native Android hardware back button listener
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let backListenerHandler: { remove: () => void } | null = null;

    App.addListener('backButton', () => {
      // 1. Check if any open modal / drawer / subcomponent handles the back button
      const handled = dispatchBackButton();
      if (handled) return;

      // 2. If user is in a non-studio tab, navigate back to studio tab
      if (activeTab !== 'studio') {
        setActiveTab('studio');
        return;
      }

      // 3. Double-tap to exit cleanly on Android
      const now = Date.now();
      if (now - lastBackPressRef.current < 2000) {
        stopBackgroundAudioSession();
        App.exitApp();
      } else {
        lastBackPressRef.current = now;
        setShowExitToast(true);
        setTimeout(() => setShowExitToast(false), 2000);
      }
    }).then((handler) => {
      backListenerHandler = handler;
    });

    return () => {
      if (backListenerHandler) {
        backListenerHandler.remove();
      }
    };
  }, [activeTab]);

  // Request standard Android permissions (voice, sound, storage) like other Android apps
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const timer = setTimeout(() => {
      requestAppPermissions().catch(() => {});
    }, 1200);
    return () => clearTimeout(timer);
  }, []);

  // Load theme and user preferences from localStorage on mount
  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem('quran_theme') as 'dark' | 'light' | null;
      const activeTheme = savedTheme || 'light';
      if (activeTheme === 'dark') {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
      document.documentElement.setAttribute('data-theme', activeTheme);
      setTheme(activeTheme);

      // Check if visitor arrived via a shared verse deep link (?surah=2&ayah=255&tab=reader&tpl=tiktok-glass)
      const params = new URLSearchParams(window.location.search);
      const hasDeepLinkSurah = Boolean(params.get('surah'));
      const deepLinkTab = params.get('tab');
      const deepLinkTpl = params.get('tpl');
      if (deepLinkTab === 'reader' || deepLinkTab === 'studio' || deepLinkTab === 'creations') {
        setActiveTab(deepLinkTab);
      }

      // Check if user has completed first-start onboarding (don't block deep-link visitors!)
      const onboardingCompleted = localStorage.getItem('quran_onboarding_completed');
      if (!onboardingCompleted && !hasDeepLinkSurah) {
        setShowOnboarding(true);
      }

      const savedPrefs = loadUserPreferences();
      setPreferences(savedPrefs);
      if (savedPrefs.reciterId) {
        const rec = POPULAR_RECITERS.find((r) => r.id === savedPrefs.reciterId);
        if (rec) setCurrentReciter(rec);
      }
      if (savedPrefs.translationId) {
        setSelectedTranslationId(savedPrefs.translationId);
      }
      if (savedPrefs.translationName) {
        setSelectedTranslationName(savedPrefs.translationName);
      }

      // Load saved video creation parameters (ayah text size, translation size, colors, effects, etc.)
      const savedVideoCfg = loadSavedVideoConfig();
      const matchedTpl = deepLinkTpl
        ? VIRAL_STUDIO_TEMPLATES.find((t) => t.id === deepLinkTpl)
        : undefined;
      if (savedVideoCfg || matchedTpl) {
        setVideoConfig((prev) => ({
          ...prev,
          ...(savedVideoCfg || {}),
          ...(matchedTpl?.configUpdates || {}),
        }));
      }

      setBookmarks(loadBookmarks());
      setLastRead(loadLastRead());
      setEngagementStats(loadAndTouchDailyStreak());
    } catch {
      // ignore
    }
  }, []);

  // Keep engagement stats live whenever any screen records a listened ayah, card, or exported reel
  useEffect(() => {
    const onEngagementUpdate = (e: Event) => {
      const detail = (e as CustomEvent<UserEngagementStats>).detail;
      if (detail) {
        setEngagementStats(detail);
      } else {
        setEngagementStats(loadAndTouchDailyStreak());
      }
    };
    window.addEventListener('quran-engagement-updated', onEngagementUpdate);
    return () => window.removeEventListener('quran-engagement-updated', onEngagementUpdate);
  }, []);

  // Global Ctrl+K / Cmd+K quick Surah & Ayah search shortcut on desktop
  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setLastRead(loadLastRead());
        setIsSurahDrawerOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, []);

  // Auto-save video creation parameters whenever modified so they persist for all future videos
  const hasLoadedConfigRef = useRef(false);
  useEffect(() => {
    if (!hasLoadedConfigRef.current) {
      hasLoadedConfigRef.current = true;
      return;
    }
    saveVideoConfig(videoConfig);
  }, [videoConfig]);

  const [isLoadingVerses, setIsLoadingVerses] = useState<boolean>(true);
  const [activePlayingKey, setActivePlayingKey] = useState<string | null>(null);
  const [singleAyahAudio, setSingleAyahAudio] = useState<HTMLAudioElement | null>(null);

  const currentReciterRef = useRef<Reciter>(currentReciter);
  useEffect(() => {
    currentReciterRef.current = currentReciter;
  }, [currentReciter]);

  const chaptersRef = useRef<Chapter[]>(chapters);
  useEffect(() => {
    chaptersRef.current = chapters;
  }, [chapters]);

  // 1. Load Verses when Chapter or Translation Changes
  const loadChapterData = useCallback(
    async (chapterId: number, startAyah?: number, endAyah?: number, transId?: number, rec?: Reciter) => {
      setIsLoadingVerses(true);
      const activeTransId = transId || selectedTranslationId;
      const activeReciter = rec || currentReciterRef.current;

      // Immediately update current chapter object so UI & background notification reflect the new Surah right away
      setCurrentChapterId(chapterId);
      try {
        localStorage.setItem('quran_current_chapter_id', String(chapterId));
      } catch {}
      const allChapters = chaptersRef.current;
      if (allChapters.length > 0) {
        const chap = allChapters.find((c) => c.id === chapterId) || null;
        if (chap) setCurrentChapter(chap);
      }

      try {
        const fetchedVerses = await fetchVerses(chapterId, undefined, undefined, activeTransId);
        setVerses(fetchedVerses);

        // Set initial selected range if specified or new chapter
        const s = startAyah || 1;
        const e = endAyah || Math.min(fetchedVerses.length, 5);
        const initialKeys = new Set<string>();
        for (let i = s; i <= e; i++) {
          initialKeys.add(`${chapterId}:${i}`);
        }
        setSelectedVerseKeys(initialKeys);

        // Fetch audio files for this chapter & reciter
        const audioFiles = await fetchAudioFiles(activeReciter.id, chapterId, activeReciter.audioSubfolder);
        const map: Record<string, string> = {};
        audioFiles.forEach((f) => {
          map[f.verse_key] = f.url;
        });
        setChapterAudioMap(map);
      } catch (err) {
        console.error('Error loading chapter data:', err);
      } finally {
        setIsLoadingVerses(false);
      }
    },
    [selectedTranslationId]
  );

  // 2. Initial load of all 114 Surahs and default/saved Chapter (runs strictly ONCE on mount)
  useEffect(() => {
    fetchChapters()
      .then((data) => {
        setChapters(data);
        chaptersRef.current = data;

        // Check URL deep link first (?surah=2&ayah=255&end=255), otherwise restore saved chapter
        let initialChapterId = 1;
        let initialStart: number | undefined;
        let initialEnd: number | undefined;
        try {
          const sp = new URLSearchParams(window.location.search);
          const qSurah = parseInt(sp.get('surah') || '', 10);
          if (!Number.isNaN(qSurah) && qSurah >= 1 && qSurah <= 114) {
            initialChapterId = qSurah;
            const qAyah = parseInt(sp.get('ayah') || '', 10);
            const qEnd = parseInt(sp.get('end') || '', 10);
            if (!Number.isNaN(qAyah) && qAyah >= 1) {
              initialStart = qAyah;
              initialEnd = !Number.isNaN(qEnd) && qEnd >= qAyah ? qEnd : qAyah;
            }
          } else {
            const savedChapId = localStorage.getItem('quran_current_chapter_id');
            if (savedChapId) {
              const parsed = parseInt(savedChapId, 10);
              if (!isNaN(parsed) && parsed >= 1 && parsed <= 114) {
                initialChapterId = parsed;
              }
            }
          }
        } catch {}

        const targetChapter = data.find((c) => c.id === initialChapterId) || data[0];
        setCurrentChapter(targetChapter);
        const resolvedId = targetChapter ? targetChapter.id : 1;
        if (initialStart && targetChapter) {
          const clampedStart = Math.min(initialStart, targetChapter.verses_count);
          const clampedEnd = Math.min(initialEnd || clampedStart, targetChapter.verses_count);
          loadChapterData(resolvedId, clampedStart, clampedEnd);
          setJumpTarget({ verseKey: `${resolvedId}:${clampedStart}`, nonce: Date.now() });
        } else {
          loadChapterData(resolvedId);
        }
      })
      .catch((err) => console.error('Failed to load chapters:', err));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 3. Reload ONLY audio map when reciter changes (NEVER resets chapter or selected verses)
  useEffect(() => {
    if (currentChapterId) {
      let isCancelled = false;
      fetchAudioFiles(currentReciter.id, currentChapterId, currentReciter.audioSubfolder)
        .then((files) => {
          if (isCancelled) return;
          const map: Record<string, string> = {};
          files.forEach((f) => {
            map[f.verse_key] = f.url;
          });
          setChapterAudioMap(map);
        })
        .catch((e) => console.error('Error updating audio files:', e));

      return () => {
        isCancelled = true;
      };
    }
  }, [currentReciter, currentChapterId]);

  // Selected Verses for Video Studio
  const selectedVerses = useMemo(() => {
    return verses.filter((v) => selectedVerseKeys.has(v.verse_key));
  }, [verses, selectedVerseKeys]);

  // Mapped Audio URLs for the selected verses - 100% deterministic, NEVER switches reciters
  const selectedAudioUrls = useMemo(() => {
    return selectedVerses.map((v) => {
      if (chapterAudioMap[v.verse_key]) {
        return chapterAudioMap[v.verse_key];
      }
      return getReciterAyahUrl(currentReciter, currentChapterId, v.verse_number);
    });
  }, [selectedVerses, chapterAudioMap, currentChapterId, currentReciter]);

  // Smart, frustration-free Verse Selection Toggle:
  // Never blocks the user with a non-contiguous error!
  // - Tapping an unselected verse extends or jumps smoothly to a contiguous range.
  // - Tapping a verse at the start/end of the range trims it; tapping inside focuses from that verse.
  const handleToggleVerse = useCallback(
    (verseKey: string) => {
      const [chapStr, numStr] = verseKey.split(':');
      const chapId = parseInt(chapStr, 10) || currentChapterId;
      const tappedNum = parseInt(numStr, 10);
      if (Number.isNaN(tappedNum)) return;

      const currentNums = Array.from(selectedVerseKeys)
        .map((k) => parseInt(k.split(':')[1], 10))
        .filter((n) => !Number.isNaN(n))
        .sort((a, b) => a - b);

      if (currentNums.length === 0) {
        setSelectedVerseKeys(new Set([`${chapId}:${tappedNum}`]));
        return;
      }

      const minN = currentNums[0];
      const maxN = currentNums[currentNums.length - 1];

      let nextStart = minN;
      let nextEnd = maxN;

      if (selectedVerseKeys.has(verseKey)) {
        if (minN === maxN) {
          // Keep at least 1 verse selected
          return;
        } else if (tappedNum === minN) {
          nextStart = minN + 1;
        } else if (tappedNum === maxN) {
          nextEnd = maxN - 1;
        } else {
          // Tapped inside an existing range -> focus cleanly on this single ayah
          nextStart = tappedNum;
          nextEnd = tappedNum;
        }
      } else {
        // If tapped right next to or near current selection (within 8 ayahs), span contiguous range;
        // otherwise start fresh selection at the tapped ayah so users never have to clear manually!
        if (tappedNum < minN && minN - tappedNum <= 8) {
          nextStart = tappedNum;
        } else if (tappedNum > maxN && tappedNum - maxN <= 8) {
          nextEnd = tappedNum;
        } else {
          nextStart = tappedNum;
          nextEnd = tappedNum;
        }
      }

      const nextSet = new Set<string>();
      for (let i = nextStart; i <= nextEnd; i++) {
        nextSet.add(`${chapId}:${i}`);
      }
      setSelectedVerseKeys(nextSet);
    },
    [selectedVerseKeys, currentChapterId]
  );

  // 1-Tap "Make Reel" from any Verse Card or Share Sheet in Reader
  const handleCreateReelFromVerse = useCallback(
    (verseNumber: number, templateId?: string) => {
      if (templateId) {
        const tpl = VIRAL_STUDIO_TEMPLATES.find((t) => t.id === templateId);
        if (tpl) {
          setVideoConfig((prev) => ({ ...prev, ...tpl.configUpdates }));
        }
      }
      const maxV = currentChapter?.verses_count || verses.length || verseNumber;
      const safeEnd = resolveSafeEndAyah(
        currentChapterId,
        verseNumber,
        Math.min(maxV, verseNumber + 2),
        maxV
      );
      const keys = new Set<string>();
      for (let i = verseNumber; i <= safeEnd; i++) {
        keys.add(`${currentChapterId}:${i}`);
      }
      setSelectedVerseKeys(keys);
      setActiveTab('studio');
      showToast({
        message: `Loaded ${currentChapter?.name_simple || 'Surah'} (${
          verseNumber === safeEnd ? `Ayah ${verseNumber}` : `Ayahs ${verseNumber}–${safeEnd}`
        }) in Studio`,
        type: 'success',
      });
    },
    [currentChapter, verses.length, currentChapterId, showToast]
  );

  // 1-Tap "Make Reel" from any Passage / Mood / Bookmark / Quick-Start Recipe
  const handleCreateReelFromPassage = useCallback(
    (surahId: number, startAyah: number, endAyah: number, templateId?: string) => {
      if (templateId) {
        const tpl = VIRAL_STUDIO_TEMPLATES.find((t) => t.id === templateId);
        if (tpl) {
          setVideoConfig((prev) => ({ ...prev, ...tpl.configUpdates }));
        }
      }
      loadChapterData(surahId, startAyah, endAyah);
      setActiveTab('studio');
      const chap = chaptersRef.current.find((c) => c.id === surahId);
      showToast({
        message: `Loaded ${chap?.name_simple || `Surah #${surahId}`} (${
          startAyah === endAyah ? `Ayah ${startAyah}` : `Ayahs ${startAyah}–${endAyah}`
        }) in Studio`,
        type: 'success',
      });
    },
    [loadChapterData, showToast]
  );

  // Jump to a specific verse or passage (and auto-scroll when in Reader)
  const handleJumpToPassage = useCallback(
    (surahId: number, startAyah?: number, endAyah?: number, targetTab?: 'reader' | 'studio') => {
      loadChapterData(surahId, startAyah, endAyah);
      if (startAyah) {
        setJumpTarget({ verseKey: `${surahId}:${startAyah}`, nonce: Date.now() });
      }
      if (targetTab) {
        setActiveTab(targetTab);
      }
    },
    [loadChapterData]
  );

  // 1-Tap "Inspire Me" in Studio: cycles through daily curated passages
  const handleInspirePassage = useCallback(() => {
    const { suggestions } = getOrCreateDailySuggestions(chapters);
    if (!suggestions || suggestions.length === 0) return;
    const pick = suggestions[inspireCursorRef.current % suggestions.length];
    inspireCursorRef.current += 1;
    loadChapterData(pick.surahId, pick.startAyah, pick.endAyah);
    showToast({
      message: `✨ Loaded ${pick.title}`,
      type: 'success',
    });
  }, [chapters, loadChapterData, showToast]);

  // Bookmark handlers
  const bookmarkedKeys = useMemo(
    () => new Set(bookmarks.map((b) => b.verseKey)),
    [bookmarks]
  );

  const handleToggleBookmark = useCallback(
    (verse: Verse) => {
      const res = toggleBookmarkAyah({
        verseKey: verse.verse_key,
        chapterId: currentChapterId,
        chapterName: currentChapter?.name_simple || `Surah #${currentChapterId}`,
        chapterArabicName: currentChapter?.name_arabic,
        verseNumber: verse.verse_number,
        arabicSnippet: cleanTranslationText(verse.text_uthmani).slice(0, 120),
        translationSnippet: cleanTranslationText(verse.translations?.[0]?.text || '').slice(0, 160),
      });
      setBookmarks(res.bookmarks);
      showToast({
        message: res.added
          ? `Saved ${currentChapter?.name_simple || 'Surah'} ${verse.verse_key} to Bookmarks`
          : `Removed ${verse.verse_key} from Bookmarks`,
        type: 'info',
      });
    },
    [currentChapterId, currentChapter, showToast]
  );

  const handleRemoveBookmark = useCallback((verseKey: string) => {
    setBookmarks((prev) => {
      const next = prev.filter((b) => b.verseKey !== verseKey);
      saveBookmarks(next);
      return next;
    });
  }, []);

  const handleSelectRange = useCallback(
    (start: number, end: number) => {
      const keys = new Set<string>();
      for (let i = start; i <= end; i++) {
        keys.add(`${currentChapterId}:${i}`);
      }
      setSelectedVerseKeys(keys);
    },
    [currentChapterId]
  );

  const handleSelectAllVerses = useCallback(() => {
    if (!verses || verses.length === 0) return;
    const keys = new Set<string>();
    verses.forEach((v) => keys.add(v.verse_key));
    setSelectedVerseKeys(keys);
  }, [verses]);

  const handleClearVerses = useCallback(() => {
    if (verses.length > 0) {
      setSelectedVerseKeys(new Set([verses[0].verse_key]));
    }
  }, [verses]);

  // Single ayah playback inside reader
  const handlePlayAyahAudio = useCallback(
    (verseKey: string) => {
      if (activePlayingKey === verseKey) {
        if (singleAyahAudio) {
          singleAyahAudio.pause();
        }
        setActivePlayingKey(null);
        return;
      }

      if (singleAyahAudio) {
        singleAyahAudio.pause();
      }

      let audioUrl = chapterAudioMap[verseKey];
      if (!audioUrl) {
        const [cStr, vStr] = verseKey.split(':');
        const c = parseInt(cStr, 10);
        const v = parseInt(vStr, 10);
        audioUrl = getReciterAyahUrl(currentReciter, c, v);
      }
      if (!audioUrl) return;

      const audio = new Audio(audioUrl);
      setSingleAyahAudio(audio);
      setActivePlayingKey(verseKey);

      audio.play().catch(() => setActivePlayingKey(null));
      audio.onended = () => setActivePlayingKey(null);
    },
    [activePlayingKey, chapterAudioMap, singleAyahAudio, currentReciter]
  );

  const handleOpenTafsir = (verseKey: string, arabicText: string) => {
    setActiveTafsirVerseKey(verseKey);
    setActiveTafsirArabic(arabicText);
    setIsTafsirOpen(true);
  };

  const handleSelectReciter = useCallback(
    (rec: Reciter) => {
      if (singleAyahAudio) {
        try {
          singleAyahAudio.pause();
          singleAyahAudio.removeAttribute('src');
          singleAyahAudio.src = '';
          singleAyahAudio.load();
        } catch {}
        setSingleAyahAudio(null);
      }
      setActivePlayingKey(null);
      setCurrentReciter(rec);

      // Immediately pre-populate the audio map with new reciter URLs so there is zero transition delay or fallback
      const map: Record<string, string> = {};
      verses.forEach((v) => {
        map[v.verse_key] = getReciterAyahUrl(rec, currentChapterId, v.verse_number);
      });
      setChapterAudioMap(map);

      setPreferences((prev) => {
        const next = { ...prev, reciterId: rec.id };
        saveUserPreferences({ reciterId: rec.id });
        return next;
      });
    },
    [singleAyahAudio, verses, currentChapterId]
  );

  const getCurrentSelectedBounds = useCallback(() => {
    const nums = Array.from(selectedVerseKeysRef.current)
      .map((k) => parseInt(k.split(':')[1], 10))
      .filter((n) => !Number.isNaN(n))
      .sort((a, b) => a - b);
    if (nums.length === 0) return { start: undefined, end: undefined };
    return { start: nums[0], end: nums[nums.length - 1] };
  }, []);

  const handleSelectTranslation = useCallback(
    (id: number, name: string) => {
      setSelectedTranslationId(id);
      setSelectedTranslationName(name);
      setPreferences((prev) => {
        const next = { ...prev, translationId: id, translationName: name };
        saveUserPreferences({ translationId: id, translationName: name });
        return next;
      });
      const { start, end } = getCurrentSelectedBounds();
      loadChapterData(currentChapterId, start, end, id);
    },
    [currentChapterId, loadChapterData, getCurrentSelectedBounds]
  );

  const handleUpdatePreferences = useCallback(
    (updates: Partial<UserPreferences>) => {
      const updated = saveUserPreferences(updates);
      setPreferences(updated);

      if (updates.reciterId && updates.reciterId !== currentReciter.id) {
        const rec = POPULAR_RECITERS.find((r) => r.id === updates.reciterId);
        if (rec) setCurrentReciter(rec);
      }

      if (updates.translationId && updates.translationId !== selectedTranslationId) {
        setSelectedTranslationId(updates.translationId);
        if (updates.translationName) {
          setSelectedTranslationName(updates.translationName);
        }
        const { start, end } = getCurrentSelectedBounds();
        loadChapterData(currentChapterId, start, end, updates.translationId);
      }
    },
    [currentReciter.id, selectedTranslationId, currentChapterId, loadChapterData, getCurrentSelectedBounds]
  );

  const handleResetPreferences = useCallback(() => {
    const def = resetUserPreferences();
    setPreferences(def);
    const defaultRec =
      POPULAR_RECITERS.find((r) => r.id === def.reciterId) || POPULAR_RECITERS[0];
    setCurrentReciter(defaultRec);
    setSelectedTranslationId(def.translationId);
    setSelectedTranslationName(def.translationName);
    loadChapterData(currentChapterId, undefined, undefined, def.translationId);
  }, [currentChapterId, loadChapterData]);

  const applyTheme = useCallback((nextTheme: 'dark' | 'light') => {
    setTheme(nextTheme);
    try {
      localStorage.setItem('quran_theme', nextTheme);
    } catch {}
    if (nextTheme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    document.documentElement.setAttribute('data-theme', nextTheme);
  }, []);

  const handleToggleTheme = () => {
    applyTheme(theme === 'dark' ? 'light' : 'dark');
  };

  const handleApplyOnboardingSetup = useCallback(
    (setup: OnboardingSetupSelection) => {
      handleSelectReciter(setup.reciter);
      if (setup.translationId !== selectedTranslationId) {
        handleSelectTranslation(setup.translationId, setup.translationName);
      }
      if (setup.arabicScriptType || setup.warmPaperMode !== undefined) {
        handleUpdatePreferences({
          ...(setup.arabicScriptType ? { arabicScriptType: setup.arabicScriptType } : {}),
          ...(setup.warmPaperMode !== undefined ? { warmPaperMode: setup.warmPaperMode } : {}),
        });
      }
      const tpl = VIRAL_STUDIO_TEMPLATES.find((t) => t.id === setup.templateId);
      if (tpl) {
        setVideoConfig((prev) => ({ ...prev, ...tpl.configUpdates }));
      }
      setActiveTab(setup.startTab);
    },
    [handleSelectReciter, selectedTranslationId, handleSelectTranslation, handleUpdatePreferences]
  );

  // ---------------------------------------------------------------------------
  // PERSISTENCE: Check Previous Session & Storage on Mount
  // ---------------------------------------------------------------------------
  useEffect(() => {
    getActiveSession()
      .then((session) => {
        if (session && session.chapterId && session.verseKeys?.length > 0) {
          // Check if session has customization or different chapter/verses
          setResumeCandidate(session);
        }
      })
      .catch((e) => console.warn('Failed to check active session:', e));

    getStorageUsageSummary()
      .then((usage) => setCreationsCount(usage.videoCount))
      .catch(() => {});
  }, []);

  const refreshCreationsCount = useCallback(() => {
    getStorageUsageSummary()
      .then((usage) => setCreationsCount(usage.videoCount))
      .catch(() => {});
  }, []);

  const handleChangeTab = useCallback(
    (tab: 'reader' | 'studio' | 'creations' | 'settings') => {
      setActiveTab(tab);
      setLastRead(loadLastRead());
      setEngagementStats(loadAndTouchDailyStreak());
    },
    []
  );

  useEffect(() => {
    refreshCreationsCount();
  }, [activeTab, refreshCreationsCount]);

  // ---------------------------------------------------------------------------
  // PERSISTENCE: Auto-save active in-progress video session (debounced 1s)
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (!currentChapter || verses.length === 0 || selectedVerseKeys.size === 0) return;

    const timer = setTimeout(() => {
      saveActiveSession({
        title: `Surah ${currentChapter.name_simple} (${selectedVerseKeys.size} ayahs)`,
        chapterId: currentChapterId,
        chapterName: currentChapter.name_simple,
        verseKeys: Array.from(selectedVerseKeys),
        reciterId: currentReciter.id,
        reciterName: currentReciter.name,
        translationId: selectedTranslationId,
        videoConfig,
      }).catch((e) => console.warn('Autosave error:', e));
    }, 1000);

    return () => clearTimeout(timer);
  }, [
    currentChapter,
    currentChapterId,
    selectedVerseKeys,
    currentReciter,
    selectedTranslationId,
    videoConfig,
    verses.length,
  ]);

  // ---------------------------------------------------------------------------
  // Session Resume & Project Handlers
  // ---------------------------------------------------------------------------
  const handleResumeSession = async (session: ProjectDraft) => {
    setResumeCandidate(null);
    await loadChapterData(session.chapterId);
    setSelectedVerseKeys(new Set(session.verseKeys));
    if (session.reciterId) {
      const rec = POPULAR_RECITERS.find((r) => r.id === session.reciterId);
      if (rec) setCurrentReciter(rec);
    }
    if (session.translationId) {
      setSelectedTranslationId(session.translationId);
    }
    if (session.videoConfig) {
      setVideoConfig(session.videoConfig);
    }
    setActiveTab('studio');
  };

  const handleDismissResume = () => {
    setResumeCandidate(null);
    clearActiveSession().catch(() => {});
  };

  const handleResetNewProject = () => {
    clearSavedVideoConfig();
    setVideoConfig(DEFAULT_VIDEO_CONFIG);
    const initialKeys = new Set<string>();
    const maxAyahs = Math.min(verses.length || 5, 5);
    for (let i = 1; i <= maxAyahs; i++) {
      initialKeys.add(`${currentChapterId}:${i}`);
    }
    setSelectedVerseKeys(initialKeys);
    clearActiveSession().catch(() => {});
  };

  const handleLoadProjectSnapshot = async (snapshot: {
    chapterId: number;
    verseKeys: string[];
    reciterId?: number;
    translationId?: number;
    videoConfig?: VideoConfig;
  }) => {
    await loadChapterData(snapshot.chapterId);
    setSelectedVerseKeys(new Set(snapshot.verseKeys));
    if (snapshot.reciterId) {
      const rec = POPULAR_RECITERS.find((r) => r.id === snapshot.reciterId);
      if (rec) setCurrentReciter(rec);
    }
    if (snapshot.translationId) {
      setSelectedTranslationId(snapshot.translationId);
    }
    if (snapshot.videoConfig) {
      setVideoConfig(snapshot.videoConfig);
    }
    setActiveTab('studio');
  };

  return (
    <div
      className={`min-h-screen flex flex-col bg-slate-50 dark:bg-[#0B1329] text-slate-900 dark:text-slate-100 transition-colors duration-200 ${
        showOnboarding ? 'h-screen overflow-hidden' : ''
      }`}
    >
      {/* Offline Status & Reconnection Banner */}
      <OfflineBanner onRetry={() => loadChapterData(currentChapterId || 1)} />

      {/* Android System Permissions Status Prompt */}
      <PermissionPrompt />

      {/* Top Navbar */}
      <QuranNavbar
        currentChapter={currentChapter}
        onOpenSurahDrawer={() => {
          setLastRead(loadLastRead());
          setIsSurahDrawerOpen(true);
        }}
        activeTab={activeTab}
        setActiveTab={handleChangeTab}
        selectedVersesCount={selectedVerseKeys.size}
        creationsCount={creationsCount}
        streakDays={engagementStats?.currentStreak || 1}
        bookmarksCount={bookmarks.length}
        theme={theme}
        onToggleTheme={handleToggleTheme}
      />

      {/* Subtle Resume Session Banner - only on reader page */}
      {activeTab === 'reader' && (
        <ResumeBanner
          session={resumeCandidate}
          onResume={handleResumeSession}
          onDismiss={handleDismissResume}
        />
      )}

      {/* Main Content Area */}
      <main className="flex-1 w-full">
        {isLoadingVerses && verses.length === 0 ? (
          <div className="w-full max-w-4xl mx-auto px-4 py-10 space-y-5 animate-pulse">
            <div className="h-44 rounded-3xl bg-slate-200/80 dark:bg-slate-800/60" />
            <div className="flex items-center justify-center gap-2 py-2">
              <Loader2 className="w-5 h-5 animate-spin text-emerald-500" />
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Loading Noble Quran verses &amp; audio...
              </p>
            </div>
            <div className="h-36 rounded-2xl bg-slate-200/70 dark:bg-slate-800/50" />
            <div className="h-36 rounded-2xl bg-slate-200/60 dark:bg-slate-800/40" />
          </div>
        ) : (
          <>
            {activeTab === 'reader' && currentChapter && (
              <ReaderView
                chapter={currentChapter}
                verses={verses}
                selectedVerseKeys={selectedVerseKeys}
                onToggleVerse={handleToggleVerse}
                onSelectRange={handleSelectRange}
                onGoToStudio={() => setActiveTab('studio')}
                activePlayingKey={activePlayingKey}
                onPlayAyahAudio={handlePlayAyahAudio}
                onOpenTafsir={handleOpenTafsir}
                onOpenSurahInfo={() => setIsSurahInfoOpen(true)}
                onOpenTranslations={() => setIsTranslationModalOpen(true)}
                currentTranslationName={selectedTranslationName}
                onOpenReciters={() => setIsRecitersModalOpen(true)}
                currentReciterName={currentReciter.name}
                currentReciter={currentReciter}
                chapterAudioMap={chapterAudioMap}
                preferences={preferences}
                onSelectAllVerses={handleSelectAllVerses}
                onClearVerses={handleClearVerses}
                onSwitchChapter={(id) => loadChapterData(id)}
                bookmarkedKeys={bookmarkedKeys}
                onToggleBookmark={handleToggleBookmark}
                onCreateReelFromVerse={handleCreateReelFromVerse}
                onUpdatePreferences={handleUpdatePreferences}
                chapters={chapters}
                jumpTarget={jumpTarget}
                engagementStats={engagementStats}
                lastRead={lastRead}
                onJumpToPassage={(surahId, start, end) =>
                  handleJumpToPassage(surahId, start, end, 'reader')
                }
              />
            )}

            {activeTab === 'studio' && (
              <VideoStudio
                chapter={currentChapter}
                verses={selectedVerses.length > 0 ? selectedVerses : verses.slice(0, 1)}
                allChapterVerses={verses}
                audioUrls={selectedAudioUrls}
                chapterAudioMap={chapterAudioMap}
                config={videoConfig}
                onChangeConfig={(updates) =>
                  setVideoConfig((prev) => ({ ...prev, ...updates }))
                }
                currentReciter={currentReciter}
                onSelectReciter={handleSelectReciter}
                onBackToReader={() => setActiveTab('reader')}
                onOpenAyahSelection={() => setIsAyahSelectionOpen(true)}
                onOpenTranslations={() => setIsTranslationModalOpen(true)}
                selectedTranslationName={selectedTranslationName}
                onInspirePassage={handleInspirePassage}
                selectedVerseKeys={selectedVerseKeys}
                selectedTranslationId={selectedTranslationId}
                onLoadProject={handleResumeSession}
                onResetNewProject={handleResetNewProject}
                onViewInCreations={() => setActiveTab('creations')}
                onExportComplete={() => {
                  refreshCreationsCount();
                  setEngagementStats(loadAndTouchDailyStreak());
                }}
                theme={theme}
                onToggleTheme={handleToggleTheme}
              />
            )}

            {activeTab === 'creations' && (
              <CreationsView
                onGoToStudio={() => setActiveTab('studio')}
                onOpenInStudio={handleLoadProjectSnapshot}
                bookmarks={bookmarks}
                onRemoveBookmark={handleRemoveBookmark}
                onReadBookmark={(bm) =>
                  handleJumpToPassage(bm.chapterId, bm.verseNumber, bm.verseNumber, 'reader')
                }
                onStartQuickRecipe={handleCreateReelFromPassage}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsView
                theme={theme}
                onToggleTheme={handleToggleTheme}
                onGoToStudio={() => setActiveTab('studio')}
                preferences={preferences}
                onUpdatePreferences={handleUpdatePreferences}
                onResetPreferences={handleResetPreferences}
                currentReciter={currentReciter}
                onSelectReciter={handleSelectReciter}
                selectedTranslationId={selectedTranslationId}
                selectedTranslationName={selectedTranslationName}
                onSelectTranslation={handleSelectTranslation}
                onOpenRecitersModal={() => setIsRecitersModalOpen(true)}
                onOpenTranslationModal={() => setIsTranslationModalOpen(true)}
                onReplayOnboarding={() => setShowOnboarding(true)}
                engagementStats={engagementStats}
                bookmarksCount={bookmarks.length}
              />
            )}
          </>
        )}
      </main>

      {/* Mobile Bottom Tab Navigation */}
      <BottomTabBar
        activeTab={activeTab}
        setActiveTab={handleChangeTab}
        selectedVersesCount={selectedVerseKeys.size}
        creationsCount={creationsCount}
      />

      {/* Surah Drawer / Search Modal */}
      <SurahDrawer
        isOpen={isSurahDrawerOpen}
        onClose={() => setIsSurahDrawerOpen(false)}
        chapters={chapters}
        currentChapterId={currentChapterId}
        onSelectChapter={(id, start, end) => handleJumpToPassage(id, start, end)}
        onCreateReelFromPassage={handleCreateReelFromPassage}
        bookmarks={bookmarks}
        onRemoveBookmark={handleRemoveBookmark}
        lastRead={lastRead}
      />

      {/* Reciter Selector Modal */}
      <ReciterModal
        isOpen={isRecitersModalOpen}
        onClose={() => setIsRecitersModalOpen(false)}
        selectedReciterId={currentReciter.id}
        onSelectReciter={handleSelectReciter}
        currentChapter={currentChapter}
      />

      {/* Tafsir Ibn Kathir Modal */}
      <TafsirModal
        isOpen={isTafsirOpen}
        onClose={() => setIsTafsirOpen(false)}
        verseKey={activeTafsirVerseKey}
        verseTextArabic={activeTafsirArabic}
      />
      
      <AyahSelectionModal
        isOpen={isAyahSelectionOpen}
        onClose={() => setIsAyahSelectionOpen(false)}
        chapter={currentChapter}
        verses={verses}
        selectedVerseKeys={selectedVerseKeys}
        onToggleVerse={handleToggleVerse}
        onSelectRange={handleSelectRange}
        onSelectAllVerses={handleSelectAllVerses}
        onClearVerses={handleClearVerses}
        onOpenSurahDrawer={() => setIsSurahDrawerOpen(true)}
      />

      {/* Surah Info Modal */}
      <SurahInfoModal
        isOpen={isSurahInfoOpen}
        onClose={() => setIsSurahInfoOpen(false)}
        chapter={currentChapter}
      />

      {/* Translation Selector Modal */}
      <TranslationSelectorModal
        isOpen={isTranslationModalOpen}
        onClose={() => setIsTranslationModalOpen(false)}
        selectedTranslationId={selectedTranslationId}
        onSelectTranslation={handleSelectTranslation}
      />

      {/* Starter Onboarding Flow for First Launch or Tour */}
      {showOnboarding && (
        <OnboardingFlow
          onComplete={() => setShowOnboarding(false)}
          onExploreAsGuest={() => setShowOnboarding(false)}
          theme={theme}
          onSetTheme={applyTheme}
          initialReciterId={currentReciter.id}
          initialTranslationId={selectedTranslationId}
          onApplySetup={handleApplyOnboardingSetup}
        />
      )}

      {/* Android Native Exit Toast */}
      {showExitToast && (
        <div className="fixed bottom-20 inset-x-0 mx-auto w-fit z-50 px-4 py-2 bg-slate-900/90 dark:bg-slate-100/90 text-white dark:text-slate-900 text-xs font-semibold rounded-full shadow-lg backdrop-blur pointer-events-none animate-in fade-in zoom-in-95 duration-200">
          Press back again to exit
        </div>
      )}
    </div>
  );
}
