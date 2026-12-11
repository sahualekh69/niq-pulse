import React, { useEffect, useRef, useState } from 'react';
import {
  Heart,
  MessageCircle,
  Send,
  Volume2,
  VolumeX,
  Play,
  Pause,
  Music2,
  Plus,
  Trash2,
  X,
  Eye,
  Youtube,
  Search,
  RefreshCw,
  Share2,
} from 'lucide-react';
import type { Comment, Reel, UserProfile } from '../types/niq';
import { Avatar } from './Avatar';
import {
  extractYouTubeVideoId,
  formatCompactNumber,
  formatRelativeTime,
  getYouTubeEmbedUrl,
} from '../lib/media';
import {
  addReelComment,
  createReel,
  deleteReel,
  getReelComments,
  hasUserLikedReel,
  incrementReelView,
  toggleReelLike,
} from '../services/niqService';

interface ReelsViewProps {
  me: UserProfile;
  reels: Reel[];
  blockedIds: Set<string>;
  onOpenCreateReel: () => void;
  onOpenProfile: (uid: string) => void;
  onShareReel: (reel: Reel) => void;
}

interface YouTubeShortItem {
  videoId: string;
  title: string;
  channelName: string;
  channelId: string;
  thumbnailUrl: string;
  shortsUrl: string;
  views: number;
  likes: number;
  publishedAt: string;
}

