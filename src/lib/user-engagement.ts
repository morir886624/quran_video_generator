import { VideoConfig } from '@/types/quran';
import { getLocalDateKey } from './daily-suggestions';

// ============================================================================
// 1. BOOKMARKS & LAST READ STORAGE
// ============================================================================

export interface BookmarkedAyah {
  verseKey: string; // e.g. "2:255"
  chapterId: number;
  chapterName: string;
  chapterArabicName?: string;
  verseNumber: number;
  arabicSnippet: string;
  translationSnippet: string;
  createdAt: number;
}

export interface LastReadPosition {
  chapterId: number;
  chapterName: string;
  verseNumber: number;
  verseKey: string;
  updatedAt: number;
}

const BOOKMARKS_KEY = 'quran_bookmarked_ayahs_v1';
const LAST_READ_KEY = 'quran_last_read_v1';
const ENGAGEMENT_KEY = 'quran_user_engagement_v1';

export function loadBookmarks(): BookmarkedAyah[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveBookmarks(bookmarks: BookmarkedAyah[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(bookmarks));
  } catch {
    // ignore storage quota errors
  }
}

export function toggleBookmarkAyah(item: Omit<BookmarkedAyah, 'createdAt'>): {
  bookmarks: BookmarkedAyah[];
  added: boolean;
} {
  const existing = loadBookmarks();
  const idx = existing.findIndex((b) => b.verseKey === item.verseKey);
  if (idx >= 0) {
    const next = existing.filter((b) => b.verseKey !== item.verseKey);
    saveBookmarks(next);
    return { bookmarks: next, added: false };
  }
  const next: BookmarkedAyah[] = [
    { ...item, createdAt: Date.now() },
    ...existing,
  ];
  saveBookmarks(next);
  return { bookmarks: next, added: true };
}

export function loadLastRead(): LastReadPosition | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(LAST_READ_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function saveLastRead(pos: Omit<LastReadPosition, 'updatedAt'>): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      LAST_READ_KEY,
      JSON.stringify({ ...pos, updatedAt: Date.now() })
    );
  } catch {
    // ignore
  }
}

// ============================================================================
// 2. RESPECTFUL DAILY STREAK & CREATOR / READER ENGAGEMENT TRACKER
// ============================================================================

export interface UserEngagementStats {
  currentStreak: number;
  bestStreak: number;
  lastActiveDate: string | null; // YYYY-MM-DD
  totalActiveDays: number;
  videosExported: number;
  cardsSaved: number;
  ayahsListened: number;
}

const DEFAULT_STATS: UserEngagementStats = {
  currentStreak: 1,
  bestStreak: 1,
  lastActiveDate: null,
  totalActiveDays: 1,
  videosExported: 0,
  cardsSaved: 0,
  ayahsListened: 0,
};

function getYesterdayKey(today: Date = new Date()): string {
  const y = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  return getLocalDateKey(y);
}

export function loadAndTouchDailyStreak(): UserEngagementStats {
  if (typeof window === 'undefined') return DEFAULT_STATS;
  try {
    const todayKey = getLocalDateKey();
    const yesterdayKey = getYesterdayKey();
    const raw = localStorage.getItem(ENGAGEMENT_KEY);
    const prev: UserEngagementStats = raw
      ? { ...DEFAULT_STATS, ...JSON.parse(raw) }
      : { ...DEFAULT_STATS };

    if (prev.lastActiveDate === todayKey) {
      return prev;
    }

    let nextStreak = 1;
    if (prev.lastActiveDate === yesterdayKey) {
      nextStreak = (prev.currentStreak || 1) + 1;
    } else if (!prev.lastActiveDate) {
      nextStreak = 1;
    } else {
      // Gentle reset without punishment
      nextStreak = 1;
    }

    const updated: UserEngagementStats = {
      ...prev,
      currentStreak: nextStreak,
      bestStreak: Math.max(prev.bestStreak || 1, nextStreak),
      lastActiveDate: todayKey,
      totalActiveDays: prev.lastActiveDate ? (prev.totalActiveDays || 1) + 1 : 1,
    };

    localStorage.setItem(ENGAGEMENT_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return DEFAULT_STATS;
  }
}

export function incrementEngagementMetric(
  field: 'videosExported' | 'cardsSaved' | 'ayahsListened',
  amount = 1
): UserEngagementStats {
  const current = loadAndTouchDailyStreak();
  const updated: UserEngagementStats = {
    ...current,
    [field]: (current[field] || 0) + amount,
  };
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(ENGAGEMENT_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }
  }
  return updated;
}

