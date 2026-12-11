import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Home,
  Search,
  PlusSquare,
  Film,
  User as UserIcon,
  MessageCircle,
  Bell,
  Sun,
  Moon,
  FlaskConical,
  Sparkles,
} from 'lucide-react';
import { auth } from './lib/firebase';
import type {
  Conversation,
  FollowRequest,
  NavTab,
  NotificationItem,
  Post,
  Reel,
  Story,
  UserProfile,
  VirtualStudioItem,
} from './types/niq';
import {
  getBlockedUsers,
  getFollowingIds,
  getIncomingFollowRequests,
  getOrCreateDirectConversation,
  getSavedPostIds,
  getUserPosts,
  getUserProfile,
  publishStarterShowcase,
  searchUsers,
  subscribeActiveStories,
  subscribeConversations,
  subscribeNotifications,
  subscribePublicPosts,
  subscribePublicReels,
  subscribeVirtualStudios,
} from './services/niqService';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NiqLogo } from './components/NiqLogo';
import { Avatar } from './components/Avatar';
import { AuthView } from './components/AuthView';
import { StoryBar } from './components/StoryBar';
import { StoryViewerModal } from './components/StoryViewerModal';
import { PostCard } from './components/PostCard';
import { CreateModal } from './components/CreateModal';
import { SearchExploreView } from './components/SearchExploreView';
import { ReelsView } from './components/ReelsView';
import { MessagesView } from './components/MessagesView';
import { NotificationsView } from './components/NotificationsView';
import { ProfileView } from './components/ProfileView';
import { VirtualStudioView } from './components/VirtualStudioView';
import { ShareModal } from './components/ShareModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';

