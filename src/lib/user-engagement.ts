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

export type DailyGoalId = 'light' | 'steady' | 'creator';

export interface UserEngagementStats {
  currentStreak: number;
  bestStreak: number;
  lastActiveDate: string | null; // YYYY-MM-DD
  activeDates: string[]; // Recent local YYYY-MM-DD keys (up to 30 days)
  totalActiveDays: number;
  videosExported: number;
  cardsSaved: number;
  ayahsListened: number;
  dailyGoal?: DailyGoalId;
  todayDate?: string | null;
  todayAyahsCount?: number;
  todayCreationsCount?: number;
}

const DEFAULT_STATS: UserEngagementStats = {
  currentStreak: 1,
  bestStreak: 1,
  lastActiveDate: null,
  activeDates: [],
  totalActiveDays: 1,
  videosExported: 0,
  cardsSaved: 0,
  ayahsListened: 0,
  dailyGoal: 'steady',
  todayDate: null,
  todayAyahsCount: 0,
  todayCreationsCount: 0,
};

export interface DailyGoalProgress {
  goalId: DailyGoalId;
  label: string;
  current: number;
  target: number;
  unit: string;
  percent: number;
  isComplete: boolean;
}

export function getDailyGoalProgress(stats?: UserEngagementStats): DailyGoalProgress {
  const goalId: DailyGoalId = stats?.dailyGoal || 'steady';
  const todayKey = getLocalDateKey();
  const isSameDay = stats?.todayDate === todayKey;

  if (goalId === 'creator') {
    const current = isSameDay ? stats?.todayCreationsCount || 0 : 0;
    const target = 1;
    return {
      goalId,
      label: 'Daily Creator Goal',
      current,
      target,
      unit: current === 1 ? 'creation' : 'creations',
      percent: Math.min(100, Math.round((current / target) * 100)),
      isComplete: current >= target,
    };
  }

  const target = goalId === 'light' ? 3 : 10;
  const current = isSameDay ? stats?.todayAyahsCount || 0 : 0;
  return {
    goalId,
    label: goalId === 'light' ? 'Gentle Daily Goal' : 'Steady Daily Goal',
    current,
    target,
    unit: 'Ayahs',
    percent: Math.min(100, Math.round((current / target) * 100)),
    isComplete: current >= target,
  };
}

const FAVORITE_RECITERS_KEY = 'quran_favorite_reciters_v1';

export function loadFavoriteReciterIds(): number[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(FAVORITE_RECITERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((n) => typeof n === 'number') : [];
  } catch {
    return [];
  }
}

export function toggleFavoriteReciterId(reciterId: number): number[] {
  const existing = loadFavoriteReciterIds();
  const next = existing.includes(reciterId)
    ? existing.filter((id) => id !== reciterId)
    : [reciterId, ...existing];
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(FAVORITE_RECITERS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}

export function updateDailyGoal(goal: DailyGoalId): UserEngagementStats {
  const current = loadAndTouchDailyStreak();
  const updated: UserEngagementStats = { ...current, dailyGoal: goal };
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(ENGAGEMENT_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }
  }
  return updated;
}

