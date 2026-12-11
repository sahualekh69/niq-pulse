import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  increment,
  Timestamp,
  onSnapshot,
  type Unsubscribe,
  type DocumentData,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  NIQ_LIMITS,
  type UserProfile,
  type FollowEdge,
  type FollowRequest,
  type BlockEdge,
  type Post,
  type Comment,
  type Story,
  type Reel,
  type Conversation,
  type ChatMessage,
  type NotificationItem,
  type NotificationType,
  type ParticipantSummary,
  type VirtualStudioItem,
} from '../types/niq';
import { NIQ_MEDIA_PRESETS, NIQ_REEL_PRESETS, sanitizeMediaUrl } from '../lib/media';

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

function clampStr(str: string, max: number): string {
  return (str || '').trim().slice(0, max);
}

function mapUser(data: DocumentData): UserProfile {
  return {
    uid: String(data.uid || ''),
    username: String(data.username || ''),
    displayName: String(data.displayName || ''),
    bio: String(data.bio || ''),
    avatarUrl: String(data.avatarUrl || ''),
    isPrivate: Boolean(data.isPrivate),
    followersCount: Number(data.followersCount || 0),
    followingCount: Number(data.followingCount || 0),
    postsCount: Number(data.postsCount || 0),
    createdAt: toMillis(data.createdAt),
    updatedAt: toMillis(data.updatedAt),
  };
}

function mapPost(id: string, data: DocumentData): Post {
  return {
    id,
    authorId: String(data.authorId || ''),
    authorUsername: String(data.authorUsername || ''),
    authorAvatar: String(data.authorAvatar || ''),
    authorIsPrivate: Boolean(data.authorIsPrivate),
    mediaUrl: String(data.mediaUrl || ''),
    mediaType: data.mediaType === 'video' ? 'video' : 'image',
    caption: String(data.caption || ''),
    location: String(data.location || ''),
    category: String(data.category || 'Photography'),
    likesCount: Number(data.likesCount || 0),
    commentsCount: Number(data.commentsCount || 0),
    createdAt: toMillis(data.createdAt),
    updatedAt: toMillis(data.updatedAt),
  };
}

function mapReel(id: string, data: DocumentData): Reel {
  return {
    id,
    authorId: String(data.authorId || ''),
    authorUsername: String(data.authorUsername || ''),
    authorAvatar: String(data.authorAvatar || ''),
    authorIsPrivate: Boolean(data.authorIsPrivate),
    videoUrl: String(data.videoUrl || ''),
    posterUrl: String(data.posterUrl || ''),
    caption: String(data.caption || ''),
    audioTrack: String(data.audioTrack || 'Original Audio'),
    likesCount: Number(data.likesCount || 0),
    commentsCount: Number(data.commentsCount || 0),
    viewsCount: Number(data.viewsCount || 0),
    createdAt: toMillis(data.createdAt),
    updatedAt: toMillis(data.updatedAt),
  };
}

function mapStory(id: string, data: DocumentData): Story {
  return {
    id,
    authorId: String(data.authorId || ''),
    authorUsername: String(data.authorUsername || ''),
    authorAvatar: String(data.authorAvatar || ''),
    mediaUrl: String(data.mediaUrl || ''),
    mediaType: data.mediaType === 'video' ? 'video' : 'image',
    overlayText: String(data.overlayText || ''),
    viewsCount: Number(data.viewsCount || 0),
    createdAt: toMillis(data.createdAt),
    expiresAt: toMillis(data.expiresAt),
  };
}

function mapConversation(id: string, data: DocumentData): Conversation {
  let parsedParticipants: Record<string, ParticipantSummary> = {};
  try {
    if (typeof data.participantSummaries === 'string' && data.participantSummaries) {
      parsedParticipants = JSON.parse(data.participantSummaries) as Record<string, ParticipantSummary>;
    }
  } catch {
    parsedParticipants = {};
  }
  return {
    id,
    isGroup: Boolean(data.isGroup),
    name: String(data.name || ''),
    avatarUrl: String(data.avatarUrl || ''),
    participantIds: Array.isArray(data.participantIds) ? data.participantIds.map(String) : [],
    adminIds: Array.isArray(data.adminIds) ? data.adminIds.map(String) : [],
    participantSummaries: String(data.participantSummaries || ''),
    parsedParticipants,
    lastMessageText: String(data.lastMessageText || ''),
    lastSenderId: String(data.lastSenderId || ''),
    lastMessageAt: toMillis(data.lastMessageAt),
    createdAt: toMillis(data.createdAt),
    updatedAt: toMillis(data.updatedAt),
  };
}