function NiqShell() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);

  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('niq_theme');
    return saved === 'light' ? 'light' : 'dark';
  });

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [profileUid, setProfileUid] = useState<string>('');
  const [feedFilter, setFeedFilter] = useState<'all' | 'following'>('all');

  // Real-time data state
  const [publicPosts, setPublicPosts] = useState<Post[]>([]);
  const [followedPrivatePosts, setFollowedPrivatePosts] = useState<Post[]>([]);
  const [stories, setStories] = useState<Story[]>([]);
  const [reels, setReels] = useState<Reel[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [followRequests, setFollowRequests] = useState<FollowRequest[]>([]);
  const [virtualItems, setVirtualItems] = useState<VirtualStudioItem[]>([]);
  const [suggestedUsers, setSuggestedUsers] = useState<UserProfile[]>([]);

  const [followingIds, setFollowingIds] = useState<Set<string>>(new Set());
  const [blockedIds, setBlockedIds] = useState<Set<string>>(new Set());
  const [savedPostIds, setSavedPostIds] = useState<Set<string>>(new Set());
  const [viewedStoryIds, setViewedStoryIds] = useState<Set<string>>(new Set());

  // Modals
  const [createMode, setCreateMode] = useState<'post' | 'story' | 'reel' | null>(null);
  const [storyViewerAuthorId, setStoryViewerAuthorId] = useState<string | null>(null);
  const [shareTarget, setShareTarget] = useState<
    { type: 'post'; data: Post } | { type: 'reel'; data: Reel } | null
  >(null);
  const [seedingShowcase, setSeedingShowcase] = useState(false);

  // WebSocket Presence & Typing
  const wsRef = useRef<WebSocket | null>(null);
  const [onlineUids, setOnlineUids] = useState<Set<string>>(new Set());
  const [typingMap, setTypingMap] = useState<Record<string, string[]>>({});

  // Sync theme to <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('niq_theme', theme);
  }, [theme]);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        setLoadingProfile(false);
        setAuthReady(true);
        return;
      }
      setLoadingProfile(true);
      try {
        const p = await getUserProfile(user.uid);
        setProfile(p);
        if (p) setProfileUid(p.uid);
      } catch {
        setProfile(null);
      } finally {
        setLoadingProfile(false);
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  const refreshRelationships = useCallback(async (uid: string) => {
    const [following, blocks, saved, reqs, users] = await Promise.all([
      getFollowingIds(uid).catch(() => []),
      getBlockedUsers(uid).catch(() => []),
      getSavedPostIds(uid).catch(() => []),
      getIncomingFollowRequests(uid).catch(() => []),
      searchUsers('', 8).catch(() => []),
    ]);
    const followingSet = new Set(following);
    setFollowingIds(followingSet);
    setBlockedIds(new Set(blocks.map((b) => b.blockedId)));
    setSavedPostIds(new Set(saved));
    setFollowRequests(reqs);
    setSuggestedUsers(users.filter((u) => u.uid !== uid));

    // Fetch own + followed private posts so private accounts appear in feed for approved followers
    const targetIds = Array.from(new Set([uid, ...following.slice(0, 10)]));
    const privateChunks = await Promise.all(
      targetIds.map((id) => getUserPosts(id).catch(() => []))
    );
    setFollowedPrivatePosts(privateChunks.flat());
  }, []);

  // Firestore real-time subscriptions once profile exists
  useEffect(() => {
    if (!authReady || !profile) return;
    const uid = profile.uid;

    void refreshRelationships(uid);

    const unsubPosts = subscribePublicPosts(setPublicPosts);
    const unsubStories = subscribeActiveStories(setStories);
    const unsubReels = subscribePublicReels(setReels);
    const unsubConvs = subscribeConversations(uid, setConversations);
    const unsubNotifs = subscribeNotifications(uid, setNotifications);
    const unsubVirtual = subscribeVirtualStudios(uid, setVirtualItems);

    return () => {
      unsubPosts();
      unsubStories();
      unsubReels();
      unsubConvs();
      unsubNotifs();
      unsubVirtual();
    };
  }, [authReady, profile?.uid, refreshRelationships]);

  // WebSocket connection for real-time presence & typing
  useEffect(() => {
    if (!authReady || !profile || !firebaseUser) return;
    let closed = false;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
    wsRef.current = ws;

    ws.onopen = async () => {
      try {
        const token = await firebaseUser.getIdToken();
        if (!closed && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'auth', token }));
        }
      } catch {
        // Ignore token refresh errors
      }
    };

    ws.onmessage = (evt) => {
      try {
        const data = JSON.parse(String(evt.data)) as {
          type?: string;
          onlineUids?: string[];
          conversationId?: string;
          uid?: string;
          isTyping?: boolean;
        };
        if (data.type === 'presence:list' && Array.isArray(data.onlineUids)) {
          setOnlineUids(new Set(data.onlineUids));
        } else if (
          data.type === 'typing' &&
          data.conversationId &&
          data.uid
        ) {
          setTypingMap((prev) => {
            const list = prev[data.conversationId!] || [];
            const nextList = data.isTyping
              ? Array.from(new Set([...list, data.uid!]))
              : list.filter((id) => id !== data.uid);
            return { ...prev, [data.conversationId!]: nextList };
          });
        }
      } catch {
        // Ignore malformed messages
      }
    };

    return () => {
      closed = true;
      ws.close();
      wsRef.current = null;
    };
  }, [authReady, profile?.uid, firebaseUser]);

  const emitTyping = useCallback(
    (conversationId: string, recipientIds: string[], isTyping: boolean) => {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'typing', conversationId, recipientIds, isTyping }));
      }
    },
    []
  );

  // Merge public posts & followed private posts cleanly without duplicates
  const allPosts = useMemo(() => {
    const map = new Map<string, Post>();
    for (const p of publicPosts) map.set(p.id, p);
    for (const p of followedPrivatePosts) map.set(p.id, p);
    return Array.from(map.values())
      .filter((p) => !blockedIds.has(p.authorId))
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [publicPosts, followedPrivatePosts, blockedIds]);

  const feedPosts = useMemo(() => {
    if (!profile) return [];
    if (feedFilter === 'following') {
      return allPosts.filter((p) => p.authorId === profile.uid || followingIds.has(p.authorId));
    }
    return allPosts;
  }, [allPosts, feedFilter, followingIds, profile]);

  const activeStoriesFiltered = useMemo(
    () => stories.filter((s) => !blockedIds.has(s.authorId)),
    [stories, blockedIds]
  );

  const storyViewerList = useMemo(() => {
    if (!storyViewerAuthorId) return [];
    return activeStoriesFiltered.filter((s) => s.authorId === storyViewerAuthorId);
  }, [activeStoriesFiltered, storyViewerAuthorId]);

  const unreadNotifsCount = useMemo(
    () => notifications.filter((n) => !n.read).length + followRequests.length,
    [notifications, followRequests]
  );

  const openProfile = (uid: string) => {
    setProfileUid(uid);
    setActiveTab('profile');
  };

  const handleMessageUser = async (target: UserProfile) => {
    if (!profile) return;
    const conv = await getOrCreateDirectConversation(profile, target);
    setActiveConversationId(conv.id);
    setActiveTab('messages');
  };

  const handleToggleSaved = (postId: string, saved: boolean) => {
    setSavedPostIds((prev) => {
      const next = new Set(prev);
      if (saved) next.add(postId);
      else next.delete(postId);
      return next;
    });
  };

  const handlePublishShowcase = async () => {
    if (!profile || seedingShowcase) return;
    setSeedingShowcase(true);
    try {
      await publishStarterShowcase(profile);
      const refreshed = await getUserProfile(profile.uid);
      if (refreshed) setProfile(refreshed);
      await refreshRelationships(profile.uid);
    } finally {
      setSeedingShowcase(false);
    }
  };

  if (!authReady || loadingProfile) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-zinc-50 dark:bg-zinc-950 gap-4">
        <NiqLogo size="lg" />
        <p className="text-xs text-zinc-500">Connecting to NIQ Pulse...</p>
      </div>
    );
  }

  if (!firebaseUser || !profile) {
    return (
      <AuthView
        firebaseUser={firebaseUser}
        onProfileCreated={(created) => {
          setProfile(created);
          setProfileUid(created.uid);
        }}
      />
    );
  }

  const desktopNavItems: { id: NavTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'home', label: 'Home', icon: <Home className="w-5 h-5" /> },
    { id: 'search', label: 'Search', icon: <Search className="w-5 h-5" /> },
    { id: 'reels', label: 'Reels', icon: <Film className="w-5 h-5" /> },
    { id: 'messages', label: 'Messages', icon: <MessageCircle className="w-5 h-5" /> },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: <Bell className="w-5 h-5" />,
      badge: unreadNotifsCount,
    },
    { id: 'virtual-studio', label: 'Virtual Studio', icon: <FlaskConical className="w-5 h-5" /> },
  ];

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 flex">
      {/* Desktop Left Navigation Rail */}
      <aside className="hidden md:flex flex-col justify-between w-64 shrink-0 sticky top-0 h-screen border-r border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-950 px-4 py-6">
        <div className="space-y-7">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="px-2 text-left"
            aria-label="NIQ Home"
          >
            <NiqLogo size="md" />
          </button>

          <nav className="space-y-1">
            {desktopNavItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full min-h-[44px] px-3 py-2.5 rounded-xl flex items-center justify-between text-sm transition-colors ${
                    active
                      ? 'bg-zinc-100 dark:bg-zinc-900 font-semibold text-zinc-950 dark:text-zinc-50'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100/70 dark:hover:bg-zinc-900/60 hover:text-zinc-950 dark:hover:text-zinc-100'
                  }`}
                >
                  <span className="flex items-center gap-3 whitespace-nowrap">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {Boolean(item.badge) && (
                    <span className="text-xs font-mono font-semibold text-rose-500 tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setCreateMode('post')}
              className="w-full min-h-[44px] px-3 py-2.5 rounded-xl flex items-center gap-3 text-sm font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors"
            >
              <PlusSquare className="w-5 h-5" />
              <span>Create</span>
            </button>

            <button
              type="button"
              onClick={() => openProfile(profile.uid)}
              className={`w-full min-h-[44px] px-3 py-2.5 rounded-xl flex items-center gap-3 text-sm transition-colors ${
                activeTab === 'profile' && profileUid === profile.uid
                  ? 'bg-zinc-100 dark:bg-zinc-900 font-semibold text-zinc-950 dark:text-zinc-50'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100/70 dark:hover:bg-zinc-900/60'
              }`}
            >
              <Avatar src={profile.avatarUrl} username={profile.username} size="xs" />
              <span className="truncate">Profile</span>
            </button>
          </nav>
        </div>

        <div className="space-y-2.5">
          <PWAInstallButton />
          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
          >
            <span>{theme === 'dark' ? 'Dark theme' : 'Light theme'}</span>
            {theme === 'dark' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
          <p className="px-1 pt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
            NIQ Pulse · Made by <span className="font-semibold text-zinc-700 dark:text-zinc-300">Tanmay Sahu</span>
          </p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Top App Bar (compact 52px) */}
        <header className="md:hidden sticky top-0 z-30 h-[52px] px-4 bg-white/90 dark:bg-zinc-950/90 backdrop-blur-md border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <button type="button" onClick={() => setActiveTab('home')} aria-label="NIQ Home">
            <NiqLogo size="sm" />
          </button>

          <div className="flex items-center gap-1">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              aria-label="Toggle theme"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-700 dark:text-zinc-300"
            >
              {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('notifications')}
              aria-label="Notifications"
              className="relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-700 dark:text-zinc-300"
            >
              <Bell className="w-5 h-5" />
              {unreadNotifsCount > 0 && (
                <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-rose-500" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('messages')}
              aria-label="Messages"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-700 dark:text-zinc-300"
            >
              <MessageCircle className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Active Tab Viewport */}
        <main className="flex-1 pb-20 md:pb-8">
          {activeTab === 'home' && (
            <div className="max-w-5xl mx-auto flex justify-center gap-10 px-0 sm:px-6">
              <div className="w-full max-w-[600px]">
                <StoryBar
                  me={profile}
                  stories={activeStoriesFiltered}
                  viewedStoryIds={viewedStoryIds}
                  onOpenCreateStory={() => setCreateMode('story')}
                  onOpenAuthorStories={(uid) => setStoryViewerAuthorId(uid)}
                />

                {/* Feed Scope Switch */}
                <div className="px-4 sm:px-0 pt-3 flex items-center justify-between">
                  <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900">
                    <button
                      type="button"
                      onClick={() => setFeedFilter('all')}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        feedFilter === 'all'
                          ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-sm'
                          : 'text-zinc-500'
                      }`}
                    >
                      For You
                    </button>
                    <button
                      type="button"
                      onClick={() => setFeedFilter('following')}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        feedFilter === 'following'
                          ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-sm'
                          : 'text-zinc-500'
                      }`}
                    >
                      Following
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveTab('virtual-studio')}
                    className="md:hidden text-xs font-semibold text-amber-600 dark:text-amber-400 inline-flex items-center gap-1"
                  >
                    <FlaskConical className="w-3.5 h-3.5" />
                    <span>Virtual Studio</span>
                  </button>
                </div>

                {feedPosts.length === 0 ? (
                  <div className="mx-4 sm:mx-0 my-6 rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 text-center space-y-4">
                    <h2 className="font-display text-xl font-bold">Your NIQ Pulse feed is ready</h2>
                    <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto">
                      Publish your own photo or video post, or load a starter showcase of curated photos, a 24h story, and vertical reels.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => setCreateMode('post')}
                        className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold transition-colors"
                      >
                        Create first post
                      </button>
                      <button
                        type="button"
                        onClick={handlePublishShowcase}
                        disabled={seedingShowcase}
                        className="px-5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-sm font-semibold inline-flex items-center gap-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                      >
                        <Sparkles className="w-4 h-4 text-rose-500" />
                        <span>{seedingShowcase ? 'Publishing showcase...' : 'Load starter showcase'}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div>
                    {feedPosts.map((post) => (
                      <PostCard
                        key={post.id}
                        post={post}
                        me={profile}
                        isSaved={savedPostIds.has(post.id)}
                        onToggleSaved={handleToggleSaved}
                        onOpenProfile={openProfile}
                        onSharePost={(p) => setShareTarget({ type: 'post', data: p })}
                        onAuthorBlocked={() => void refreshRelationships(profile.uid)}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Right Desktop Sidebar */}
              <aside className="hidden xl:block w-80 shrink-0 pt-6 space-y-6">
                <button
                  type="button"
                  onClick={() => openProfile(profile.uid)}
                  className="w-full flex items-center justify-between gap-3 p-3 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar src={profile.avatarUrl} username={profile.username} size="md" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">@{profile.username}</p>
                      <p className="text-xs text-zinc-500 truncate">{profile.displayName}</p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-rose-500 shrink-0">View</span>
                </button>

                {suggestedUsers.length > 0 && (
                  <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                        Suggested on NIQ
                      </h3>
                      <button
                        type="button"
                        onClick={() => setActiveTab('search')}
                        className="text-xs font-semibold hover:underline"
                      >
                        See all
                      </button>
                    </div>
                    <div className="space-y-3">
                      {suggestedUsers.slice(0, 5).map((u) => (
                        <button
                          key={u.uid}
                          type="button"
                          onClick={() => openProfile(u.uid)}
                          className="w-full flex items-center justify-between gap-3 text-left"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Avatar src={u.avatarUrl} username={u.username} size="sm" />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold truncate">{u.username}</p>
                              <p className="text-[11px] text-zinc-500 truncate">{u.displayName}</p>
                            </div>
                          </div>
                          <span className="text-xs font-semibold text-rose-500">Profile</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="rounded-2xl border border-amber-500/25 bg-amber-500/5 p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-600 dark:text-amber-400">
                    <FlaskConical className="w-4 h-4" />
                    <span>Virtual Stats Studio</span>
                  </div>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    Experiment with clearly labeled simulated follower, like, and view counters in an isolated demo sandbox.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('virtual-studio')}
                    className="w-full py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 text-xs font-semibold transition-colors"
                  >
                    Open Virtual Studio
                  </button>
                </div>
              </aside>
            </div>
          )}

          {activeTab === 'search' && (
            <div className="max-w-4xl mx-auto sm:px-6">
              <SearchExploreView
                me={profile}
                posts={allPosts}
                reels={reels}
                followingIds={followingIds}
                blockedIds={blockedIds}
                savedPostIds={savedPostIds}
                onFollowChanged={() => void refreshRelationships(profile.uid)}
                onToggleSaved={handleToggleSaved}
                onOpenProfile={openProfile}
                onOpenReels={() => setActiveTab('reels')}
                onSharePost={(p) => setShareTarget({ type: 'post', data: p })}
                onAuthorBlocked={() => void refreshRelationships(profile.uid)}
              />
            </div>
          )}

          {activeTab === 'reels' && (
            <div className="max-w-2xl mx-auto">
              <ReelsView
                me={profile}
                reels={reels}
                blockedIds={blockedIds}
                onOpenCreateReel={() => setCreateMode('reel')}
                onOpenProfile={openProfile}
                onShareReel={(r) => setShareTarget({ type: 'reel', data: r })}
              />
            </div>
          )}

          {activeTab === 'messages' && (
            <div className="max-w-5xl mx-auto sm:p-6">
              <MessagesView
                me={profile}
                conversations={conversations}
                activeConversationId={activeConversationId}
                onlineUids={onlineUids}
                typingMap={typingMap}
                onSelectConversation={setActiveConversationId}
                onEmitTyping={emitTyping}
                onOpenProfile={openProfile}
              />
            </div>
          )}

          {activeTab === 'notifications' && (
            <div className="max-w-2xl mx-auto sm:px-6">
              <NotificationsView
                me={profile}
                notifications={notifications}
                followRequests={followRequests}
                onRefreshRequests={() => void refreshRelationships(profile.uid)}
                onOpenProfile={openProfile}
              />
            </div>
          )}

          {activeTab === 'profile' && (
            <div className="max-w-4xl mx-auto sm:px-6">
              <ProfileView
                me={profile}
                targetUid={profileUid || profile.uid}
                followingIds={followingIds}
                savedPostIds={savedPostIds}
                allPosts={allPosts}
                virtualItems={virtualItems}
                onProfileUpdated={setProfile}
                onFollowChanged={() => void refreshRelationships(profile.uid)}
                onMessageUser={handleMessageUser}
                onOpenVirtualStudio={() => setActiveTab('virtual-studio')}
                onToggleSaved={handleToggleSaved}
                onOpenProfile={openProfile}
                onSharePost={(p) => setShareTarget({ type: 'post', data: p })}
                onBlockedChanged={() => void refreshRelationships(profile.uid)}
              />
            </div>
          )}

          {activeTab === 'virtual-studio' && (
            <div className="max-w-5xl mx-auto sm:px-6">
              <VirtualStudioView me={profile} items={virtualItems} />
            </div>
          )}
        </main>

        {/* Mobile Bottom Navigation: Home, Search, Create, Reels, Profile */}
        <nav
          aria-label="Primary mobile navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md border-t border-zinc-200 dark:border-zinc-800 grid grid-cols-5 items-center"
        >
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 ${
              activeTab === 'home' ? 'text-rose-500' : 'text-zinc-500 dark:text-zinc-400'
            }`}
          >
            <Home className="w-[22px] h-[22px]" />
            <span className="text-[10px] font-medium">Home</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('search')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 ${
              activeTab === 'search' ? 'text-rose-500' : 'text-zinc-500 dark:text-zinc-400'
            }`}
          >
            <Search className="w-[22px] h-[22px]" />
            <span className="text-[10px] font-medium">Search</span>
          </button>

          <button
            type="button"
            onClick={() => setCreateMode('post')}
            className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-rose-500"
          >
            <PlusSquare className="w-[22px] h-[22px]" />
            <span className="text-[10px] font-semibold">Create</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('reels')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 ${
              activeTab === 'reels' ? 'text-rose-500' : 'text-zinc-500 dark:text-zinc-400'
            }`}
          >
            <Film className="w-[22px] h-[22px]" />
            <span className="text-[10px] font-medium">Reels</span>
          </button>

          <button
            type="button"
            onClick={() => openProfile(profile.uid)}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 ${
              activeTab === 'profile' && profileUid === profile.uid
                ? 'text-rose-500'
                : 'text-zinc-500 dark:text-zinc-400'
            }`}
          >
            <UserIcon className="w-[22px] h-[22px]" />
            <span className="text-[10px] font-medium">Profile</span>
          </button>
        </nav>
      </div>

      {/* Create Post / Story / Reel Modal */}
      {createMode && (
        <CreateModal
          me={profile}
          initialMode={createMode}
          onClose={() => setCreateMode(null)}
          onCreated={async (mode) => {
            const refreshed = await getUserProfile(profile.uid);
            if (refreshed) setProfile(refreshed);
            if (mode === 'reel') setActiveTab('reels');
            else if (mode === 'post') setActiveTab('home');
          }}
        />
      )}

      {/* 24h Story Viewer Modal */}
      {storyViewerAuthorId && storyViewerList.length > 0 && (
        <StoryViewerModal
          stories={storyViewerList}
          me={profile}
          onClose={() => setStoryViewerAuthorId(null)}
          onViewed={(sid) => setViewedStoryIds((prev) => new Set(prev).add(sid))}
          onOpenProfile={openProfile}
        />
      )}

      {/* Share Modal */}
      {shareTarget && (
        <ShareModal
          me={profile}
          item={shareTarget}
          onClose={() => setShareTarget(null)}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <NiqShell />
    </ErrorBoundary>
  );
}