const ReelCard: React.FC<{
  reel: Reel;
  me: UserProfile;
  muted: boolean;
  onToggleMute: () => void;
  onOpenProfile: (uid: string) => void;
  onShareReel: (reel: Reel) => void;
}> = ({ reel, me, muted, onToggleMute, onOpenProfile, onShareReel }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const ytVideoId = extractYouTubeVideoId(reel.videoUrl);
  const [playing, setPlaying] = useState(true);
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(reel.likesCount);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [commentText, setCommentText] = useState('');
  const viewedOnce = useRef(false);

  useEffect(() => {
    setLikeCount(reel.likesCount);
  }, [reel.likesCount]);

  useEffect(() => {
    let active = true;
    hasUserLikedReel(reel.id, me.uid)
      .then((res) => {
        if (active) setLiked(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [reel.id, me.uid]);

  useEffect(() => {
    if (ytVideoId) return;
    const el = videoRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.play().catch(() => {});
          setPlaying(true);
          if (!viewedOnce.current) {
            viewedOnce.current = true;
            void incrementReelView(reel.id);
          }
        } else {
          el.pause();
          setPlaying(false);
        }
      },
      { threshold: 0.6 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [reel.id, ytVideoId]);

  const togglePlay = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
      setPlaying(true);
    } else {
      el.pause();
      setPlaying(false);
    }
  };

  const handleLike = async () => {
    const prev = liked;
    setLiked(!prev);
    setLikeCount((c) => Math.max(0, c + (!prev ? 1 : -1)));
    try {
      await toggleReelLike(reel, me);
    } catch {
      setLiked(prev);
      setLikeCount((c) => Math.max(0, c + (prev ? 1 : -1)));
    }
  };

  const openComments = async () => {
    setCommentsOpen(true);
    const list = await getReelComments(reel.id);
    setComments(list);
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    const text = commentText.trim();
    setCommentText('');
    const created = await addReelComment(reel, me, text);
    setComments((prev) => [...prev, created]);
  };

  return (
    <div className="relative snap-start h-[calc(100vh-180px)] sm:h-[680px] w-full max-w-[410px] mx-auto rounded-3xl overflow-hidden bg-black border border-zinc-800 shrink-0">
      {ytVideoId ? (
        <iframe
          src={getYouTubeEmbedUrl(ytVideoId)}
          title={reel.caption || 'YouTube Short'}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="w-full h-full border-0"
        />
      ) : (
        <video
          ref={videoRef}
          src={reel.videoUrl}
          poster={reel.posterUrl || undefined}
          loop
          muted={muted}
          playsInline
          onClick={togglePlay}
          className="w-full h-full object-cover cursor-pointer"
        />
      )}

      {/* Contrast Scrim */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/35" />

      {!ytVideoId && !playing && (
        <button
          type="button"
          onClick={togglePlay}
          aria-label="Play reel"
          className="absolute inset-0 m-auto w-16 h-16 rounded-full bg-black/55 backdrop-blur-md text-white flex items-center justify-center"
        >
          <Play className="w-7 h-7 fill-white ml-0.5" />
        </button>
      )}

      {/* Top Controls */}
      <div className="pointer-events-none absolute top-4 left-4 right-4 flex items-center justify-between text-white">
        <div className="pointer-events-auto inline-flex items-center gap-1.5 text-xs font-medium bg-black/55 backdrop-blur-md px-3 py-1.5 rounded-full tabular-nums">
          {ytVideoId ? <Youtube className="w-3.5 h-3.5 text-rose-500" /> : <Eye className="w-3.5 h-3.5" />}
          <span>{ytVideoId ? 'YouTube Short' : formatCompactNumber(reel.viewsCount)}</span>
        </div>
        {!ytVideoId && (
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={playing ? 'Pause' : 'Play'}
              className="min-h-[40px] min-w-[40px] rounded-full bg-black/45 backdrop-blur-md flex items-center justify-center"
            >
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute' : 'Mute'}
              className="min-h-[40px] min-w-[40px] rounded-full bg-black/45 backdrop-blur-md flex items-center justify-center"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        )}
      </div>

      {/* Right Rail Actions */}
      <div className="absolute right-3 bottom-12 flex flex-col items-center gap-4 text-white">
        <button
          type="button"
          onClick={handleLike}
          className="flex flex-col items-center gap-1 min-h-[44px] min-w-[44px]"
        >
          <div className="w-11 h-11 rounded-full bg-black/45 backdrop-blur-md flex items-center justify-center">
            <Heart className={`w-5 h-5 ${liked ? 'text-rose-500 fill-rose-500' : 'text-white'}`} />
          </div>
          <span className="text-xs font-semibold tabular-nums">{formatCompactNumber(likeCount)}</span>
        </button>

        <button
          type="button"
          onClick={openComments}
          className="flex flex-col items-center gap-1 min-h-[44px] min-w-[44px]"
        >
          <div className="w-11 h-11 rounded-full bg-black/45 backdrop-blur-md flex items-center justify-center">
            <MessageCircle className="w-5 h-5" />
          </div>
          <span className="text-xs font-semibold tabular-nums">
            {formatCompactNumber(comments.length > 0 ? comments.length : reel.commentsCount)}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onShareReel(reel)}
          className="flex flex-col items-center gap-1 min-h-[44px] min-w-[44px]"
          aria-label="Share reel"
        >
          <div className="w-11 h-11 rounded-full bg-black/45 backdrop-blur-md flex items-center justify-center">
            <Send className="w-5 h-5" />
          </div>
          <span className="text-xs font-medium">Share</span>
        </button>

        {reel.authorId === me.uid && (
          <button
            type="button"
            onClick={() => deleteReel(reel.id)}
            aria-label="Delete reel"
            className="w-11 h-11 rounded-full bg-black/45 backdrop-blur-md flex items-center justify-center text-rose-400"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Bottom Info */}
      <div className="pointer-events-none absolute left-4 right-16 bottom-12 text-white space-y-2">
        <button
          type="button"
          onClick={() => onOpenProfile(reel.authorId)}
          className="pointer-events-auto flex items-center gap-2.5 text-left"
        >
          <Avatar src={reel.authorAvatar} username={reel.authorUsername} size="sm" />
          <span className="text-sm font-semibold">@{reel.authorUsername}</span>
        </button>
        {reel.caption && <p className="text-xs text-zinc-100 line-clamp-2">{reel.caption}</p>}
        <p className="text-[11px] text-zinc-300 flex items-center gap-1.5">
          <Music2 className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{reel.audioTrack}</span>
        </p>
      </div>

      {/* Comments Sheet */}
      {commentsOpen && (
        <div className="absolute inset-x-0 bottom-0 h-[62%] bg-zinc-950/95 backdrop-blur-xl border-t border-zinc-800 rounded-t-3xl p-4 flex flex-col z-20">
          <div className="flex items-center justify-between pb-3 border-b border-zinc-800 text-white">
            <span className="text-sm font-semibold">Reel Comments</span>
            <button type="button" onClick={() => setCommentsOpen(false)} aria-label="Close comments">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto py-3 space-y-3">
            {comments.length === 0 ? (
              <p className="text-xs text-zinc-400 text-center py-6">No comments yet.</p>
            ) : (
              comments.map((c) => (
                <div key={c.id} className="flex items-start gap-2.5 text-xs text-white">
                  <Avatar src={c.authorAvatar} username={c.authorUsername} size="xs" />
                  <div>
                    <span className="font-semibold mr-1.5">{c.authorUsername}</span>
                    <span className="text-zinc-200">{c.text}</span>
                    <p className="text-[10px] text-zinc-500 mt-0.5">{formatRelativeTime(c.createdAt)}</p>
                  </div>
                </div>
              ))
            )}
          </div>
          <form onSubmit={handleAddComment} className="flex items-center gap-2 pt-2 border-t border-zinc-800">
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Add a comment..."
              className="flex-1 px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs text-white"
            />
            <button
              type="submit"
              disabled={!commentText.trim()}
              className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold disabled:opacity-40"
            >
              Post
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

const YouTubeShortCard: React.FC<{
  item: YouTubeShortItem;
  onSaveToNiqReels: (item: YouTubeShortItem) => Promise<void>;
}> = ({ item, onSaveToNiqReels }) => {
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveToNiqReels(item);
      setSaved(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="relative snap-start h-[calc(100vh-180px)] sm:h-[680px] w-full max-w-[410px] mx-auto rounded-3xl overflow-hidden bg-black border border-zinc-800 shrink-0">
      <iframe
        src={getYouTubeEmbedUrl(item.videoId)}
        title={item.title}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
        className="w-full h-full border-0"
      />

      <div className="pointer-events-none absolute top-4 left-4 right-4 flex items-center justify-between text-white">
        <div className="inline-flex items-center gap-1.5 text-xs font-medium bg-black/65 backdrop-blur-md px-3 py-1.5 rounded-full">
          <Youtube className="w-3.5 h-3.5 text-rose-500" />
          <span>YouTube Shorts</span>
          {item.views > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{formatCompactNumber(item.views)} views</span>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || saved}
          className="pointer-events-auto min-h-[36px] px-3 py-1.5 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-75"
        >
          <Share2 className="w-3.5 h-3.5" />
          <span>{saved ? 'Posted to NIQ' : saving ? 'Posting...' : 'Repost to NIQ'}</span>
        </button>
      </div>

      <div className="pointer-events-none absolute left-4 right-4 bottom-12 bg-black/55 backdrop-blur-sm rounded-2xl p-3 text-white space-y-1">
        <p className="text-xs font-semibold text-rose-400">{item.channelName}</p>
        <p className="text-xs text-zinc-100 line-clamp-2">{item.title}</p>
      </div>
    </div>
  );
};

export const ReelsView: React.FC<ReelsViewProps> = ({
  me,
  reels,
  blockedIds,
  onOpenCreateReel,
  onOpenProfile,
  onShareReel,
}) => {
  const [muted, setMuted] = useState(true);
  const [sourceTab, setSourceTab] = useState<'all' | 'niq' | 'youtube'>('all');
  const [ytShorts, setYtShorts] = useState<YouTubeShortItem[]>([]);
  const [loadingYt, setLoadingYt] = useState(true);
  const [ytQuery, setYtQuery] = useState('');

  const visibleReels = reels.filter((r) => !blockedIds.has(r.authorId));

  const fetchYouTubeShorts = async (searchText = '') => {
    setLoadingYt(true);
    try {
      const qs = searchText.trim() ? `?q=${encodeURIComponent(searchText.trim())}` : '';
      const resp = await fetch(`/api/youtube/shorts${qs}`);
      if (resp.ok) {
        const data = (await resp.json()) as { items?: YouTubeShortItem[] };
        setYtShorts(Array.isArray(data.items) ? data.items : []);
      }
    } catch {
      // Keep existing shorts list if offline
    } finally {
      setLoadingYt(false);
    }
  };

  useEffect(() => {
    void fetchYouTubeShorts();
  }, []);

  const handleSaveYtToReels = async (item: YouTubeShortItem) => {
    await createReel({
      author: me,
      videoUrl: item.shortsUrl,
      posterUrl: item.thumbnailUrl,
      caption: item.title,
      audioTrack: `YouTube Shorts · ${item.channelName}`,
    });
  };

  return (
    <div className="py-4 px-3 sm:px-0 space-y-4">
      <div className="flex items-center justify-between max-w-[410px] mx-auto">
        <div>
          <h2 className="font-display text-lg font-bold">NIQ Pulse Reels</h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Vertical Reels &amp; live YouTube Shorts
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenCreateReel}
          className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>New Reel</span>
        </button>
      </div>

      {/* Source Switcher */}
      <div className="max-w-[410px] mx-auto space-y-2.5">
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900">
          <button
            type="button"
            onClick={() => setSourceTab('all')}
            className={`py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              sourceTab === 'all'
                ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-sm'
                : 'text-zinc-500'
            }`}
          >
            For You
          </button>
          <button
            type="button"
            onClick={() => setSourceTab('youtube')}
            className={`py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
              sourceTab === 'youtube'
                ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-sm'
                : 'text-zinc-500'
            }`}
          >
            <Youtube className="w-3.5 h-3.5 text-rose-500" />
            <span>YT Shorts</span>
          </button>
          <button
            type="button"
            onClick={() => setSourceTab('niq')}
            className={`py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              sourceTab === 'niq'
                ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-sm'
                : 'text-zinc-500'
            }`}
          >
            NIQ ({visibleReels.length})
          </button>
        </div>

        {sourceTab === 'youtube' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void fetchYouTubeShorts(ytQuery);
            }}
            className="flex items-center gap-2"
          >
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={ytQuery}
                onChange={(e) => setYtQuery(e.target.value)}
                placeholder="Filter YouTube Shorts..."
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs"
              />
            </div>
            <button
              type="button"
              onClick={() => void fetchYouTubeShorts(ytQuery)}
              aria-label="Refresh YouTube Shorts"
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900"
            >
              <RefreshCw className={`w-4 h-4 ${loadingYt ? 'animate-spin' : ''}`} />
            </button>
          </form>
        )}
      </div>

      {/* Reels & YouTube Shorts Feed */}
      <div className="snap-y snap-mandatory space-y-6">
        {(sourceTab === 'all' || sourceTab === 'niq') &&
          visibleReels.map((reel) => (
            <ReelCard
              key={reel.id}
              reel={reel}
              me={me}
              muted={muted}
              onToggleMute={() => setMuted((m) => !m)}
              onOpenProfile={onOpenProfile}
              onShareReel={onShareReel}
            />
          ))}

        {(sourceTab === 'all' || sourceTab === 'youtube') &&
          ytShorts.map((yt) => (
            <YouTubeShortCard
              key={yt.videoId}
              item={yt}
              onSaveToNiqReels={handleSaveYtToReels}
            />
          ))}
      </div>

      {sourceTab === 'niq' && visibleReels.length === 0 && (
        <div className="max-w-[410px] mx-auto rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 text-center space-y-4">
          <p className="text-sm font-medium">No NIQ Reels published yet</p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Upload a vertical video or paste any YouTube Shorts link to share it here.
          </p>
          <button
            type="button"
            onClick={onOpenCreateReel}
            className="px-5 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-semibold"
          >
            Create first Reel
          </button>
        </div>
      )}

      {sourceTab === 'youtube' && !loadingYt && ytShorts.length === 0 && (
        <div className="max-w-[410px] mx-auto rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 text-center space-y-3">
          <p className="text-sm font-medium">No matching YouTube Shorts</p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Clear the filter or paste any YouTube Shorts URL directly via New Reel.
          </p>
        </div>
      )}
    </div>
  );
};