// ============================================================================
// 3. CONTEXTUAL SPIRITUAL REMINDERS (FRIDAY AL-KAHF / NIGHT AL-MULK / MORNING)
// ============================================================================

export interface ContextualPrompt {
  badge: string;
  title: string;
  subtitle: string;
  surahId: number;
  startAyah: number;
  endAyah: number;
}

export function getContextualSpiritualPrompt(now: Date = new Date()): ContextualPrompt {
  const day = now.getDay(); // 5 = Friday
  const hour = now.getHours();

  if (day === 5) {
    return {
      badge: 'Jumu’ah Sunnah',
      title: 'Surah Al-Kahf (1–10)',
      subtitle: 'Illuminate your Friday with the opening verses of Al-Kahf',
      surahId: 18,
      startAyah: 1,
      endAyah: 10,
    };
  }

  if (hour >= 19 || hour < 4) {
    return {
      badge: 'Night Reflection',
      title: 'Surah Al-Mulk (1–5)',
      subtitle: 'Peaceful evening recitation & protection before sleep',
      surahId: 67,
      startAyah: 1,
      endAyah: 5,
    };
  }

  if (hour >= 4 && hour < 11) {
    return {
      badge: 'Morning Noor',
      title: 'Surah Ad-Duhaa (1–11)',
      subtitle: 'Uplifting morning reminder of hope and divine care',
      surahId: 93,
      startAyah: 1,
      endAyah: 11,
    };
  }

  return {
    badge: 'Timeless Protection',
    title: 'Ayat Al-Kursi (2:255)',
    subtitle: 'The greatest verse in the Quran — ideal for daily sharing',
    surahId: 2,
    startAyah: 255,
    endAyah: 255,
  };
}

// ============================================================================
// 4. 1-TAP VIRAL STUDIO STYLE TEMPLATES
// ============================================================================

export interface ViralStudioTemplate {
  id: string;
  name: string;
  tag: string;
  previewGradient: string;
  accentDot: string;
  configUpdates: Partial<VideoConfig>;
}

