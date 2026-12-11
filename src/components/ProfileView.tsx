import React, { useEffect, useState } from 'react';
import {
  Lock,
  Globe,
  Settings,
  Grid,
  Film,
  Bookmark,
  MessageCircle,
  UserPlus,
  UserCheck,
  Clock,
  Ban,
  Flag,
  Sparkles,
  LogOut,
  X,
  Upload,
  Heart,
  Play,
  ShieldOff,
  SlidersHorizontal,
} from 'lucide-react';
import { signOut } from 'firebase/auth';
import { auth } from '../lib/firebase';
import type { BlockEdge, FollowEdge, Post, Reel, UserProfile, VirtualStudioItem } from '../types/niq';
import { Avatar } from './Avatar';
import { formatCompactNumber, NIQ_AVATAR_PRESETS, uploadMediaFile } from '../lib/media';
import {
  blockUser,
  cancelFollowRequest,
  createVirtualStudioItem,
  followOrRequestUser,
  getBlockedUsers,
  getFollowList,
  getPendingRequestStatus,
  getUserPosts,
  getUserProfile,
  getUserReels,
  submitReport,
  unblockUser,
  unfollowUser,
  updateUserProfile,
  updateVirtualStudioItem,
} from '../services/niqService';
import { PostCard } from './PostCard';