// --- Profiles & Registration ---

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return mapUser(snap.data());
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function checkUsernameAvailable(username: string): Promise<boolean> {
  const normalized = username.trim().toLowerCase();
  if (
    normalized.length < NIQ_LIMITS.USERNAME_MIN ||
    normalized.length > NIQ_LIMITS.USERNAME_MAX ||
    !NIQ_LIMITS.USERNAME_REGEX.test(normalized)
  ) {
    return false;
  }
  const path = `usernames/${normalized}`;
  try {
    const snap = await getDoc(doc(db, 'usernames', normalized));
    return !snap.exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function registerUserProfile(params: {
  uid: string;
  email: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  isPrivate: boolean;
}): Promise<UserProfile> {
  const cleanUsername = params.username.trim().toLowerCase();
  if (
    cleanUsername.length < NIQ_LIMITS.USERNAME_MIN ||
    cleanUsername.length > NIQ_LIMITS.USERNAME_MAX ||
    !NIQ_LIMITS.USERNAME_REGEX.test(cleanUsername)
  ) {
    throw new Error('Username must be 3-30 characters using lowercase letters, numbers, underscores, or dots.');
  }

  const available = await checkUsernameAvailable(cleanUsername);
  if (!available) {
    throw new Error(`@${cleanUsername} is already taken. Try another username.`);
  }

  const displayName = clampStr(params.displayName || cleanUsername, NIQ_LIMITS.DISPLAY_NAME_MAX) || cleanUsername;
  const bio = clampStr(params.bio, NIQ_LIMITS.BIO_MAX);
  const avatarUrl = sanitizeMediaUrl(params.avatarUrl).slice(0, 500);
  const email = clampStr(params.email, 254);

  const batch = writeBatch(db);
  batch.set(doc(db, 'usernames', cleanUsername), {
    uid: params.uid,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', params.uid), {
    uid: params.uid,
    username: cleanUsername,
    displayName,
    bio,
    avatarUrl,
    isPrivate: Boolean(params.isPrivate),
    followersCount: 0,
    followingCount: 0,
    postsCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', params.uid, 'private', 'info'), {
    uid: params.uid,
    email,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    const created = await getUserProfile(params.uid);
    if (!created) throw new Error('Profile creation could not be verified.');
    return created;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${params.uid}`);
  }
}

export async function updateUserProfile(
  current: UserProfile,
  updates: {
    username: string;
    displayName: string;
    bio: string;
    avatarUrl: string;
    isPrivate: boolean;
  }
): Promise<UserProfile> {
  const newUsername = updates.username.trim().toLowerCase();
  if (
    newUsername.length < NIQ_LIMITS.USERNAME_MIN ||
    newUsername.length > NIQ_LIMITS.USERNAME_MAX ||
    !NIQ_LIMITS.USERNAME_REGEX.test(newUsername)
  ) {
    throw new Error('Invalid username format.');
  }

  const usernameChanged = newUsername !== current.username;
  if (usernameChanged) {
    const ok = await checkUsernameAvailable(newUsername);
    if (!ok) throw new Error(`@${newUsername} is already taken.`);
  }

  const batch = writeBatch(db);
  if (usernameChanged) {
    batch.set(doc(db, 'usernames', newUsername), {
      uid: current.uid,
      createdAt: serverTimestamp(),
    });
    batch.delete(doc(db, 'usernames', current.username));
  }

  batch.update(doc(db, 'users', current.uid), {
    username: newUsername,
    displayName: clampStr(updates.displayName || newUsername, NIQ_LIMITS.DISPLAY_NAME_MAX),
    bio: clampStr(updates.bio, NIQ_LIMITS.BIO_MAX),
    avatarUrl: sanitizeMediaUrl(updates.avatarUrl).slice(0, 500),
    isPrivate: Boolean(updates.isPrivate),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    const refreshed = await getUserProfile(current.uid);
    return refreshed || current;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${current.uid}`);
  }
}

export async function searchUsers(term: string, maxResults = 30): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, 'users'), where('followersCount', '>=', 0), limit(50));
    const snap = await getDocs(q);
    const clean = term.trim().toLowerCase();
    const results = snap.docs.map((d) => mapUser(d.data()));
    if (!clean) return results.slice(0, maxResults);
    return results
      .filter(
        (u) =>
          u.username.toLowerCase().includes(clean) ||
          u.displayName.toLowerCase().includes(clean)
      )
      .slice(0, maxResults);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

// --- Follow, Requests, Blocks, Reports ---

