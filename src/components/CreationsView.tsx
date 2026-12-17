'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  ExportedVideoItem,
  ProjectDraft,
  getAllExportedVideos,
  deleteExportedVideo,
  clearAllExportedVideos,
  getAllProjects,
  deleteProject,
  getStorageUsageSummary,
  formatBytes,
} from '@/lib/storage-db';
import { saveVideoToDevice, shareVideo } from '@/lib/video-recorder';
import { VideoConfig } from '@/types/quran';
import {
  BookmarkedAyah,
  QUICK_START_REEL_RECIPES,
  buildShareableVerseUrl,
  parseAyahRangeString,
} from '@/lib/user-engagement';
import { resolveSafeEndAyah } from '@/lib/daily-suggestions';
import { ShareModal } from './ShareModal';
import { useToast } from './ToastProvider';
import {
  Film,
  Download,
  Share2,
  Trash2,
  RotateCcw,
  Sparkles,
  HardDrive,
  Copy,
  Check,
  X,
  ChevronRight,
  FolderKanban,
  FileVideo,
  Clock,
  Mic2,
  BookOpen,
  AlertTriangle,
  Loader2,
  Bookmark,
  Video,
  ArrowRight,
} from 'lucide-react';

function YoutubeIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
    </svg>
  );
}

interface CreationsViewProps {
  onOpenInStudio: (snapshot: {
    chapterId: number;
    verseKeys: string[];
    reciterId?: number;
    translationId?: number;
    videoConfig?: VideoConfig;
  }) => void;
  onGoToStudio: () => void;
  bookmarks?: BookmarkedAyah[];
  onRemoveBookmark?: (verseKey: string) => void;
  onReadBookmark?: (bm: BookmarkedAyah) => void;
  onStartQuickRecipe?: (
    surahId: number,
    startAyah: number,
    endAyah: number,
    templateId?: string
  ) => void;
}