export const VIRAL_STUDIO_TEMPLATES: ViralStudioTemplate[] = [
  {
    id: 'tiktok-glass',
    name: 'TikTok Noor',
    tag: 'Most Popular',
    previewGradient: 'linear-gradient(135deg, #071936 0%, #064E3B 100%)',
    accentDot: '#10B981',
    configUpdates: {
      backgroundPreset: 'celestial-aurora',
      customMediaUrl: null,
      customMediaType: null,
      cardBackgroundPreset: 'glass',
      arabicFontFamily: 'Amiri Quran',
      arabicTextColor: '#FFFFFF',
      translationTextColor: '#E2E8F0',
      badgeTextColor: '#6EE7B7',
      surahTitleColor: '#FFFFFF',
      progressBarColor: '#10B981',
      glowEffect: true,
      textMotion: true,
      wordHighlight: true,
      enableParticles: true,
      particleType: 'stars',
      overlayOpacity: 0.48,
      videoFilter: 'none',
    },
  },
  {
    id: 'golden-mushaf',
    name: 'Golden Royalty',
    tag: 'Luxury',
    previewGradient: 'linear-gradient(135deg, #3D2006 0%, #140902 100%)',
    accentDot: '#FCD34D',
    configUpdates: {
      backgroundPreset: 'gold',
      customMediaUrl: null,
      customMediaType: null,
      cardBackgroundPreset: 'heavy-glass',
      arabicFontFamily: 'Scheherazade New',
      arabicTextColor: '#FEF08A',
      translationTextColor: '#F8FAFC',
      badgeTextColor: '#FCD34D',
      surahTitleColor: '#FEF08A',
      progressBarColor: '#F59E0B',
      glowEffect: true,
      textMotion: false,
      wordHighlight: true,
      enableParticles: true,
      particleType: 'dust',
      overlayOpacity: 0.5,
      videoFilter: 'none',
    },
  },
  {
    id: 'minimal-oled',
    name: 'OLED Minimal',
    tag: 'Clean Focus',
    previewGradient: 'linear-gradient(135deg, #090D16 0%, #000000 100%)',
    accentDot: '#FFFFFF',
    configUpdates: {
      backgroundPreset: 'oled',
      customMediaUrl: null,
      customMediaType: null,
      cardBackgroundPreset: 'none',
      arabicFontFamily: 'Amiri Quran',
      arabicTextColor: '#FFFFFF',
      translationTextColor: '#CBD5E1',
      badgeTextColor: '#94A3B8',
      surahTitleColor: '#FFFFFF',
      progressBarColor: '#E2E8F0',
      glowEffect: false,
      textMotion: false,
      wordHighlight: true,
      enableParticles: true,
      particleType: 'minimal',
      overlayOpacity: 0.35,
      videoFilter: 'none',
    },
  },
  {
    id: 'emerald-sanctuary',
    name: 'Sacred Medina',
    tag: 'Classic',
    previewGradient: 'linear-gradient(135deg, #064E3B 0%, #022C22 100%)',
    accentDot: '#34D399',
    configUpdates: {
      backgroundPreset: 'arch-garden',
      customMediaUrl: null,
      customMediaType: null,
      cardBackgroundPreset: 'heavy-glass',
      arabicFontFamily: 'Amiri Quran',
      arabicTextColor: '#FFFFFF',
      translationTextColor: '#D1FAE5',
      badgeTextColor: '#6EE7B7',
      surahTitleColor: '#FFFFFF',
      progressBarColor: '#10B981',
      glowEffect: true,
      textMotion: true,
      wordHighlight: true,
      enableParticles: true,
      particleType: 'geometric',
      overlayOpacity: 0.52,
      videoFilter: 'none',
    },
  },
  {
    id: 'rain-reflection',
    name: 'Rain & Peace',
    tag: 'Emotional',
    previewGradient: 'linear-gradient(135deg, #0C4A6E 0%, #020617 100%)',
    accentDot: '#38BDF8',
    configUpdates: {
      backgroundPreset: 'moonlit-ocean',
      customMediaUrl: null,
      customMediaType: null,
      cardBackgroundPreset: 'glass',
      arabicFontFamily: 'Amiri',
      arabicTextColor: '#FFFFFF',
      translationTextColor: '#BAE6FD',
      badgeTextColor: '#38BDF8',
      surahTitleColor: '#FFFFFF',
      progressBarColor: '#38BDF8',
      glowEffect: true,
      textMotion: true,
      wordHighlight: true,
      enableParticles: true,
      particleType: 'rain',
      overlayOpacity: 0.5,
      videoFilter: 'none',
    },
  },
  {
    id: 'classic-parchment',
    name: 'Warm Manuscript',
    tag: 'Heritage',
    previewGradient: 'linear-gradient(135deg, #78350F 0%, #291507 100%)',
    accentDot: '#FDE68A',
    configUpdates: {
      backgroundPreset: 'sacred-gorge',
      customMediaUrl: null,
      customMediaType: null,
      cardBackgroundPreset: 'solid',
      arabicFontFamily: 'Scheherazade New',
      arabicTextColor: '#FEF08A',
      translationTextColor: '#E2E8F0',
      badgeTextColor: '#FCD34D',
      surahTitleColor: '#FEF08A',
      progressBarColor: '#F59E0B',
      glowEffect: false,
      textMotion: false,
      wordHighlight: false,
      enableParticles: true,
      particleType: 'dust',
      overlayOpacity: 0.55,
      videoFilter: 'sepia(30%) saturate(140%) hue-rotate(-10deg)',
    },
  },
];