export async function getFollowingIds(uid: string): Promise<string[]> {
  const path = `users/${uid}/following`;
  try {
    const snap = await getDocs(
      query(collection(db, 'users', uid, 'following'), where('followerId', '==', uid), limit(200))
    );
    return snap.docs.map((d) => d.id);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function getFollowList(uid: string, kind: 'followers' | 'following'): Promise<FollowEdge[]> {
  const path = `users/${uid}/${kind}`;
  const filterField = kind === 'followers' ? 'targetId' : 'followerId';
  try {
    const snap = await getDocs(
      query(collection(db, 'users', uid, kind), where(filterField, '==', uid), limit(100))
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        followerId: String(data.followerId || ''),
        targetId: String(data.targetId || ''),
        username: String(data.username || ''),
        displayName: String(data.displayName || ''),
        avatarUrl: String(data.avatarUrl || ''),
        createdAt: toMillis(data.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function getPendingRequestStatus(targetUid: string, requesterUid: string): Promise<boolean> {
  const path = `users/${targetUid}/followRequests/${requesterUid}`;
  try {
    const snap = await getDoc(doc(db, 'users', targetUid, 'followRequests', requesterUid));
    return snap.exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function getIncomingFollowRequests(myUid: string): Promise<FollowRequest[]> {
  const path = `users/${myUid}/followRequests`;
  try {
    const snap = await getDocs(query(collection(db, 'users', myUid, 'followRequests'), limit(50)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        requesterId: String(data.requesterId || ''),
        requesterUsername: String(data.requesterUsername || ''),
        requesterDisplayName: String(data.requesterDisplayName || ''),
        requesterAvatar: String(data.requesterAvatar || ''),
        targetId: String(data.targetId || ''),
        createdAt: toMillis(data.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function followOrRequestUser(me: UserProfile, target: UserProfile): Promise<'followed' | 'requested'> {
  if (me.uid === target.uid) throw new Error('Cannot follow yourself.');

  if (target.isPrivate) {
    const reqRef = doc(db, 'users', target.uid, 'followRequests', me.uid);
    const notifRef = doc(collection(db, 'notifications'));
    const batch = writeBatch(db);
    batch.set(reqRef, {
      requesterId: me.uid,
      requesterUsername: me.username,
      requesterDisplayName: me.displayName,
      requesterAvatar: me.avatarUrl,
      targetId: target.uid,
      createdAt: serverTimestamp(),
    });
    batch.set(notifRef, {
      recipientId: target.uid,
      actorId: me.uid,
      actorUsername: me.username,
      actorAvatar: me.avatarUrl,
      type: 'follow_request',
      targetId: me.uid,
      previewText: 'requested to follow you',
      read: false,
      createdAt: serverTimestamp(),
    });
    try {
      await batch.commit();
      return 'requested';
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${target.uid}/followRequests/${me.uid}`);
    }
  }

  const batch = writeBatch(db);
  batch.set(doc(db, 'users', target.uid, 'followers', me.uid), {
    followerId: me.uid,
    targetId: target.uid,
    username: me.username,
    displayName: me.displayName,
    avatarUrl: me.avatarUrl,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', me.uid, 'following', target.uid), {
    followerId: me.uid,
    targetId: target.uid,
    username: target.username,
    displayName: target.displayName,
    avatarUrl: target.avatarUrl,
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, 'users', target.uid), {
    followersCount: increment(1),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'users', me.uid), {
    followingCount: increment(1),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(collection(db, 'notifications')), {
    recipientId: target.uid,
    actorId: me.uid,
    actorUsername: me.username,
    actorAvatar: me.avatarUrl,
    type: 'follow',
    targetId: me.uid,
    previewText: 'started following you',
    read: false,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return 'followed';
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${target.uid}/followers/${me.uid}`);
  }
}

export async function cancelFollowRequest(meUid: string, targetUid: string): Promise<void> {
  const path = `users/${targetUid}/followRequests/${meUid}`;
  try {
    await deleteDoc(doc(db, 'users', targetUid, 'followRequests', meUid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function unfollowUser(meUid: string, targetUid: string): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'users', targetUid, 'followers', meUid));
  batch.delete(doc(db, 'users', meUid, 'following', targetUid));
  batch.update(doc(db, 'users', targetUid), {
    followersCount: increment(-1),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'users', meUid), {
    followingCount: increment(-1),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${targetUid}/followers/${meUid}`);
  }
}

export async function acceptFollowRequest(me: UserProfile, req: FollowRequest): Promise<void> {
  const batch = writeBatch(db);
  batch.set(doc(db, 'users', me.uid, 'followers', req.requesterId), {
    followerId: req.requesterId,
    targetId: me.uid,
    username: req.requesterUsername,
    displayName: req.requesterDisplayName,
    avatarUrl: req.requesterAvatar,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', req.requesterId, 'following', me.uid), {
    followerId: req.requesterId,
    targetId: me.uid,
    username: me.username,
    displayName: me.displayName,
    avatarUrl: me.avatarUrl,
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, 'users', me.uid), {
    followersCount: increment(1),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'users', req.requesterId), {
    followingCount: increment(1),
    updatedAt: serverTimestamp(),
  });
  batch.delete(doc(db, 'users', me.uid, 'followRequests', req.requesterId));
  batch.set(doc(collection(db, 'notifications')), {
    recipientId: req.requesterId,
    actorId: me.uid,
    actorUsername: me.username,
    actorAvatar: me.avatarUrl,
    type: 'follow_accept',
    targetId: me.uid,
    previewText: 'accepted your follow request',
    read: false,
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${me.uid}/followRequests/${req.requesterId}`);
  }
}

export async function declineFollowRequest(meUid: string, requesterId: string): Promise<void> {
  const path = `users/${meUid}/followRequests/${requesterId}`;
  try {
    await deleteDoc(doc(db, 'users', meUid, 'followRequests', requesterId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function getBlockedUsers(myUid: string): Promise<BlockEdge[]> {
  const path = `users/${myUid}/blocks`;
  try {
    const snap = await getDocs(
      query(collection(db, 'users', myUid, 'blocks'), where('blockerId', '==', myUid), limit(100))
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        blockerId: String(data.blockerId || ''),
        blockedId: String(data.blockedId || ''),
        blockedUsername: String(data.blockedUsername || ''),
        createdAt: toMillis(data.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function blockUser(meUid: string, target: UserProfile, isCurrentlyFollowing: boolean): Promise<void> {
  const batch = writeBatch(db);
  batch.set(doc(db, 'users', meUid, 'blocks', target.uid), {
    blockerId: meUid,
    blockedId: target.uid,
    blockedUsername: target.username,
    createdAt: serverTimestamp(),
  });
  if (isCurrentlyFollowing) {
    batch.delete(doc(db, 'users', target.uid, 'followers', meUid));
    batch.delete(doc(db, 'users', meUid, 'following', target.uid));
    batch.update(doc(db, 'users', target.uid), {
      followersCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', meUid), {
      followingCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${meUid}/blocks/${target.uid}`);
  }
}

export async function unblockUser(meUid: string, targetUid: string): Promise<void> {
  const path = `users/${meUid}/blocks/${targetUid}`;
  try {
    await deleteDoc(doc(db, 'users', meUid, 'blocks', targetUid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function submitReport(params: {
  reporterId: string;
  targetType: 'user' | 'post' | 'reel' | 'story' | 'comment';
  targetId: string;
  reason: string;
  details: string;
}): Promise<void> {
  const ref = doc(collection(db, 'reports'));
  try {
    await setDoc(ref, {
      reporterId: params.reporterId,
      targetType: params.targetType,
      targetId: params.targetId,
      reason: clampStr(params.reason, NIQ_LIMITS.REPORT_REASON_MAX) || 'Inappropriate content',
      details: clampStr(params.details, NIQ_LIMITS.REPORT_DETAILS_MAX),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'reports');
  }
}

// --- Posts, Likes, Comments, Bookmarks ---

export function subscribePublicPosts(
  onData: (posts: Post[]) => void,
  maxItems = 40
): Unsubscribe {
  const q = query(
    collection(db, 'posts'),
    where('authorIsPrivate', '==', false),
    orderBy('createdAt', 'desc'),
    limit(maxItems)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => mapPost(d.id, d.data())));
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'posts');
    }
  );
}

export async function getUserPosts(authorId: string, onlyPublic = false): Promise<Post[]> {
  const path = 'posts';
  try {
    const q = onlyPublic
      ? query(
          collection(db, 'posts'),
          where('authorId', '==', authorId),
          where('authorIsPrivate', '==', false),
          limit(50)
        )
      : query(
          collection(db, 'posts'),
          where('authorId', '==', authorId),
          orderBy('createdAt', 'desc'),
          limit(50)
        );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapPost(d.id, d.data())).sort((a, b) => b.createdAt - a.createdAt);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createPost(params: {
  author: UserProfile;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  caption: string;
  location: string;
  category: string;
}): Promise<string> {
  const postRef = doc(collection(db, 'posts'));
  const safeUrl = sanitizeMediaUrl(params.mediaUrl).slice(0, 500);
  if (!safeUrl) throw new Error('A valid photo or video is required.');

  const batch = writeBatch(db);
  batch.set(postRef, {
    authorId: params.author.uid,
    authorUsername: params.author.username,
    authorAvatar: params.author.avatarUrl,
    authorIsPrivate: params.author.isPrivate,
    mediaUrl: safeUrl,
    mediaType: params.mediaType,
    caption: clampStr(params.caption, NIQ_LIMITS.CAPTION_MAX),
    location: clampStr(params.location, NIQ_LIMITS.LOCATION_MAX),
    category: clampStr(params.category || 'Photography', 40) || 'Photography',
    likesCount: 0,
    commentsCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'users', params.author.uid), {
    postsCount: increment(1),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return postRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `posts/${postRef.id}`);
  }
}

export async function updatePost(
  postId: string,
  updates: { caption: string; location: string; category: string }
): Promise<void> {
  const path = `posts/${postId}`;
  try {
    await updateDoc(doc(db, 'posts', postId), {
      caption: clampStr(updates.caption, NIQ_LIMITS.CAPTION_MAX),
      location: clampStr(updates.location, NIQ_LIMITS.LOCATION_MAX),
      category: clampStr(updates.category || 'Photography', 40) || 'Photography',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deletePost(post: Post): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'posts', post.id));
  batch.update(doc(db, 'users', post.authorId), {
    postsCount: increment(-1),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `posts/${post.id}`);
  }
}

export async function hasUserLikedPost(postId: string, uid: string): Promise<boolean> {
  const path = `posts/${postId}/likes/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'posts', postId, 'likes', uid));
    return snap.exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function togglePostLike(post: Post, actor: UserProfile): Promise<boolean> {
  const likeRef = doc(db, 'posts', post.id, 'likes', actor.uid);
  const postRef = doc(db, 'posts', post.id);
  const currentlyLiked = await hasUserLikedPost(post.id, actor.uid);
  const batch = writeBatch(db);

  if (currentlyLiked) {
    batch.delete(likeRef);
    batch.update(postRef, {
      likesCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(likeRef, {
      userId: actor.uid,
      username: actor.username,
      createdAt: serverTimestamp(),
    });
    batch.update(postRef, {
      likesCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    if (post.authorId !== actor.uid) {
      batch.set(doc(collection(db, 'notifications')), {
        recipientId: post.authorId,
        actorId: actor.uid,
        actorUsername: actor.username,
        actorAvatar: actor.avatarUrl,
        type: 'like',
        targetId: post.id,
        previewText: post.caption ? `liked "${post.caption.slice(0, 60)}"` : 'liked your post',
        read: false,
        createdAt: serverTimestamp(),
      });
    }
  }

  try {
    await batch.commit();
    return !currentlyLiked;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `posts/${post.id}/likes/${actor.uid}`);
  }
}

export async function getPostComments(postId: string): Promise<Comment[]> {
  const path = `posts/${postId}/comments`;
  try {
    const q = query(collection(db, 'posts', postId, 'comments'), orderBy('createdAt', 'asc'), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        authorId: String(data.authorId || ''),
        authorUsername: String(data.authorUsername || ''),
        authorAvatar: String(data.authorAvatar || ''),
        text: String(data.text || ''),
        createdAt: toMillis(data.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function addPostComment(post: Post, actor: UserProfile, text: string): Promise<Comment> {
  const cleanText = clampStr(text, NIQ_LIMITS.COMMENT_MAX);
  if (!cleanText) throw new Error('Comment cannot be empty.');
  const commentRef = doc(collection(db, 'posts', post.id, 'comments'));
  const postRef = doc(db, 'posts', post.id);

  const batch = writeBatch(db);
  batch.set(commentRef, {
    authorId: actor.uid,
    authorUsername: actor.username,
    authorAvatar: actor.avatarUrl,
    text: cleanText,
    createdAt: serverTimestamp(),
  });
  batch.update(postRef, {
    commentsCount: increment(1),
    updatedAt: serverTimestamp(),
  });
  if (post.authorId !== actor.uid) {
    batch.set(doc(collection(db, 'notifications')), {
      recipientId: post.authorId,
      actorId: actor.uid,
      actorUsername: actor.username,
      actorAvatar: actor.avatarUrl,
      type: 'comment',
      targetId: post.id,
      previewText: `commented: "${cleanText.slice(0, 70)}"`,
      read: false,
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return {
      id: commentRef.id,
      authorId: actor.uid,
      authorUsername: actor.username,
      authorAvatar: actor.avatarUrl,
      text: cleanText,
      createdAt: Date.now(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `posts/${post.id}/comments/${commentRef.id}`);
  }
}

export async function deletePostComment(postId: string, commentId: string): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'posts', postId, 'comments', commentId));
  batch.update(doc(db, 'posts', postId), {
    commentsCount: increment(-1),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `posts/${postId}/comments/${commentId}`);
  }
}

export async function getSavedPostIds(uid: string): Promise<string[]> {
  const path = `users/${uid}/saved`;
  try {
    const snap = await getDocs(
      query(collection(db, 'users', uid, 'saved'), where('userId', '==', uid), limit(100))
    );
    return snap.docs.map((d) => d.id);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function toggleSavePost(uid: string, postId: string, currentlySaved: boolean): Promise<boolean> {
  const ref = doc(db, 'users', uid, 'saved', postId);
  try {
    if (currentlySaved) {
      await deleteDoc(ref);
      return false;
    }
    await setDoc(ref, {
      userId: uid,
      postId,
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/saved/${postId}`);
  }
}

// --- Stories (24h auto-expiring) ---

export function subscribeActiveStories(onData: (stories: Story[]) => void): Unsubscribe {
  const q = query(
    collection(db, 'stories'),
    where('expiresAt', '>', Timestamp.now()),
    orderBy('expiresAt', 'asc'),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const now = Date.now();
      const active = snap.docs
        .map((d) => mapStory(d.id, d.data()))
        .filter((s) => s.expiresAt > now)
        .sort((a, b) => b.createdAt - a.createdAt);
      onData(active);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'stories');
    }
  );
}

export async function createStory(params: {
  author: UserProfile;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  overlayText: string;
}): Promise<string> {
  const ref = doc(collection(db, 'stories'));
  const safeUrl = sanitizeMediaUrl(params.mediaUrl).slice(0, 500);
  if (!safeUrl) throw new Error('Story media is required.');
  const expiresAt = Timestamp.fromMillis(Date.now() + 24 * 60 * 60 * 1000);
  try {
    await setDoc(ref, {
      authorId: params.author.uid,
      authorUsername: params.author.username,
      authorAvatar: params.author.avatarUrl,
      mediaUrl: safeUrl,
      mediaType: params.mediaType,
      overlayText: clampStr(params.overlayText, NIQ_LIMITS.STORY_OVERLAY_MAX),
      viewsCount: 0,
      createdAt: serverTimestamp(),
      expiresAt,
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `stories/${ref.id}`);
  }
}

export async function recordStoryView(story: Story, viewer: UserProfile): Promise<void> {
  if (story.authorId === viewer.uid) return;
  const viewRef = doc(db, 'stories', story.id, 'views', viewer.uid);
  try {
    const existing = await getDoc(viewRef);
    if (existing.exists()) return;
    const batch = writeBatch(db);
    batch.set(viewRef, {
      viewerId: viewer.uid,
      username: viewer.username,
      viewedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'stories', story.id), {
      viewsCount: increment(1),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `stories/${story.id}/views/${viewer.uid}`);
  }
}

export async function deleteStory(storyId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'stories', storyId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `stories/${storyId}`);
  }
}

// --- Reels ---

export function subscribePublicReels(onData: (reels: Reel[]) => void): Unsubscribe {
  const q = query(
    collection(db, 'reels'),
    where('authorIsPrivate', '==', false),
    orderBy('createdAt', 'desc'),
    limit(30)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => mapReel(d.id, d.data())));
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'reels');
    }
  );
}

export async function getUserReels(authorId: string, onlyPublic = false): Promise<Reel[]> {
  try {
    const q = onlyPublic
      ? query(
          collection(db, 'reels'),
          where('authorId', '==', authorId),
          where('authorIsPrivate', '==', false),
          limit(30)
        )
      : query(
          collection(db, 'reels'),
          where('authorId', '==', authorId),
          orderBy('createdAt', 'desc'),
          limit(30)
        );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapReel(d.id, d.data())).sort((a, b) => b.createdAt - a.createdAt);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'reels');
  }
}

export async function createReel(params: {
  author: UserProfile;
  videoUrl: string;
  posterUrl: string;
  caption: string;
  audioTrack: string;
}): Promise<string> {
  const ref = doc(collection(db, 'reels'));
  const safeVideo = sanitizeMediaUrl(params.videoUrl).slice(0, 500);
  if (!safeVideo) throw new Error('Reel video is required.');
  try {
    await setDoc(ref, {
      authorId: params.author.uid,
      authorUsername: params.author.username,
      authorAvatar: params.author.avatarUrl,
      authorIsPrivate: params.author.isPrivate,
      videoUrl: safeVideo,
      posterUrl: sanitizeMediaUrl(params.posterUrl).slice(0, 500),
      caption: clampStr(params.caption, NIQ_LIMITS.CAPTION_MAX),
      audioTrack: clampStr(params.audioTrack || 'Original Audio', 100),
      likesCount: 0,
      commentsCount: 0,
      viewsCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `reels/${ref.id}`);
  }
}

export async function hasUserLikedReel(reelId: string, uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'reels', reelId, 'likes', uid));
    return snap.exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `reels/${reelId}/likes/${uid}`);
  }
}

export async function toggleReelLike(reel: Reel, actor: UserProfile): Promise<boolean> {
  const likeRef = doc(db, 'reels', reel.id, 'likes', actor.uid);
  const reelRef = doc(db, 'reels', reel.id);
  const liked = await hasUserLikedReel(reel.id, actor.uid);
  const batch = writeBatch(db);
  if (liked) {
    batch.delete(likeRef);
    batch.update(reelRef, { likesCount: increment(-1), updatedAt: serverTimestamp() });
  } else {
    batch.set(likeRef, { userId: actor.uid, username: actor.username, createdAt: serverTimestamp() });
    batch.update(reelRef, { likesCount: increment(1), updatedAt: serverTimestamp() });
  }
  try {
    await batch.commit();
    return !liked;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `reels/${reel.id}/likes/${actor.uid}`);
  }
}

export async function getReelComments(reelId: string): Promise<Comment[]> {
  try {
    const q = query(collection(db, 'reels', reelId, 'comments'), orderBy('createdAt', 'asc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        authorId: String(data.authorId || ''),
        authorUsername: String(data.authorUsername || ''),
        authorAvatar: String(data.authorAvatar || ''),
        text: String(data.text || ''),
        createdAt: toMillis(data.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `reels/${reelId}/comments`);
  }
}

export async function addReelComment(reel: Reel, actor: UserProfile, text: string): Promise<Comment> {
  const cleanText = clampStr(text, NIQ_LIMITS.COMMENT_MAX);
  if (!cleanText) throw new Error('Comment cannot be empty.');
  const commentRef = doc(collection(db, 'reels', reel.id, 'comments'));
  const batch = writeBatch(db);
  batch.set(commentRef, {
    authorId: actor.uid,
    authorUsername: actor.username,
    authorAvatar: actor.avatarUrl,
    text: cleanText,
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, 'reels', reel.id), {
    commentsCount: increment(1),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
    return {
      id: commentRef.id,
      authorId: actor.uid,
      authorUsername: actor.username,
      authorAvatar: actor.avatarUrl,
      text: cleanText,
      createdAt: Date.now(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `reels/${reel.id}/comments/${commentRef.id}`);
  }
}

export async function incrementReelView(reelId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'reels', reelId), {
      viewsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal view metric
  }
}

export async function deleteReel(reelId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'reels', reelId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `reels/${reelId}`);
  }
}

// --- Real-Time Messaging & Group Chats ---

export function subscribeConversations(
  uid: string,
  onData: (conversations: Conversation[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'conversations'),
    where('participantIds', 'array-contains', uid),
    orderBy('lastMessageAt', 'desc'),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => mapConversation(d.id, d.data())));
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'conversations');
    }
  );
}

export function subscribeMessages(
  conversationId: string,
  onData: (messages: ChatMessage[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'conversations', conversationId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            senderId: String(data.senderId || ''),
            senderUsername: String(data.senderUsername || ''),
            senderAvatar: String(data.senderAvatar || ''),
            text: String(data.text || ''),
            mediaUrl: String(data.mediaUrl || ''),
            mediaType: (data.mediaType as ChatMessage['mediaType']) || 'none',
            sharedPostId: String(data.sharedPostId || ''),
            createdAt: toMillis(data.createdAt),
          };
        })
      );
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, `conversations/${conversationId}/messages`);
    }
  );
}

function buildParticipantSummaries(users: UserProfile[]): string {
  const map: Record<string, ParticipantSummary> = {};
  for (const u of users) {
    map[u.uid] = {
      uid: u.uid,
      username: u.username,
      displayName: u.displayName,
      avatarUrl: u.avatarUrl,
    };
  }
  return JSON.stringify(map).slice(0, 4000);
}

export async function getOrCreateDirectConversation(
  me: UserProfile,
  other: UserProfile
): Promise<Conversation> {
  const pair = [me.uid, other.uid].sort();
  const convId = `${pair[0]}_${pair[1]}`;
  const convRef = doc(db, 'conversations', convId);
  try {
    const existing = await getDoc(convRef);
    if (existing.exists()) {
      return mapConversation(existing.id, existing.data());
    }
    const summaries = buildParticipantSummaries([me, other]);
    await setDoc(convRef, {
      isGroup: false,
      name: '',
      avatarUrl: '',
      participantIds: pair,
      adminIds: pair,
      participantSummaries: summaries,
      lastMessageText: '',
      lastSenderId: '',
      lastMessageAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const created = await getDoc(convRef);
    return mapConversation(convId, created.data() || {});
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `conversations/${convId}`);
  }
}

export async function createGroupConversation(
  me: UserProfile,
  members: UserProfile[],
  groupName: string
): Promise<Conversation> {
  const all = [me, ...members.filter((m) => m.uid !== me.uid)].slice(0, 25);
  if (all.length < 2) throw new Error('Select at least 1 other person for a group chat.');
  const convRef = doc(collection(db, 'conversations'));
  const participantIds = all.map((u) => u.uid);
  const summaries = buildParticipantSummaries(all);

  try {
    await setDoc(convRef, {
      isGroup: true,
      name: clampStr(groupName || 'NIQ Group', NIQ_LIMITS.GROUP_NAME_MAX) || 'NIQ Group',
      avatarUrl: '',
      participantIds,
      adminIds: [me.uid],
      participantSummaries: summaries,
      lastMessageText: `${me.username} created the group`,
      lastSenderId: me.uid,
      lastMessageAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const snap = await getDoc(convRef);
    return mapConversation(convRef.id, snap.data() || {});
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `conversations/${convRef.id}`);
  }
}

export async function sendMessage(params: {
  conversation: Conversation;
  sender: UserProfile;
  text: string;
  mediaUrl?: string;
  mediaType?: ChatMessage['mediaType'];
  sharedPostId?: string;
}): Promise<void> {
  const cleanText = clampStr(params.text, NIQ_LIMITS.MESSAGE_MAX);
  const safeMedia = sanitizeMediaUrl(params.mediaUrl || '').slice(0, 500);
  const mediaType = params.mediaType || 'none';
  if (!cleanText && !safeMedia && !params.sharedPostId) return;

  const msgRef = doc(collection(db, 'conversations', params.conversation.id, 'messages'));
  const convRef = doc(db, 'conversations', params.conversation.id);
  const preview = cleanText
    ? cleanText.slice(0, 120)
    : mediaType === 'post_share'
      ? 'Shared a post'
      : mediaType === 'video'
        ? 'Sent a video'
        : 'Sent a photo';

  const batch = writeBatch(db);
  batch.set(msgRef, {
    senderId: params.sender.uid,
    senderUsername: params.sender.username,
    senderAvatar: params.sender.avatarUrl,
    text: cleanText,
    mediaUrl: safeMedia,
    mediaType,
    sharedPostId: clampStr(params.sharedPostId || '', 128),
    createdAt: serverTimestamp(),
  });
  batch.update(convRef, {
    lastMessageText: preview,
    lastSenderId: params.sender.uid,
    lastMessageAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Notify recipients
  for (const recipientId of params.conversation.participantIds) {
    if (recipientId === params.sender.uid) continue;
    batch.set(doc(collection(db, 'notifications')), {
      recipientId,
      actorId: params.sender.uid,
      actorUsername: params.sender.username,
      actorAvatar: params.sender.avatarUrl,
      type: 'message' as NotificationType,
      targetId: params.conversation.id,
      previewText: preview,
      read: false,
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `conversations/${params.conversation.id}/messages`);
  }
}

export async function leaveGroupConversation(conversation: Conversation, uid: string): Promise<void> {
  const nextIds = conversation.participantIds.filter((id) => id !== uid);
  const nextParsed = { ...conversation.parsedParticipants };
  delete nextParsed[uid];
  try {
    await updateDoc(doc(db, 'conversations', conversation.id), {
      participantIds: nextIds,
      participantSummaries: JSON.stringify(nextParsed).slice(0, 4000),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `conversations/${conversation.id}`);
  }
}

// --- Notifications ---

export function subscribeNotifications(
  uid: string,
  onData: (items: NotificationItem[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'notifications'),
    where('recipientId', '==', uid),
    orderBy('createdAt', 'desc'),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            recipientId: String(data.recipientId || ''),
            actorId: String(data.actorId || ''),
            actorUsername: String(data.actorUsername || ''),
            actorAvatar: String(data.actorAvatar || ''),
            type: (data.type as NotificationType) || 'like',
            targetId: String(data.targetId || ''),
            previewText: String(data.previewText || ''),
            read: Boolean(data.read),
            createdAt: toMillis(data.createdAt),
          };
        })
      );
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'notifications');
    }
  );
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { read: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function markAllNotificationsRead(items: NotificationItem[]): Promise<void> {
  const unread = items.filter((n) => !n.read);
  if (unread.length === 0) return;
  const batch = writeBatch(db);
  for (const n of unread) {
    batch.update(doc(db, 'notifications', n.id), { read: true });
  }
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'notifications');
  }
}

// --- Virtual Studio (Isolated Funsta-inspired Demo Sandbox) ---

export function subscribeVirtualStudios(
  uid: string,
  onData: (items: VirtualStudioItem[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'virtualStudios'),
    where('ownerId', '==', uid),
    orderBy('createdAt', 'desc'),
    limit(20)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId || ''),
            demoUsername: String(data.demoUsername || 'demo.creator'),
            demoDisplayName: String(data.demoDisplayName || 'Demo Creator'),
            demoBio: String(data.demoBio || ''),
            demoAvatar: String(data.demoAvatar || ''),
            virtualFollowers: Number(data.virtualFollowers || 0),
            virtualFollowing: Number(data.virtualFollowing || 0),
            virtualPostsCount: Number(data.virtualPostsCount || 0),
            demoPostCaption: String(data.demoPostCaption || ''),
            demoPostMediaUrl: String(data.demoPostMediaUrl || ''),
            virtualLikes: Number(data.virtualLikes || 0),
            virtualViews: Number(data.virtualViews || 0),
            virtualComments: Number(data.virtualComments || 0),
            isVirtualDemo: true,
            createdAt: toMillis(data.createdAt),
            updatedAt: toMillis(data.updatedAt),
          };
        })
      );
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'virtualStudios');
    }
  );
}

export async function createVirtualStudioItem(
  ownerId: string,
  payload: Omit<VirtualStudioItem, 'id' | 'ownerId' | 'isVirtualDemo' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const ref = doc(collection(db, 'virtualStudios'));
  try {
    await setDoc(ref, {
      ownerId,
      demoUsername: clampStr(payload.demoUsername || 'demo.studio', 30),
      demoDisplayName: clampStr(payload.demoDisplayName || 'Demo Profile', 60),
      demoBio: clampStr(payload.demoBio, 220),
      demoAvatar: sanitizeMediaUrl(payload.demoAvatar).slice(0, 500),
      virtualFollowers: Math.max(0, Math.min(1_000_000_000, Math.round(payload.virtualFollowers))),
      virtualFollowing: Math.max(0, Math.min(1_000_000, Math.round(payload.virtualFollowing))),
      virtualPostsCount: Math.max(0, Math.min(100_000, Math.round(payload.virtualPostsCount))),
      demoPostCaption: clampStr(payload.demoPostCaption, 500),
      demoPostMediaUrl: sanitizeMediaUrl(payload.demoPostMediaUrl).slice(0, 500),
      virtualLikes: Math.max(0, Math.min(1_000_000_000, Math.round(payload.virtualLikes))),
      virtualViews: Math.max(0, Math.min(1_000_000_000, Math.round(payload.virtualViews))),
      virtualComments: Math.max(0, Math.min(10_000_000, Math.round(payload.virtualComments))),
      isVirtualDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `virtualStudios/${ref.id}`);
  }
}

export async function updateVirtualStudioItem(
  id: string,
  payload: Omit<VirtualStudioItem, 'id' | 'ownerId' | 'isVirtualDemo' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'virtualStudios', id), {
      demoUsername: clampStr(payload.demoUsername || 'demo.studio', 30),
      demoDisplayName: clampStr(payload.demoDisplayName || 'Demo Profile', 60),
      demoBio: clampStr(payload.demoBio, 220),
      demoAvatar: sanitizeMediaUrl(payload.demoAvatar).slice(0, 500),
      virtualFollowers: Math.max(0, Math.min(1_000_000_000, Math.round(payload.virtualFollowers))),
      virtualFollowing: Math.max(0, Math.min(1_000_000, Math.round(payload.virtualFollowing))),
      virtualPostsCount: Math.max(0, Math.min(100_000, Math.round(payload.virtualPostsCount))),
      demoPostCaption: clampStr(payload.demoPostCaption, 500),
      demoPostMediaUrl: sanitizeMediaUrl(payload.demoPostMediaUrl).slice(0, 500),
      virtualLikes: Math.max(0, Math.min(1_000_000_000, Math.round(payload.virtualLikes))),
      virtualViews: Math.max(0, Math.min(1_000_000_000, Math.round(payload.virtualViews))),
      virtualComments: Math.max(0, Math.min(10_000_000, Math.round(payload.virtualComments))),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `virtualStudios/${id}`);
  }
}

export async function deleteVirtualStudioItem(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'virtualStudios', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `virtualStudios/${id}`);
  }
}

// --- Explicit Starter Showcase Publisher (1-click user-triggered) ---

export async function publishStarterShowcase(author: UserProfile): Promise<void> {
  const batch = writeBatch(db);
  const samplePosts = [
    {
      preset: NIQ_MEDIA_PRESETS[0],
      caption: 'Golden hour shadows across raw concrete geometry.',
      location: 'Tokyo, Japan',
    },
    {
      preset: NIQ_MEDIA_PRESETS[1],
      caption: 'Slow pour-over and morning sketchbook notes before studio hours.',
      location: 'Kyoto Studio',
    },
    {
      preset: NIQ_MEDIA_PRESETS[3],
      caption: 'Warm walnut acoustics and analog patch cables tonight.',
      location: 'Berlin Loft',
    },
  ];

  for (const item of samplePosts) {
    const postRef = doc(collection(db, 'posts'));
    batch.set(postRef, {
      authorId: author.uid,
      authorUsername: author.username,
      authorAvatar: author.avatarUrl,
      authorIsPrivate: author.isPrivate,
      mediaUrl: item.preset.url,
      mediaType: 'image',
      caption: item.caption,
      location: item.location,
      category: item.preset.category,
      likesCount: 0,
      commentsCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  batch.update(doc(db, 'users', author.uid), {
    postsCount: increment(samplePosts.length),
    updatedAt: serverTimestamp(),
  });

  const storyRef = doc(collection(db, 'stories'));
  batch.set(storyRef, {
    authorId: author.uid,
    authorUsername: author.username,
    authorAvatar: author.avatarUrl,
    mediaUrl: NIQ_MEDIA_PRESETS[2].url,
    mediaType: 'image',
    overlayText: 'Dusk walk through Shibuya',
    viewsCount: 0,
    createdAt: serverTimestamp(),
    expiresAt: Timestamp.fromMillis(Date.now() + 24 * 60 * 60 * 1000),
  });

  for (const reelPreset of NIQ_REEL_PRESETS) {
    const reelRef = doc(collection(db, 'reels'));
    batch.set(reelRef, {
      authorId: author.uid,
      authorUsername: author.username,
      authorAvatar: author.avatarUrl,
      authorIsPrivate: author.isPrivate,
      videoUrl: reelPreset.videoUrl,
      posterUrl: reelPreset.posterUrl,
      caption: `${reelPreset.label} — captured on NIQ`,
      audioTrack: reelPreset.audioTrack,
      likesCount: 0,
      commentsCount: 0,
      viewsCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'posts');
  }
}