interface ProfileViewProps {
  me: UserProfile;
  targetUid: string;
  followingIds: Set<string>;
  savedPostIds: Set<string>;
  allPosts: Post[];
  virtualItems: VirtualStudioItem[];
  onProfileUpdated: (updated: UserProfile) => void;
  onFollowChanged: () => void;
  onMessageUser: (target: UserProfile) => void;
  onOpenVirtualStudio: () => void;
  onToggleSaved: (postId: string, saved: boolean) => void;
  onOpenProfile: (uid: string) => void;
  onSharePost: (post: Post) => void;
  onBlockedChanged: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  me,
  targetUid,
  followingIds,
  savedPostIds,
  allPosts,
  virtualItems,
  onProfileUpdated,
  onFollowChanged,
  onMessageUser,
  onOpenVirtualStudio,
  onToggleSaved,
  onOpenProfile,
  onSharePost,
  onBlockedChanged,
}) => {
  const isMe = targetUid === me.uid;
  const [profile, setProfile] = useState<UserProfile | null>(isMe ? me : null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [reels, setReels] = useState<Reel[]>([]);
  const [tab, setTab] = useState<'posts' | 'reels' | 'saved'>('posts');
  const [pendingRequest, setPendingRequest] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);

  // Modals
  const [editOpen, setEditOpen] = useState(false);
  const [followModal, setFollowModal] = useState<'followers' | 'following' | null>(null);
  const [followEdges, setFollowEdges] = useState<FollowEdge[]>([]);
  const [blockedModalOpen, setBlockedModalOpen] = useState(false);
  const [blockedList, setBlockedList] = useState<BlockEdge[]>([]);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Impersonation or fake account');
  const [notice, setNotice] = useState('');

  // Custom Virtual Followers Counter modal
  const linkedVirtualCard =
    virtualItems.find((v) => v.demoUsername === me.username) || virtualItems[0] || null;
  const [customFollowersOpen, setCustomFollowersOpen] = useState(false);
  const [customFollowersVal, setCustomFollowersVal] = useState<string>(
    String(linkedVirtualCard?.virtualFollowers || 1_000_000)
  );
  const [savingFollowers, setSavingFollowers] = useState(false);

  // Edit form
  const [editUsername, setEditUsername] = useState(me.username);
  const [editDisplayName, setEditDisplayName] = useState(me.displayName);
  const [editBio, setEditBio] = useState(me.bio);
  const [editAvatar, setEditAvatar] = useState(me.avatarUrl);
  const [editPrivate, setEditPrivate] = useState(me.isPrivate);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState('');

  const isFollowing = followingIds.has(targetUid);
  const canViewContent = isMe || !profile?.isPrivate || isFollowing;
  const activeVirtualFollowers = isMe && linkedVirtualCard ? linkedVirtualCard.virtualFollowers : 0;

  useEffect(() => {
    let active = true;
    setLoading(true);
    setTab('posts');
    (async () => {
      try {
        const p = isMe ? me : await getUserProfile(targetUid);
        if (!active) return;
        setProfile(p);
        if (!p) return;

        if (!isMe && p.isPrivate && !followingIds.has(p.uid)) {
          const pending = await getPendingRequestStatus(p.uid, me.uid).catch(() => false);
          if (active) setPendingRequest(pending);
        } else {
          setPendingRequest(false);
        }

        if (isMe || !p.isPrivate || followingIds.has(p.uid)) {
          const onlyPublic = !isMe && !followingIds.has(p.uid) && !p.isPrivate;
          const [userPosts, userReels] = await Promise.all([
            getUserPosts(p.uid, onlyPublic).catch(() => []),
            getUserReels(p.uid, onlyPublic).catch(() => []),
          ]);
          if (active) {
            setPosts(userPosts);
            setReels(userReels);
          }
        } else {
          setPosts([]);
          setReels([]);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [targetUid, isMe, me, followingIds]);

  const openFollowList = async (kind: 'followers' | 'following') => {
    if (!profile) return;
    setFollowModal(kind);
    const list = await getFollowList(profile.uid, kind).catch(() => []);
    setFollowEdges(list);
  };

  const handleFollowClick = async () => {
    if (!profile) return;
    if (isFollowing) {
      await unfollowUser(me.uid, profile.uid);
      onFollowChanged();
      return;
    }
    if (pendingRequest) {
      await cancelFollowRequest(me.uid, profile.uid);
      setPendingRequest(false);
      return;
    }
    const res = await followOrRequestUser(me, profile);
    if (res === 'requested') {
      setPendingRequest(true);
    } else {
      onFollowChanged();
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditError('');
    setSavingEdit(true);
    try {
      const updated = await updateUserProfile(me, {
        username: editUsername,
        displayName: editDisplayName,
        bio: editBio,
        avatarUrl: editAvatar,
        isPrivate: editPrivate,
      });
      onProfileUpdated(updated);
      setProfile(updated);
      setEditOpen(false);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const res = await uploadMediaFile(file);
    if (res.mediaType === 'image') {
      setEditAvatar(res.url);
    }
  };

  const handleOpenBlocked = async () => {
    const list = await getBlockedUsers(me.uid);
    setBlockedList(list);
    setBlockedModalOpen(true);
  };

  const handleBlockThisUser = async () => {
    if (!profile) return;
    await blockUser(me.uid, profile, isFollowing);
    onBlockedChanged();
    setNotice(`Blocked @${profile.username}. Their posts and profile are hidden.`);
  };

  const handleReportUser = async () => {
    if (!profile) return;
    await submitReport({
      reporterId: me.uid,
      targetType: 'user',
      targetId: profile.uid,
      reason: reportReason,
      details: `Reported user @${profile.username}`,
    });
    setReportOpen(false);
    setNotice('Report submitted to NIQ Pulse safety review.');
  };

  const handleSaveCustomFollowers = async (targetCount: number) => {
    const safeCount = Math.max(0, Math.min(1_000_000_000, Math.round(targetCount)));
    setSavingFollowers(true);
    try {
      if (linkedVirtualCard) {
        await updateVirtualStudioItem(linkedVirtualCard.id, {
          demoUsername: me.username,
          demoDisplayName: me.displayName,
          demoBio: me.bio,
          demoAvatar: me.avatarUrl,
          virtualFollowers: safeCount,
          virtualFollowing: linkedVirtualCard.virtualFollowing,
          virtualPostsCount: linkedVirtualCard.virtualPostsCount,
          demoPostCaption: linkedVirtualCard.demoPostCaption,
          demoPostMediaUrl: linkedVirtualCard.demoPostMediaUrl,
          virtualLikes: linkedVirtualCard.virtualLikes,
          virtualViews: linkedVirtualCard.virtualViews,
          virtualComments: linkedVirtualCard.virtualComments,
        });
      } else {
        await createVirtualStudioItem(me.uid, {
          demoUsername: me.username,
          demoDisplayName: me.displayName,
          demoBio: me.bio,
          demoAvatar: me.avatarUrl,
          virtualFollowers: safeCount,
          virtualFollowing: me.followingCount,
          virtualPostsCount: me.postsCount,
          demoPostCaption: 'Creator showcase',
          demoPostMediaUrl: '',
          virtualLikes: 0,
          virtualViews: 0,
          virtualComments: 0,
        });
      }
      setCustomFollowersOpen(false);
      setNotice(
        safeCount > 0
          ? `Virtual followers counter updated to ${formatCompactNumber(safeCount)}.`
          : 'Virtual followers counter reset.'
      );
    } finally {
      setSavingFollowers(false);
    }
  };

  if (loading && !profile) {
    return (
      <div className="py-12 text-center text-sm text-zinc-500">Loading profile...</div>
    );
  }

  if (!profile) {
    return (
      <div className="py-12 text-center text-sm text-zinc-500">User not found.</div>
    );
  }

  const savedPosts = allPosts.filter((p) => savedPostIds.has(p.id));

  return (
    <div className="py-6 px-4 sm:px-0 space-y-6 pb-12">
      {notice && (
        <div className="rounded-2xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-4 py-3 text-xs flex items-center justify-between">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} aria-label="Dismiss">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Profile Header */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-6">
        <Avatar src={profile.avatarUrl} username={profile.username} size="xl" />

        <div className="flex-1 space-y-3 min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-2xl font-bold tracking-tight flex items-center gap-2">
              <span>@{profile.username}</span>
              {profile.isPrivate && (
                <Lock className="w-4 h-4 text-zinc-500" aria-label="Private account" />
              )}
            </h1>

            {isMe ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditUsername(me.username);
                    setEditDisplayName(me.displayName);
                    setEditBio(me.bio);
                    setEditAvatar(me.avatarUrl);
                    setEditPrivate(me.isPrivate);
                    setEditOpen(true);
                  }}
                  className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
                >
                  Edit profile
                </button>
                <button
                  type="button"
                  onClick={onOpenVirtualStudio}
                  className="px-4 py-2 rounded-xl bg-rose-600/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-rose-600/20 transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Virtual Studio</span>
                </button>
                <button
                  type="button"
                  onClick={handleOpenBlocked}
                  title="Blocked accounts"
                  aria-label="Blocked accounts"
                  className="p-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                >
                  <Settings className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => signOut(auth)}
                  title="Sign out"
                  aria-label="Sign out"
                  className="p-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-rose-500"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleFollowClick}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                    isFollowing
                      ? 'border border-zinc-200 dark:border-zinc-700'
                      : pendingRequest
                        ? 'bg-zinc-200 dark:bg-zinc-800'
                        : 'bg-rose-600 hover:bg-rose-500 text-white'
                  }`}
                >
                  {isFollowing ? (
                    <>
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>Following</span>
                    </>
                  ) : pendingRequest ? (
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
                <button
                  type="button"
                  onClick={() => onMessageUser(profile)}
                  className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Message</span>
                </button>
                <button
                  type="button"
                  onClick={() => setReportOpen(true)}
                  aria-label="Report user"
                  className="p-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
                >
                  <Flag className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleBlockThisUser}
                  aria-label="Block user"
                  className="p-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:text-rose-500"
                >
                  <Ban className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Stats Row */}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm tabular-nums">
            <div>
              <span className="font-bold">{formatCompactNumber(profile.postsCount)}</span>{' '}
              <span className="text-zinc-500 dark:text-zinc-400">posts</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => canViewContent && openFollowList('followers')}
                className="hover:underline"
              >
                <span className="font-bold">
                  {activeVirtualFollowers > 0
                    ? formatCompactNumber(activeVirtualFollowers)
                    : formatCompactNumber(profile.followersCount)}
                </span>{' '}
                <span className="text-zinc-500 dark:text-zinc-400">
                  {activeVirtualFollowers > 0 ? 'followers (Virtual)' : 'followers'}
                </span>
              </button>
              {isMe && (
                <button
                  type="button"
                  onClick={() => {
                    setCustomFollowersVal(
                      String(activeVirtualFollowers > 0 ? activeVirtualFollowers : 1_000_000)
                    );
                    setCustomFollowersOpen(true);
                  }}
                  title="Customize virtual followers count"
                  className="px-2 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                >
                  <SlidersHorizontal className="w-3 h-3" />
                  <span>Set</span>
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => canViewContent && openFollowList('following')}
              className="hover:underline"
            >
              <span className="font-bold">{formatCompactNumber(profile.followingCount)}</span>{' '}
              <span className="text-zinc-500 dark:text-zinc-400">following</span>
            </button>
          </div>
          {isMe && activeVirtualFollowers > 0 && (
            <p className="text-[11px] text-amber-600 dark:text-amber-400 tabular-nums">
              Virtual counter active ({activeVirtualFollowers.toLocaleString()} demo) · Real platform followers: {profile.followersCount}
            </p>
          )}

          {/* Display Name & Bio */}
          <div>
            <p className="text-sm font-semibold">{profile.displayName}</p>
            {profile.bio && (
              <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1 whitespace-pre-line">
                {profile.bio}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Private Account Gate */}
      {!canViewContent ? (
        <div className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-10 text-center space-y-2">
          <Lock className="w-8 h-8 text-zinc-400 mx-auto" />
          <h3 className="font-display text-base font-bold">This account is private</h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Follow @{profile.username} to view their photos, videos, and reels once approved.
          </p>
        </div>
      ) : (
        <>
          {/* Profile Content Tabs */}
          <div className="border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-center gap-6">
            <button
              type="button"
              onClick={() => setTab('posts')}
              className={`py-3 text-xs font-semibold inline-flex items-center gap-1.5 border-t-2 transition-colors ${
                tab === 'posts'
                  ? 'border-zinc-950 dark:border-zinc-50 text-zinc-950 dark:text-zinc-50'
                  : 'border-transparent text-zinc-500'
              }`}
            >
              <Grid className="w-4 h-4" />
              <span>Posts ({posts.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('reels')}
              className={`py-3 text-xs font-semibold inline-flex items-center gap-1.5 border-t-2 transition-colors ${
                tab === 'reels'
                  ? 'border-zinc-950 dark:border-zinc-50 text-zinc-950 dark:text-zinc-50'
                  : 'border-transparent text-zinc-500'
              }`}
            >
              <Film className="w-4 h-4" />
              <span>Reels ({reels.length})</span>
            </button>
            {isMe && (
              <button
                type="button"
                onClick={() => setTab('saved')}
                className={`py-3 text-xs font-semibold inline-flex items-center gap-1.5 border-t-2 transition-colors ${
                  tab === 'saved'
                    ? 'border-zinc-950 dark:border-zinc-50 text-zinc-950 dark:text-zinc-50'
                    : 'border-transparent text-zinc-500'
                }`}
              >
                <Bookmark className="w-4 h-4" />
                <span>Saved ({savedPosts.length})</span>
              </button>
            )}
          </div>

          {tab === 'posts' && (
            posts.length === 0 ? (
              <p className="text-center text-sm text-zinc-500 py-8">No posts yet.</p>
            ) : (
              <div className="grid grid-cols-3 gap-1 sm:gap-2.5">
                {posts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedPost(p)}
                    className="relative aspect-square bg-zinc-900 sm:rounded-xl overflow-hidden group"
                  >
                    {p.mediaType === 'video' ? (
                      <>
                        <video src={p.mediaUrl} muted playsInline className="w-full h-full object-cover" />
                        <Play className="w-4 h-4 text-white fill-white absolute top-2 right-2" />
                      </>
                    ) : (
                      <img
                        src={p.mediaUrl}
                        alt={p.caption}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    )}
                    <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3 text-white text-xs font-semibold tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Heart className="w-4 h-4 fill-white" />
                        {p.likesCount}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )
          )}

          {tab === 'reels' && (
            reels.length === 0 ? (
              <p className="text-center text-sm text-zinc-500 py-8">No reels yet.</p>
            ) : (
              <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5">
                {reels.map((r) => (
                  <div
                    key={r.id}
                    className="relative aspect-[9/16] bg-zinc-900 rounded-xl overflow-hidden"
                  >
                    <video
                      src={r.videoUrl}
                      poster={r.posterUrl || undefined}
                      controls
                      playsInline
                      className="w-full h-full object-cover"
                    />
                  </div>
                ))}
              </div>
            )
          )}

          {tab === 'saved' && isMe && (
            savedPosts.length === 0 ? (
              <p className="text-center text-sm text-zinc-500 py-8">No saved posts yet.</p>
            ) : (
              <div className="grid grid-cols-3 gap-1 sm:gap-2.5">
                {savedPosts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedPost(p)}
                    className="relative aspect-square bg-zinc-900 sm:rounded-xl overflow-hidden"
                  >
                    {p.mediaType === 'video' ? (
                      <video src={p.mediaUrl} muted playsInline className="w-full h-full object-cover" />
                    ) : (
                      <img
                        src={p.mediaUrl}
                        alt={p.caption}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    )}
                  </button>
                ))}
              </div>
            )
          )}
        </>
      )}

      {/* Selected Post Lightbox */}
      {selectedPost && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 p-4 sm:p-5 relative">
            <button
              type="button"
              onClick={() => setSelectedPost(null)}
              aria-label="Close"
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
              onAuthorBlocked={() => setSelectedPost(null)}
            />
          </div>
        </div>
      )}

      {/* Edit Profile Modal */}
      {editOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleSaveProfile}
            className="w-full sm:max-w-md bg-white dark:bg-zinc-900 rounded-t-3xl sm:rounded-3xl border border-zinc-200 dark:border-zinc-800 p-5 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">Edit Profile</h3>
              <button type="button" onClick={() => setEditOpen(false)} aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>

            {editError && (
              <p className="text-xs text-rose-500 bg-rose-500/10 p-3 rounded-xl">{editError}</p>
            )}

            <div className="flex items-center gap-4">
              <Avatar src={editAvatar} username={editUsername} size="lg" />
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Change photo</span>
                  <input type="file" accept="image/*" onChange={handleAvatarFile} className="sr-only" />
                </label>
                {NIQ_AVATAR_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setEditAvatar(preset)}
                    className={`w-8 h-8 rounded-full overflow-hidden border-2 ${
                      editAvatar === preset ? 'border-rose-500' : 'border-transparent'
                    }`}
                  >
                    <img src={preset} alt="Avatar preset" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">Username</label>
              <input
                type="text"
                required
                value={editUsername}
                onChange={(e) => setEditUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, ''))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">Display name</label>
              <input
                type="text"
                required
                value={editDisplayName}
                onChange={(e) => setEditDisplayName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">Bio</label>
              <textarea
                rows={3}
                value={editBio}
                onChange={(e) => setEditBio(e.target.value)}
                maxLength={220}
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm resize-none"
              />
            </div>

            <div className="flex items-center justify-between rounded-xl border border-zinc-200 dark:border-zinc-800 p-3">
              <div className="flex items-center gap-2.5">
                {editPrivate ? <Lock className="w-4 h-4 text-rose-500" /> : <Globe className="w-4 h-4 text-zinc-500" />}
                <span className="text-sm font-medium">Private account</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={editPrivate}
                onClick={() => setEditPrivate((p) => !p)}
                className={`w-11 h-6 rounded-full p-0.5 transition-colors ${
                  editPrivate ? 'bg-rose-600' : 'bg-zinc-300 dark:bg-zinc-700'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                    editPrivate ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <button
              type="submit"
              disabled={savingEdit}
              className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold"
            >
              {savingEdit ? 'Saving...' : 'Save changes'}
            </button>
          </form>
        </div>
      )}

      {/* Followers / Following Modal */}
      {followModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-sm bg-white dark:bg-zinc-900 rounded-t-3xl sm:rounded-3xl border border-zinc-200 dark:border-zinc-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold capitalize">{followModal}</h3>
              <button type="button" onClick={() => setFollowModal(null)} aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto space-y-2.5">
              {followEdges.length === 0 ? (
                <p className="text-xs text-zinc-500 text-center py-6">No accounts in this list yet.</p>
              ) : (
                followEdges.map((edge) => {
                  const uid = followModal === 'followers' ? edge.followerId : edge.targetId;
                  return (
                    <button
                      key={uid}
                      type="button"
                      onClick={() => {
                        setFollowModal(null);
                        onOpenProfile(uid);
                      }}
                      className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-left"
                    >
                      <Avatar src={edge.avatarUrl} username={edge.username} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{edge.username}</p>
                        <p className="text-xs text-zinc-500 truncate">{edge.displayName}</p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Blocked Users Modal */}
      {blockedModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-sm bg-white dark:bg-zinc-900 rounded-t-3xl sm:rounded-3xl border border-zinc-200 dark:border-zinc-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">Blocked Accounts</h3>
              <button type="button" onClick={() => setBlockedModalOpen(false)} aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="max-h-64 overflow-y-auto space-y-2.5">
              {blockedList.length === 0 ? (
                <p className="text-xs text-zinc-500 text-center py-6">You haven't blocked anyone.</p>
              ) : (
                blockedList.map((b) => (
                  <div key={b.blockedId} className="flex items-center justify-between gap-3 py-1.5">
                    <span className="text-sm font-medium">@{b.blockedUsername}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await unblockUser(me.uid, b.blockedId);
                        setBlockedList((prev) => prev.filter((x) => x.blockedId !== b.blockedId));
                        onBlockedChanged();
                      }}
                      className="px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium inline-flex items-center gap-1"
                    >
                      <ShieldOff className="w-3.5 h-3.5" />
                      <span>Unblock</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Report User Modal */}
      {reportOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-sm bg-white dark:bg-zinc-900 rounded-t-3xl sm:rounded-3xl border border-zinc-200 dark:border-zinc-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">Report @{profile.username}</h3>
              <button type="button" onClick={() => setReportOpen(false)} aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm"
            >
              <option>Impersonation or fake account</option>
              <option>Harassment or bullying</option>
              <option>Spam or automated behavior</option>
              <option>Inappropriate profile content</option>
            </select>
            <button
              type="button"
              onClick={handleReportUser}
              className="w-full py-2.5 rounded-xl bg-rose-600 text-white text-sm font-semibold"
            >
              Submit Report
            </button>
          </div>
        </div>
      )}
      {/* Custom Virtual Followers Modal */}
      {customFollowersOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSaveCustomFollowers(Number(customFollowersVal) || 0);
            }}
            className="w-full sm:max-w-md bg-white dark:bg-zinc-900 rounded-t-3xl sm:rounded-3xl border border-zinc-200 dark:border-zinc-800 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-bold">Customize Followers (Virtual)</h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Set any number up to 1 Billion · Clearly labeled Virtual
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCustomFollowersOpen(false)}
                aria-label="Close"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1.5">
                Virtual followers count
              </label>
              <input
                type="number"
                min={0}
                max={1_000_000_000}
                value={customFollowersVal}
                onChange={(e) => setCustomFollowersVal(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-base font-mono tabular-nums"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                { label: '10K', val: 10_000 },
                { label: '100K', val: 100_000 },
                { label: '1M', val: 1_000_000 },
                { label: '10M', val: 10_000_000 },
                { label: '50M', val: 50_000_000 },
                { label: '100M', val: 100_000_000 },
                { label: 'Reset (0)', val: 0 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setCustomFollowersVal(String(preset.val))}
                  className="px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCustomFollowersOpen(false)}
                className="px-4 py-2.5 rounded-xl text-xs font-medium text-zinc-500"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingFollowers}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold"
              >
                {savingFollowers ? 'Saving...' : 'Apply Followers'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* App & Founder Attribution Footer */}
      <footer className="pt-4 border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
        <span>NIQ Pulse · Visual Social Network</span>
        <span>
          Founder &amp; Maker: <strong className="font-semibold text-zinc-700 dark:text-zinc-200">Tanmay Sahu</strong>
        </span>
      </footer>
    </div>
  );
};
