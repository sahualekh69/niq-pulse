import React, { useEffect, useState } from 'react';
import { Search, Play, Heart, MessageCircle, X, Lock, UserPlus, UserCheck, Clock } from 'lucide-react';
import type { Post, Reel, UserProfile } from '../types/niq';
import { Avatar } from './Avatar';
import { formatCompactNumber } from '../lib/media';
import {
  cancelFollowRequest,
  followOrRequestUser,
  getPendingRequestStatus,
  searchUsers,
  unfollowUser,
} from '../services/niqService';
import { PostCard } from './PostCard';

interface SearchExploreViewProps {
  me: UserProfile;
  posts: Post[];
  reels: Reel[];
  followingIds: Set<string>;
  blockedIds: Set<string>;
  savedPostIds: Set<string>;
  onFollowChanged: () => void;
  onToggleSaved: (postId: string, saved: boolean) => void;
  onOpenProfile: (uid: string) => void;
  onOpenReels: () => void;
  onSharePost: (post: Post) => void;
  onAuthorBlocked: (uid: string) => void;
}

const EXPLORE_FILTERS = ['All', 'Photography', 'Design', 'Music', 'Lifestyle', 'Architecture', 'Video'];

export const SearchExploreView: React.FC<SearchExploreViewProps> = ({
  me,
  posts,
  reels,
  followingIds,
  blockedIds,
  savedPostIds,
  onFollowChanged,
  onToggleSaved,
  onOpenProfile,
  onOpenReels,
  onSharePost,
  onAuthorBlocked,
}) => {
  const [queryText, setQueryText] = useState('');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);
  const [pendingUids, setPendingUids] = useState<Set<string>>(new Set());

  useEffect(() => {
    let active = true;
    setLoadingUsers(true);
    const timer = window.setTimeout(async () => {
      try {
        const list = await searchUsers(queryText, 24);
        if (!active) return;
        const filtered = list.filter((u) => u.uid !== me.uid && !blockedIds.has(u.uid));
        setUsers(filtered);
        // Check pending requests for private accounts
        const privates = filtered.filter((u) => u.isPrivate && !followingIds.has(u.uid));
        const checks = await Promise.all(
          privates.map(async (u) => ({
            uid: u.uid,
            pending: await getPendingRequestStatus(u.uid, me.uid).catch(() => false),
          }))
        );
        if (!active) return;
        const nextPending = new Set<string>();
        checks.forEach((c) => {
          if (c.pending) nextPending.add(c.uid);
        });
        setPendingUids(nextPending);
      } finally {
        if (active) setLoadingUsers(false);
      }
    }, 180);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [queryText, me.uid, blockedIds, followingIds]);

  const handleFollowAction = async (target: UserProfile) => {
    if (followingIds.has(target.uid)) {
      await unfollowUser(me.uid, target.uid);
      onFollowChanged();
      return;
    }
    if (pendingUids.has(target.uid)) {
      await cancelFollowRequest(me.uid, target.uid);
      setPendingUids((prev) => {
        const next = new Set(prev);
        next.delete(target.uid);
        return next;
      });
      return;
    }
    const result = await followOrRequestUser(me, target);
    if (result === 'requested') {
      setPendingUids((prev) => new Set(prev).add(target.uid));
    } else {
      onFollowChanged();
    }
  };

  const visiblePosts = posts
    .filter((p) => !blockedIds.has(p.authorId))
    .filter((p) => {
      if (categoryFilter === 'All') return true;
      if (categoryFilter === 'Video') return p.mediaType === 'video';
      return p.category.toLowerCase() === categoryFilter.toLowerCase();
    })
    .filter((p) => {
      if (!queryText.trim()) return true;
      const q = queryText.toLowerCase();
      return (
        p.caption.toLowerCase().includes(q) ||
        p.authorUsername.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q)
      );
    });

  return (
    <div className="space-y-6 pb-8">
      {/* Search Bar */}
      <div className="px-4 sm:px-0 pt-4">
        <div className="relative">
          <Search className="w-4 h-4 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search people by @username or explore captions..."
            className="w-full pl-11 pr-4 py-3 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
          />
        </div>
      </div>

      {/* People Results */}
      <section className="px-4 sm:px-0 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-zinc-500 dark:text-zinc-400">
            {queryText.trim() ? 'Matching Creators' : 'People on NIQ'}
          </h2>
          {loadingUsers && <span className="text-xs text-zinc-400">Searching...</span>}
        </div>

        {users.length === 0 && !loadingUsers ? (
          <p className="text-sm text-zinc-500 py-3">
            No matching accounts found yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {users.slice(0, queryText.trim() ? 12 : 6).map((user) => {
              const isFollowing = followingIds.has(user.uid);
              const isPending = pendingUids.has(user.uid);
              return (
                <div
                  key={user.uid}
                  className="flex items-center justify-between gap-3 p-3 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900"
                >
                  <button
                    type="button"
                    onClick={() => onOpenProfile(user.uid)}
                    className="flex items-center gap-3 min-w-0 text-left flex-1"
                  >
                    <Avatar src={user.avatarUrl} username={user.username} size="md" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-semibold truncate">{user.username}</span>
                        {user.isPrivate && <Lock className="w-3.5 h-3.5 text-zinc-400 shrink-0" />}
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                        {user.displayName} · {formatCompactNumber(user.followersCount)} followers
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleFollowAction(user)}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors ${
                      isFollowing
                        ? 'border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300'
                        : isPending
                          ? 'bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                          : 'bg-rose-600 hover:bg-rose-500 text-white'
                    }`}
                  >
                    {isFollowing ? (
                      <>
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>Following</span>
                      </>
                    ) : isPending ? (
                      <>
                        <Clock className="w-3.5 h-3.5" />
                        <span>Requested</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Follow</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Explore Category Tabs */}
      <section className="space-y-4">
        <div className="px-4 sm:px-0 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {EXPLORE_FILTERS.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                categoryFilter === cat
                  ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                  : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Reels Strip Preview */}
        {reels.length > 0 && categoryFilter === 'All' && (
          <div className="px-4 sm:px-0">
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="font-display text-sm font-semibold">Trending Reels</h3>
              <button
                type="button"
                onClick={onOpenReels}
                className="text-xs font-medium text-rose-500 hover:underline"
              >
                Watch all
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {reels.slice(0, 4).map((reel) => (
                <button
                  key={reel.id}
                  type="button"
                  onClick={onOpenReels}
                  className="relative aspect-[9/14] rounded-2xl overflow-hidden bg-zinc-900 group text-left"
                >
                  {reel.posterUrl ? (
                    <img
                      src={reel.posterUrl}
                      alt={reel.caption}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <video src={reel.videoUrl} muted playsInline className="w-full h-full object-cover" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                  <Play className="w-5 h-5 text-white fill-white absolute top-3 right-3 opacity-90" />
                  <div className="absolute bottom-2.5 left-2.5 right-2.5 text-white">
                    <p className="text-xs font-semibold truncate">@{reel.authorUsername}</p>
                    <p className="text-[11px] text-zinc-300 tabular-nums">
                      {formatCompactNumber(reel.viewsCount)} views
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Explore Grid */}
        <div className="px-4 sm:px-0">
          <h3 className="font-display text-sm font-semibold mb-2.5">Explore Posts</h3>
          {visiblePosts.length === 0 ? (
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 p-8 text-center text-sm text-zinc-500">
              No posts match this filter yet.
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-1 sm:gap-2.5">
              {visiblePosts.map((post) => (
                <button
                  key={post.id}
                  type="button"
                  onClick={() => setSelectedPost(post)}
                  className="relative aspect-square bg-zinc-900 sm:rounded-xl overflow-hidden group"
                >
                  {post.mediaType === 'video' ? (
                    <>
                      <video src={post.mediaUrl} muted playsInline className="w-full h-full object-cover" />
                      <Play className="w-4 h-4 text-white fill-white absolute top-2 right-2" />
                    </>
                  ) : (
                    <img
                      src={post.mediaUrl}
                      alt={post.caption || post.authorUsername}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  )}
                  <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-4 text-white text-xs font-semibold tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Heart className="w-4 h-4 fill-white" />
                      {formatCompactNumber(post.likesCount)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MessageCircle className="w-4 h-4 fill-white" />
                      {formatCompactNumber(post.commentsCount)}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Post Detail Lightbox */}
      {selectedPost && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 p-4 sm:p-5 relative">
            <button
              type="button"
              onClick={() => setSelectedPost(null)}
              aria-label="Close post detail"
              className="absolute top-3 right-3 z-30 min-h-[40px] min-w-[40px] rounded-full bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
            <PostCard
              post={selectedPost}
              me={me}
              isSaved={savedPostIds.has(selectedPost.id)}
              onToggleSaved={onToggleSaved}
              onOpenProfile={(uid) => {
                setSelectedPost(null);
                onOpenProfile(uid);
              }}
              onSharePost={(p) => {
                setSelectedPost(null);
                onSharePost(p);
              }}
              onAuthorBlocked={(uid) => {
                setSelectedPost(null);
                onAuthorBlocked(uid);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