export function getLastSevenDaysActivity(activeDates: string[] = []): Array<{
  dateKey: string;
  dayShort: string;
  isActive: boolean;
  isToday: boolean;
}> {
  const activeSet = new Set(activeDates);
  const today = new Date();
  const todayKey = getLocalDateKey(today);
  activeSet.add(todayKey);
  const days: Array<{
    dateKey: string;
    dayShort: string;
    isActive: boolean;
    isToday: boolean;
  }> = [];

  for (let offset = 6; offset >= 0; offset--) {
    const dt = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
    const key = getLocalDateKey(dt);
    const label = dt.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2);
    days.push({
      dateKey: key,
      dayShort: label,
      isActive: activeSet.has(key),
      isToday: offset === 0,
    });
  }
  return days;
}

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

    const prevDates = Array.isArray(prev.activeDates) ? prev.activeDates : [];

    if (prev.lastActiveDate === todayKey) {
      const needsDateReset = prev.todayDate !== todayKey;
      if (!prevDates.includes(todayKey) || needsDateReset) {
        const patched: UserEngagementStats = {
          ...prev,
          activeDates: Array.from(new Set([...prevDates, todayKey])).slice(-30),
          todayDate: todayKey,
          todayAyahsCount: needsDateReset ? 0 : prev.todayAyahsCount || 0,
          todayCreationsCount: needsDateReset ? 0 : prev.todayCreationsCount || 0,
        };
        localStorage.setItem(ENGAGEMENT_KEY, JSON.stringify(patched));
        return patched;
      }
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

    const nextDates = Array.from(new Set([...prevDates, todayKey])).slice(-30);

    const updated: UserEngagementStats = {
      ...prev,
      currentStreak: nextStreak,
      bestStreak: Math.max(prev.bestStreak || 1, nextStreak),
      lastActiveDate: todayKey,
      activeDates: nextDates,
      totalActiveDays: prev.lastActiveDate ? (prev.totalActiveDays || 1) + 1 : 1,
      todayDate: todayKey,
      todayAyahsCount: 0,
      todayCreationsCount: 0,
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
  const todayKey = getLocalDateKey();
  const isSameDay = current.todayDate === todayKey;
  const prevTodayAyahs = isSameDay ? current.todayAyahsCount || 0 : 0;
  const prevTodayCreations = isSameDay ? current.todayCreationsCount || 0 : 0;

  const updated: UserEngagementStats = {
    ...current,
    [field]: (current[field] || 0) + amount,
    todayDate: todayKey,
    todayAyahsCount: field === 'ayahsListened' ? prevTodayAyahs + amount : prevTodayAyahs,
    todayCreationsCount:
      field === 'videosExported' || field === 'cardsSaved'
        ? prevTodayCreations + amount
        : prevTodayCreations,
  };
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(ENGAGEMENT_KEY, JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent('quran-engagement-updated', { detail: updated }));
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

// ============================================================================
// 5. MOOD & LIFE-MOMENT CURATED QURAN COLLECTIONS (EMOTIONAL DISCOVERY)
// ============================================================================

export interface MoodPassageCollection {
  id: string;
  label: string;
  emoji: string;
  tagline: string;
  surahId: number;
  surahName: string;
  startAyah: number;
  endAyah: number;
  suggestedTemplateId: string;
}

export const MOOD_COLLECTIONS: MoodPassageCollection[] = [
  {
    id: 'peace',
    label: 'Peace & Calm',
    emoji: '🕊️',
    tagline: 'Hearts find rest in the remembrance of Allah (13:28)',
    surahId: 13,
    surahName: "Ar-Ra'd",
    startAyah: 28,
    endAyah: 29,
    suggestedTemplateId: 'rain-reflection',
  },
  {
    id: 'hope',
    label: 'Hope & Relief',
    emoji: '🌅',
    tagline: 'Verily, with hardship comes ease (94:1–8)',
    surahId: 94,
    surahName: 'Ash-Sharh',
    startAyah: 1,
    endAyah: 8,
    suggestedTemplateId: 'golden-mushaf',
  },
  {
    id: 'protection',
    label: 'Protection',
    emoji: '🛡️',
    tagline: 'Ayat Al-Kursi — The Verse of the Throne (2:255)',
    surahId: 2,
    surahName: 'Al-Baqarah',
    startAyah: 255,
    endAyah: 255,
    suggestedTemplateId: 'tiktok-glass',
  },
  {
    id: 'mercy',
    label: 'Forgiveness',
    emoji: '💚',
    tagline: 'Do not despair of the mercy of Allah (39:53–54)',
    surahId: 39,
    surahName: 'Az-Zumar',
    startAyah: 53,
    endAyah: 54,
    suggestedTemplateId: 'emerald-sanctuary',
  },
  {
    id: 'patience',
    label: 'Patience (Sabr)',
    emoji: '🌿',
    tagline: 'Allah is with those who are patient (2:152–157)',
    surahId: 2,
    surahName: 'Al-Baqarah',
    startAyah: 152,
    endAyah: 157,
    suggestedTemplateId: 'minimal-oled',
  },
  {
    id: 'gratitude',
    label: 'Gratitude',
    emoji: '✨',
    tagline: 'Which favors of your Lord will you deny? (55:1–13)',
    surahId: 55,
    surahName: 'Ar-Rahman',
    startAyah: 1,
    endAyah: 13,
    suggestedTemplateId: 'tiktok-glass',
  },
  {
    id: 'sleep',
    label: 'Before Sleep',
    emoji: '🌙',
    tagline: 'Last two verses of Al-Baqarah (2:285–286)',
    surahId: 2,
    surahName: 'Al-Baqarah',
    startAyah: 285,
    endAyah: 286,
    suggestedTemplateId: 'rain-reflection',
  },
  {
    id: 'duas',
    label: 'Quranic Duas',
    emoji: '🤲',
    tagline: 'Rabbana prayers of the faithful (3:190–194)',
    surahId: 3,
    surahName: "Ali 'Imran",
    startAyah: 190,
    endAyah: 194,
    suggestedTemplateId: 'classic-parchment',
  },
];

// ============================================================================
// 6. VIRAL 1-TAP STARTER RECIPES (FOR EMPTY LIBRARY & QUICK LAUNCH)
// ============================================================================

export interface QuickStartReelRecipe {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  surahId: number;
  startAyah: number;
  endAyah: number;
  templateId: string;
  gradient: string;
}

export const QUICK_START_REEL_RECIPES: QuickStartReelRecipe[] = [
  {
    id: 'kursi-noor',
    title: 'Ayat Al-Kursi',
    subtitle: 'Al-Baqarah 2:255 • TikTok Noor Look',
    badge: 'Most Shared',
    surahId: 2,
    startAyah: 255,
    endAyah: 255,
    templateId: 'tiktok-glass',
    gradient: 'linear-gradient(135deg, #071936 0%, #064E3B 100%)',
  },
  {
    id: 'sharh-gold',
    title: 'With Hardship Comes Ease',
    subtitle: 'Surah Ash-Sharh 94:1–8 • Golden Royalty',
    badge: 'Uplifting',
    surahId: 94,
    startAyah: 1,
    endAyah: 8,
    templateId: 'golden-mushaf',
    gradient: 'linear-gradient(135deg, #3D2006 0%, #140902 100%)',
  },
  {
    id: 'mulk-rain',
    title: 'Evening Peace — Al-Mulk',
    subtitle: 'Surah Al-Mulk 67:1–5 • Rain & Peace',
    badge: 'Night Sunnah',
    surahId: 67,
    startAyah: 1,
    endAyah: 5,
    templateId: 'rain-reflection',
    gradient: 'linear-gradient(135deg, #0C4A6E 0%, #020617 100%)',
  },
];

// ============================================================================
// 7. SHAREABLE DEEP-LINK BUILDER (VIRAL GROWTH LOOP)
// ============================================================================

export function getCanonicalAppOrigin(): string {
  if (
    typeof window !== 'undefined' &&
    window.location?.origin &&
    !window.location.origin.startsWith('capacitor://') &&
    !window.location.origin.startsWith('file://') &&
    !window.location.origin.includes('localhost')
  ) {
    return window.location.origin;
  }
  return (
    process.env.NEXT_PUBLIC_SITE_URL ||
    (typeof window !== 'undefined' &&
    window.location?.origin &&
    !window.location.origin.startsWith('capacitor://') &&
    !window.location.origin.startsWith('file://')
      ? window.location.origin
      : 'https://quranvideostudio.app')
  );
}

export function buildShareableVerseUrl(params: {
  surahId: number;
  startAyah?: number;
  endAyah?: number;
  tab?: 'reader' | 'studio';
  templateId?: string;
}): string {
  const origin = getCanonicalAppOrigin().replace(/\/+$/, '');
  const sp = new URLSearchParams();
  sp.set('surah', String(params.surahId));
  if (params.startAyah) sp.set('ayah', String(params.startAyah));
  if (params.endAyah && params.endAyah !== params.startAyah) {
    sp.set('end', String(params.endAyah));
  }
  if (params.tab) sp.set('tab', params.tab);
  if (params.templateId) sp.set('tpl', params.templateId);
  return `${origin}/?${sp.toString()}`;
}

export function parseAyahRangeString(rangeStr?: string): {
  startAyah?: number;
  endAyah?: number;
} {
  if (!rangeStr) return {};
  const nums = rangeStr.match(/\d+/g);
  if (!nums || nums.length === 0) return {};
  const startAyah = parseInt(nums[0], 10);
  const endAyah = nums.length > 1 ? parseInt(nums[1], 10) : startAyah;
  if (Number.isNaN(startAyah)) return {};
  return {
    startAyah,
    endAyah: Number.isNaN(endAyah) ? startAyah : endAyah,
  };
}

export function isRtlText(text?: string | null): boolean {
  if (!text) return false;
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(text);
}

// ============================================================================
// 8. 30 JUZ QUICK NAVIGATION INDEX
// ============================================================================

export const JUZ_START_INDEX: ReadonlyArray<{
  juz: number;
  surahId: number;
  ayah: number;
  label: string;
}> = [
  { juz: 1, surahId: 1, ayah: 1, label: 'Al-Fatihah 1:1' },
  { juz: 2, surahId: 2, ayah: 142, label: 'Al-Baqarah 2:142' },
  { juz: 3, surahId: 2, ayah: 253, label: 'Al-Baqarah 2:253' },
  { juz: 4, surahId: 3, ayah: 93, label: "Ali 'Imran 3:93" },
  { juz: 5, surahId: 4, ayah: 24, label: 'An-Nisa 4:24' },
  { juz: 6, surahId: 4, ayah: 148, label: 'An-Nisa 4:148' },
  { juz: 7, surahId: 5, ayah: 82, label: "Al-Ma'idah 5:82" },
  { juz: 8, surahId: 6, ayah: 111, label: "Al-An'am 6:111" },
  { juz: 9, surahId: 7, ayah: 88, label: "Al-A'raf 7:88" },
  { juz: 10, surahId: 8, ayah: 41, label: 'Al-Anfal 8:41' },
  { juz: 11, surahId: 9, ayah: 93, label: 'At-Tawbah 9:93' },
  { juz: 12, surahId: 11, ayah: 6, label: 'Hud 11:6' },
  { juz: 13, surahId: 12, ayah: 53, label: 'Yusuf 12:53' },
  { juz: 14, surahId: 15, ayah: 1, label: 'Al-Hijr 15:1' },
  { juz: 15, surahId: 17, ayah: 1, label: 'Al-Isra 17:1' },
  { juz: 16, surahId: 18, ayah: 75, label: 'Al-Kahf 18:75' },
  { juz: 17, surahId: 21, ayah: 1, label: 'Al-Anbya 21:1' },
  { juz: 18, surahId: 23, ayah: 1, label: "Al-Mu'minun 23:1" },
  { juz: 19, surahId: 25, ayah: 21, label: 'Al-Furqan 25:21' },
  { juz: 20, surahId: 27, ayah: 56, label: 'An-Naml 27:56' },
  { juz: 21, surahId: 29, ayah: 46, label: "Al-'Ankabut 29:46" },
  { juz: 22, surahId: 33, ayah: 31, label: 'Al-Ahzab 33:31' },
  { juz: 23, surahId: 36, ayah: 28, label: 'Ya-Sin 36:28' },
  { juz: 24, surahId: 39, ayah: 32, label: 'Az-Zumar 39:32' },
  { juz: 25, surahId: 41, ayah: 47, label: 'Fussilat 41:47' },
  { juz: 26, surahId: 46, ayah: 1, label: 'Al-Ahqaf 46:1' },
  { juz: 27, surahId: 51, ayah: 31, label: 'Adh-Dhariyat 51:31' },
  { juz: 28, surahId: 58, ayah: 1, label: 'Al-Mujadila 58:1' },
  { juz: 29, surahId: 67, ayah: 1, label: 'Al-Mulk 67:1' },
  { juz: 30, surahId: 78, ayah: 1, label: "An-Naba 78:1 (Juz 'Amma)" },
];