export const CreationsView: React.FC<CreationsViewProps> = ({
  onOpenInStudio,
  onGoToStudio,
  bookmarks = [],
  onRemoveBookmark,
  onReadBookmark,
  onStartQuickRecipe,
}) => {
  const { showToast } = useToast();
  const [activeSubTab, setActiveSubTab] = useState<'videos' | 'drafts' | 'bookmarks'>('videos');
  const [videos, setVideos] = useState<ExportedVideoItem[]>([]);
  const [drafts, setDrafts] = useState<ProjectDraft[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [storageUsage, setStorageUsage] = useState({ videoCount: 0, totalSizeBytes: 0 });

  // Creator Copy Suite & Share modal states
  const [activeYoutubeVideo, setActiveYoutubeVideo] = useState<ExportedVideoItem | null>(null);
  const [activeShareVideo, setActiveShareVideo] = useState<ExportedVideoItem | null>(null);
  const [copiedReels, setCopiedReels] = useState(false);
  const [copiedTitle, setCopiedTitle] = useState(false);
  const [copiedDesc, setCopiedDesc] = useState(false);
  const [copiedArabic, setCopiedArabic] = useState(false);
  const [copiedTrans, setCopiedTrans] = useState(false);

  // Saving / Sharing / In-app Confirm states
  const [actionFeedback, setActionFeedback] = useState<Record<string, string>>({});
  const [isProcessingAction, setIsProcessingAction] = useState<string | null>(null);
  const [isClearConfirmOpen, setIsClearConfirmOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<{
    kind: 'video' | 'draft';
    id: string;
    label: string;
  } | null>(null);

  // Video Object URLs cache
  const [videoUrls, setVideoUrls] = useState<Record<string, string>>({});

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [vids, projs, usage] = await Promise.all([
        getAllExportedVideos(),
        getAllProjects(),
        getStorageUsageSummary(),
      ]);
      setVideos(vids);
      setDrafts(projs);
      setStorageUsage(usage);

      // Create object URLs for blobs
      const urls: Record<string, string> = {};
      vids.forEach((v) => {
        if (v.videoBlob) {
          urls[v.id] = URL.createObjectURL(v.videoBlob);
        }
      });
      setVideoUrls(urls);
    } catch (e) {
      console.error('Failed to load creations:', e);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const videoUrlsRef = React.useRef<Record<string, string>>({});

  useEffect(() => {
    videoUrlsRef.current = videoUrls;
  }, [videoUrls]);

  useEffect(() => {
    let isCancelled = false;
    Promise.all([
      getAllExportedVideos(),
      getAllProjects(),
      getStorageUsageSummary(),
    ])
      .then(([vids, projs, usage]) => {
        if (isCancelled) return;
        setVideos(vids);
        setDrafts(projs);
        setStorageUsage(usage);
        const urls: Record<string, string> = {};
        vids.forEach((v) => {
          if (v.videoBlob) {
            urls[v.id] = URL.createObjectURL(v.videoBlob);
          }
        });
        setVideoUrls(urls);
        setIsLoading(false);
      })
      .catch((e) => {
        if (isCancelled) return;
        console.error('Failed to load creations:', e);
        setIsLoading(false);
      });

    return () => {
      isCancelled = true;
      Object.values(videoUrlsRef.current).forEach((url) => {
        try {
          URL.revokeObjectURL(url);
        } catch {}
      });
    };
  }, []);

  useEffect(() => {
    const hasOpenModal =
      activeYoutubeVideo !== null || isClearConfirmOpen || pendingDelete !== null;
    if (!hasOpenModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveYoutubeVideo(null);
        setIsClearConfirmOpen(false);
        setPendingDelete(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeYoutubeVideo, isClearConfirmOpen, pendingDelete]);

  const handleDeleteVideo = (vid: ExportedVideoItem, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setPendingDelete({
      kind: 'video',
      id: vid.id,
      label: vid.title || vid.chapterName,
    });
  };

  const handleConfirmPendingDelete = async () => {
    if (!pendingDelete) return;
    const { kind, id } = pendingDelete;
    setPendingDelete(null);
    try {
      if (kind === 'video') {
        await deleteExportedVideo(id);
        if (videoUrls[id]) {
          URL.revokeObjectURL(videoUrls[id]);
        }
        showToast({ message: 'Video removed from library', type: 'info' });
      } else {
        await deleteProject(id);
        showToast({ message: 'Draft deleted', type: 'info' });
      }
      await loadData();
    } catch (err) {
      console.error(`Failed to delete ${kind}:`, err);
      showToast({ message: `Failed to delete ${kind}`, type: 'error' });
    }
  };

  const handleClearAll = async () => {
    try {
      await clearAllExportedVideos();
      Object.values(videoUrls).forEach((u) => {
        try {
          URL.revokeObjectURL(u);
        } catch {}
      });
      setIsClearConfirmOpen(false);
      await loadData();
      showToast({ message: 'All exported videos cleared', type: 'success' });
    } catch (err) {
      console.error('Failed to clear videos:', err);
    }
  };

  const handleDeleteDraft = (draft: ProjectDraft, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setPendingDelete({
      kind: 'draft',
      id: draft.id,
      label: draft.title,
    });
  };

  const handleSaveToDevice = async (video: ExportedVideoItem) => {
    const actionKey = `save_${video.id}`;
    setIsProcessingAction(actionKey);
    try {
      const ext = video.mimeType?.includes('webm') || video.videoBlob?.type?.includes('webm') ? 'webm' : 'mp4';
      const url = videoUrls[video.id] || URL.createObjectURL(video.videoBlob);
      const filename = `${video.chapterName.toLowerCase().replace(/\s+/g, '-')}-${video.id}.${ext}`;
      const res = await saveVideoToDevice({
        url,
        filename,
        blob: video.videoBlob,
        durationMs: video.duration ? Math.round(video.duration * 1000) : undefined,
      });
      setActionFeedback((prev) => ({ ...prev, [video.id]: res.message }));
      setTimeout(() => {
        setActionFeedback((prev) => {
          const next = { ...prev };
          delete next[video.id];
          return next;
        });
      }, 4000);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to save to gallery';
      setActionFeedback((prev) => ({
        ...prev,
        [video.id]: message,
      }));
      setTimeout(() => {
        setActionFeedback((prev) => {
          const next = { ...prev };
          delete next[video.id];
          return next;
        });
      }, 4000);
    } finally {
      setIsProcessingAction(null);
    }
  };

  const handleShare = async (video: ExportedVideoItem) => {
    const actionKey = `share_${video.id}`;
    setIsProcessingAction(actionKey);
    try {
      const ext = video.mimeType?.includes('webm') || video.videoBlob?.type?.includes('webm') ? 'webm' : 'mp4';
      const url = videoUrls[video.id] || URL.createObjectURL(video.videoBlob);
      const filename = `${video.chapterName.toLowerCase().replace(/\s+/g, '-')}-${video.id}.${ext}`;
      const res = await shareVideo({
        url,
        filename,
        blob: video.videoBlob,
        durationMs: video.duration ? Math.round(video.duration * 1000) : undefined,
        title: video.youtubeTitle || video.title,
        text: `${video.chapterName} (${video.verseRange}) - ${video.reciterName}`,
      });
      if (res.method === 'fallback') {
        setActiveShareVideo(video);
      }
    } catch (err: unknown) {
      console.warn('Share failed, opening share modal:', err);
      setActiveShareVideo(video);
    } finally {
      setIsProcessingAction(null);
    }
  };

  const copyText = (text: string, setSuccess: (val: boolean) => void) => {
    navigator.clipboard.writeText(text);
    setSuccess(true);
    setTimeout(() => setSuccess(false), 2000);
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-3.5 sm:px-6 py-5 pb-32">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-6 p-4 rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 shadow-sm transition-colors">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-500 text-white flex items-center justify-center shadow-lg shadow-emerald-950/20">
            <Film className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <span>My Library</span>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
                {videos.length} {videos.length === 1 ? 'Video' : 'Videos'}
              </span>
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-2">
              <span className="flex items-center gap-1">
                <HardDrive className="w-3.5 h-3.5 text-slate-400" />
                <span>Storage used: {formatBytes(storageUsage.totalSizeBytes)}</span>
              </span>
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 w-full sm:w-auto">
          {videos.length > 0 && (
            <button
              onClick={() => setIsClearConfirmOpen(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear All Videos</span>
            </button>
          )}

          <button
            onClick={onGoToStudio}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold shadow-md transition-all active:scale-95"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Create New Video</span>
          </button>
        </div>
      </div>

      {/* Sub Tabs: Exported Videos | Saved Drafts | Saved Ayahs */}
      <div className="flex items-center gap-2 mb-6 border-b border-slate-200 dark:border-slate-800 pb-3 overflow-x-auto no-scrollbar">
        <button
          onClick={() => setActiveSubTab('videos')}
          className={`flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap cursor-pointer ${
            activeSubTab === 'videos'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950/20'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white bg-slate-100 dark:bg-slate-800/60'
          }`}
        >
          <FileVideo className="w-4 h-4" />
          <span>Videos</span>
          <span className="ml-0.5 text-[11px] px-1.5 py-0.2 rounded-full bg-black/10 dark:bg-white/15">
            {videos.length}
          </span>
        </button>

        <button
          onClick={() => setActiveSubTab('drafts')}
          className={`flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap cursor-pointer ${
            activeSubTab === 'drafts'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950/20'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white bg-slate-100 dark:bg-slate-800/60'
          }`}
        >
          <FolderKanban className="w-4 h-4" />
          <span>Drafts</span>
          <span className="ml-0.5 text-[11px] px-1.5 py-0.2 rounded-full bg-black/10 dark:bg-white/15">
            {drafts.length}
          </span>
        </button>

        <button
          onClick={() => setActiveSubTab('bookmarks')}
          className={`flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap cursor-pointer ${
            activeSubTab === 'bookmarks'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950/20'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white bg-slate-100 dark:bg-slate-800/60'
          }`}
        >
          <Bookmark className="w-4 h-4" />
          <span>Saved Ayahs</span>
          <span className="ml-0.5 text-[11px] px-1.5 py-0.2 rounded-full bg-black/10 dark:bg-white/15">
            {bookmarks.length}
          </span>
        </button>
      </div>

      {/* Loading state */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
          <p className="text-xs text-slate-400">Loading your creations...</p>
        </div>
      ) : (
        <>
          {/* SubTab 1: Exported Videos */}
          {activeSubTab === 'videos' && (
            <div>
              {videos.length === 0 ? (
                <div className="rounded-3xl bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-6">
                  <div className="text-center max-w-md mx-auto space-y-2">
                    <div className="w-14 h-14 rounded-3xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                      <Sparkles className="w-7 h-7" />
                    </div>
                    <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                      Create Your First Quran Reel in 15 Seconds
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                      Every HD video you export is saved offline right here with 1-click Reels &amp; YouTube captions. Pick a ready-to-go starter below:
                    </p>
                  </div>

                  {/* 3 One-Tap Viral Starter Recipes */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {QUICK_START_REEL_RECIPES.map((recipe) => (
                      <button
                        key={recipe.id}
                        type="button"
                        onClick={() => {
                          if (onStartQuickRecipe) {
                            onStartQuickRecipe(
                              recipe.surahId,
                              recipe.startAyah,
                              recipe.endAyah,
                              recipe.templateId
                            );
                          } else {
                            onGoToStudio();
                          }
                        }}
                        style={{ background: recipe.gradient }}
                        className="relative p-4 rounded-2xl text-left text-white shadow-md hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer flex flex-col justify-between min-h-[118px] border border-white/10"
                      >
                        <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-black/35 backdrop-blur-xs w-fit">
                          {recipe.badge}
                        </span>
                        <div className="mt-3">
                          <div className="text-sm font-extrabold leading-tight">
                            {recipe.title}
                          </div>
                          <div className="text-[11px] text-white/80 mt-0.5 flex items-center justify-between gap-2">
                            <span className="truncate">{recipe.subtitle}</span>
                            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>

                  <div className="text-center">
                    <button
                      onClick={onGoToStudio}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs sm:text-sm shadow-lg shadow-emerald-950/20 active:scale-95 transition-all cursor-pointer"
                    >
                      <Video className="w-4 h-4" />
                      <span>Open Blank Video Studio</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                  {videos.map((vid) => {
                    const videoUrl = videoUrls[vid.id];
                    const feedback = actionFeedback[vid.id];
                    const dateStr = new Date(vid.createdAt).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    });

                    return (
                      <div
                        key={vid.id}
                        className="flex flex-col bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-sm hover:shadow-md transition-all group"
                      >
                        {/* Video Player Preview */}
                        <div className="relative w-full aspect-[9/16] max-h-[380px] bg-black overflow-hidden flex items-center justify-center">
                          {videoUrl ? (
                            <video
                              src={videoUrl}
                              controls
                              playsInline
                              preload="metadata"
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <div className="text-xs text-slate-500">Preview not available</div>
                          )}

                          {/* File size & format badge */}
                          <div className="absolute top-3 left-3 px-2 py-1 rounded-lg bg-black/70 backdrop-blur-md text-white text-[10px] font-mono font-bold flex items-center gap-1.5 shadow">
                            <FileVideo className="w-3 h-3 text-emerald-400" />
                            <span>{formatBytes(vid.size)}</span>
                          </div>

                          {/* Delete button */}
                          <button
                            onClick={(e) => handleDeleteVideo(vid, e)}
                            title="Delete video"
                            className="absolute top-3 right-3 p-2 rounded-xl bg-black/70 backdrop-blur-md text-slate-300 hover:text-rose-400 transition-colors shadow cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Video Details & Actions */}
                        <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white line-clamp-1">
                                {vid.title || vid.chapterName}
                              </h3>
                            </div>

                            <div className="flex flex-wrap items-center gap-y-1 gap-x-2 mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                              <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                                <BookOpen className="w-3 h-3" />
                                <span>{vid.verseRange}</span>
                              </span>
                              <span>•</span>
                              <span className="flex items-center gap-1">
                                <Mic2 className="w-3 h-3" />
                                <span className="truncate max-w-[120px]">{vid.reciterName}</span>
                              </span>
                            </div>

                            <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              <span>{dateStr}</span>
                            </div>
                          </div>

                          {/* Feedback Banner if any */}
                          {feedback && (
                            <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 text-center animate-in fade-in">
                              {feedback}
                            </div>
                          )}

                          {/* Action Buttons Grid */}
                          <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-slate-800/80">
                            <div className="flex items-center gap-2">
                              {/* Save to Device Gallery */}
                              <button
                                onClick={() => handleSaveToDevice(vid)}
                                disabled={isProcessingAction === `save_${vid.id}`}
                                className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold border border-slate-200 dark:border-slate-700 transition-colors disabled:opacity-60"
                              >
                                {isProcessingAction === `save_${vid.id}` ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-500" />
                                ) : (
                                  <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                )}
                                <span>Save</span>
                              </button>

                              {/* Share */}
                              <button
                                onClick={() => handleShare(vid)}
                                disabled={isProcessingAction === `share_${vid.id}`}
                                className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold border border-slate-200 dark:border-slate-700 transition-colors disabled:opacity-60"
                              >
                                {isProcessingAction === `share_${vid.id}` ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-500" />
                                ) : (
                                  <Share2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                )}
                                <span>Share</span>
                              </button>

                              {/* YouTube Suite */}
                              <button
                                onClick={() => setActiveYoutubeVideo(vid)}
                                title="Open YouTube Creator Copy Suite"
                                className="p-2 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/70 border border-red-200 dark:border-red-900/50 transition-colors"
                              >
                                <YoutubeIcon className="w-4 h-4" />
                              </button>
                            </div>

                            {/* Re-edit in Studio */}
                            {vid.projectSnapshot && (
                              <button
                                onClick={() => onOpenInStudio(vid.projectSnapshot!)}
                                className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 text-xs font-bold border border-emerald-200 dark:border-emerald-800/60 transition-colors"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Re-edit in Studio</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* SubTab 2: Saved Drafts */}
          {activeSubTab === 'drafts' && (
            <div>
              {drafts.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 px-4 text-center rounded-3xl bg-white dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800">
                  <div className="w-16 h-16 rounded-3xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-4">
                    <FolderKanban className="w-8 h-8" />
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mb-1">
                    No Saved Project Drafts
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mb-6">
                    You can save ongoing projects with custom names inside the Studio header to work on multiple Quran video concepts at once.
                  </p>
                  <button
                    onClick={onGoToStudio}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-bold text-xs sm:text-sm shadow-lg shadow-emerald-950/20 active:scale-95 transition-all"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Go to Studio</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {drafts.map((draft) => (
                    <div
                      key={draft.id}
                      className="p-4 rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between space-y-3"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="font-bold text-sm text-slate-900 dark:text-white line-clamp-1">
                            {draft.title}
                          </h4>
                          <button
                            onClick={(e) => handleDeleteDraft(draft, e)}
                            className="text-slate-400 hover:text-rose-500 p-1 cursor-pointer"
                            title="Delete draft"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="mt-2 text-xs space-y-1 text-slate-500 dark:text-slate-400">
                          <div className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                            <BookOpen className="w-3 h-3" />
                            <span>Surah #{draft.chapterId} • {draft.chapterName}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <Mic2 className="w-3 h-3" />
                            <span>{draft.reciterName}</span>
                          </div>
                          <div>{draft.verseKeys.length} verses selected</div>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                        <button
                          onClick={() =>
                            onOpenInStudio({
                              chapterId: draft.chapterId,
                              verseKeys: draft.verseKeys,
                              reciterId: draft.reciterId,
                              translationId: draft.translationId,
                              videoConfig: draft.videoConfig,
                            })
                          }
                          className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-sm active:scale-95"
                        >
                          <span>Open in Studio</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          {/* SubTab 3: Saved Ayahs (Bookmarks) */}
          {activeSubTab === 'bookmarks' && (
            <div>
              {bookmarks.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 px-4 text-center rounded-3xl bg-white dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800">
                  <div className="w-14 h-14 rounded-3xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-4">
                    <Bookmark className="w-7 h-7" />
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mb-1">
                    No Bookmarked Ayahs Yet
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mb-5">
                    Tap the bookmark icon on any verse in the Reader to build your personal collection of inspiring Ayahs for reflection and video Reels.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {bookmarks.map((bm) => (
                    <div
                      key={bm.verseKey}
                      className="p-4 rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-700 dark:text-emerald-400">
                            <Bookmark className="w-3.5 h-3.5 fill-current text-amber-500" />
                            <span>
                              Surah {bm.chapterName} • Ayah {bm.verseNumber}
                            </span>
                          </span>
                          {onRemoveBookmark && (
                            <button
                              type="button"
                              onClick={() => onRemoveBookmark(bm.verseKey)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                              title="Remove bookmark"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <div
                          dir="rtl"
                          className="font-quran text-right text-xl text-slate-900 dark:text-amber-100 leading-loose line-clamp-2"
                        >
                          {bm.arabicSnippet}
                        </div>
                        {bm.translationSnippet && (
                          <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                            {bm.translationSnippet}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        {onReadBookmark && (
                          <button
                            type="button"
                            onClick={() => onReadBookmark(bm)}
                            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer"
                          >
                            <BookOpen className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            <span>Read</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            const safeEnd = resolveSafeEndAyah(
                              bm.chapterId,
                              bm.verseNumber,
                              bm.verseNumber
                            );
                            if (onStartQuickRecipe) {
                              onStartQuickRecipe(bm.chapterId, bm.verseNumber, safeEnd);
                            } else {
                              onGoToStudio();
                            }
                          }}
                          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-xs active:scale-95 cursor-pointer"
                        >
                          <Video className="w-3.5 h-3.5" />
                          <span>Make Reel</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* YouTube & Socials Creator Suite Modal */}
      {activeYoutubeVideo && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in"
          onClick={() => setActiveYoutubeVideo(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-3xl shadow-2xl p-5 sm:p-6 max-h-[90vh] overflow-y-auto"
          >
            <button
              onClick={() => setActiveYoutubeVideo(null)}
              className="absolute top-4 right-4 p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-200 dark:border-slate-800 text-sm font-bold text-red-600 dark:text-red-400">
              <YoutubeIcon className="w-5 h-5" />
              <span>Reels, TikTok &amp; YouTube Copy Suite</span>
            </div>

            <div className="space-y-4">
              {/* TikTok & Instagram Reels Caption */}
              <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-emerald-800 dark:text-emerald-300">
                  <span>TikTok &amp; Instagram Reels Caption:</span>
                  <button
                    onClick={() => {
                      const parsedRange = parseAyahRangeString(activeYoutubeVideo.verseRange);
                      const link = buildShareableVerseUrl({
                        surahId: activeYoutubeVideo.chapterId,
                        startAyah: parsedRange.startAyah,
                        endAyah: parsedRange.endAyah,
                        tab: 'studio',
                      });
                      copyText(
                        `📖 Surah ${activeYoutubeVideo.chapterName} (${activeYoutubeVideo.verseRange}) • Recited by ${activeYoutubeVideo.reciterName}\n\n${activeYoutubeVideo.fullTranslationText.slice(0, 200)}${activeYoutubeVideo.fullTranslationText.length > 200 ? '...' : ''}\n\n✨ ${link}\n#Quran #IslamicReminder #QuranRecitation #QuranTok #DailyAyah #Reels`,
                        setCopiedReels
                      );
                    }}
                    className="flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold cursor-pointer"
                  >
                    {copiedReels ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedReels ? 'Copied!' : 'Copy Reels Caption'}</span>
                  </button>
                </div>
                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-800/80 text-xs text-slate-800 dark:text-slate-200 select-text whitespace-pre-line">
                  {`📖 Surah ${activeYoutubeVideo.chapterName} (${activeYoutubeVideo.verseRange}) • ${activeYoutubeVideo.reciterName}\n#Quran #IslamicReminder #QuranRecitation #QuranTok #DailyAyah`}
                </div>
              </div>

              {/* Title */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <span>Video Title:</span>
                  <button
                    onClick={() => copyText(activeYoutubeVideo.youtubeTitle, setCopiedTitle)}
                    className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold"
                  >
                    {copiedTitle ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedTitle ? 'Copied!' : 'Copy'}</span>
                  </button>
                </div>
                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-800/80 text-xs text-slate-900 dark:text-white font-medium select-text">
                  {activeYoutubeVideo.youtubeTitle}
                </div>
              </div>

              {/* Arabic Text */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <span>Arabic Text:</span>
                  <button
                    onClick={() => copyText(activeYoutubeVideo.fullArabicText, setCopiedArabic)}
                    className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold"
                  >
                    {copiedArabic ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedArabic ? 'Copied!' : 'Copy'}</span>
                  </button>
                </div>
                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-800/80 text-right font-quran text-base text-emerald-950 dark:text-amber-200 select-text max-h-24 overflow-y-auto leading-loose">
                  {activeYoutubeVideo.fullArabicText}
                </div>
              </div>

              {/* Translation */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <span>Translation:</span>
                  <button
                    onClick={() => copyText(activeYoutubeVideo.fullTranslationText, setCopiedTrans)}
                    className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold"
                  >
                    {copiedTrans ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedTrans ? 'Copied!' : 'Copy'}</span>
                  </button>
                </div>
                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-800/80 text-xs text-slate-800 dark:text-slate-200 select-text max-h-24 overflow-y-auto whitespace-pre-line">
                  {activeYoutubeVideo.fullTranslationText}
                </div>
              </div>

              {/* Description */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <span>Full Description &amp; Hashtags:</span>
                  <button
                    onClick={() => copyText(activeYoutubeVideo.youtubeDescription, setCopiedDesc)}
                    className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold"
                  >
                    {copiedDesc ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedDesc ? 'Copied!' : 'Copy'}</span>
                  </button>
                </div>
                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-800/80 text-[11px] font-mono text-slate-600 dark:text-slate-400 select-text max-h-24 overflow-y-auto whitespace-pre-line">
                  {activeYoutubeVideo.youtubeDescription}
                </div>
              </div>
            </div>

            <div className="mt-5 text-center">
              <button
                onClick={() => setActiveYoutubeVideo(null)}
                className="px-6 py-2 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal to Clear All Videos */}
      {isClearConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Clear All Exported Videos"
          onClick={() => setIsClearConfirmOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 text-center space-y-4 shadow-2xl"
          >
            <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-500 mx-auto flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-base font-bold text-slate-900 dark:text-white">
                Clear All Exported Videos?
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                This will delete all {videos.length} videos from your app library and free up {formatBytes(storageUsage.totalSizeBytes)} of storage. This cannot be undone.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setIsClearConfirmOpen(false)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                onClick={handleClearAll}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
              >
                Yes, Clear All
              </button>
            </div>
          </div>
        </div>
      )}

      {/* In-App Confirmation Modal for Deleting a Single Video or Draft */}
      {pendingDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in"
          onClick={() => setPendingDelete(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 text-center space-y-4 shadow-2xl"
          >
            <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-500 mx-auto flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-base font-bold text-slate-900 dark:text-white">
                Delete {pendingDelete.kind === 'video' ? 'Exported Video' : 'Saved Draft'}?
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                &ldquo;{pendingDelete.label}&rdquo; will be permanently removed from your local library.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setPendingDelete(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmPendingDelete}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Share Modal (WhatsApp, Telegram, X, Facebook, Download) */}
      {activeShareVideo && (
        <ShareModal
          isOpen={!!activeShareVideo}
          onClose={() => setActiveShareVideo(null)}
          videoUrl={videoUrls[activeShareVideo.id] || URL.createObjectURL(activeShareVideo.videoBlob)}
          videoBlob={activeShareVideo.videoBlob}
          filename={`${activeShareVideo.chapterName.toLowerCase().replace(/\s+/g, '-')}-${activeShareVideo.id}.mp4`}
          title={activeShareVideo.youtubeTitle || activeShareVideo.title}
          text={`${activeShareVideo.chapterName} (${activeShareVideo.verseRange}) - ${activeShareVideo.reciterName}`}
          surahId={activeShareVideo.chapterId}
          surahName={activeShareVideo.chapterName}
          ayahRange={activeShareVideo.verseRange}
          reciterName={activeShareVideo.reciterName}
        />
      )}
    </div>
  );
};
