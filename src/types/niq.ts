export type NavTab =
  | 'home'
  | 'search'
  | 'create'
  | 'reels'
  | 'profile'
  | 'messages'
  | 'notifications'
  | 'virtual-studio';

export const NIQ_LIMITS = {
  USERNAME_MIN: 3,
  USERNAME_MAX: 30,
  USERNAME_REGEX: /^[a-z0-9_.]+$/,
  DISPLAY_NAME_MAX: 60,
  BIO_MAX: 220,
  CAPTION_MAX: 2200,
  LOCATION_MAX: 100,
  COMMENT_MAX: 500,
  MESSAGE_MAX: 2000,
  STORY_OVERLAY_MAX: 200,
  GROUP_NAME_MAX: 80,
  REPORT_REASON_MAX: 300,
  REPORT_DETAILS_MAX: 1000,
} as const;

export interface UserProfile {
  uid: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  isPrivate: boolean;
  followersCount: number;
  followingCount: number;
  postsCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface FollowEdge {
  followerId: string;
  targetId: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  createdAt: number;
}

export interface FollowRequest {
  requesterId: string;
  requesterUsername: string;
  requesterDisplayName: string;
  requesterAvatar: string;
  targetId: string;
  createdAt: number;
}

export interface BlockEdge {
  blockerId: string;
  blockedId: string;
  blockedUsername: string;
  createdAt: number;
}

export interface Post {
  id: string;
  authorId: string;
  authorUsername: string;
  authorAvatar: string;
  authorIsPrivate: boolean;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  caption: string;
  location: string;
  category: string;
  likesCount: number;
  commentsCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface Comment {
  id: string;
  authorId: string;
  authorUsername: string;
  authorAvatar: string;
  text: string;
  createdAt: number;
}

export interface Story {
  id: string;
  authorId: string;
  authorUsername: string;
  authorAvatar: string;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  overlayText: string;
  viewsCount: number;
  createdAt: number;
  expiresAt: number;
}

export interface Reel {
  id: string;
  authorId: string;
  authorUsername: string;
  authorAvatar: string;
  authorIsPrivate: boolean;
  videoUrl: string;
  posterUrl: string;
  caption: string;
  audioTrack: string;
  likesCount: number;
  commentsCount: number;
  viewsCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface ParticipantSummary {
  uid: string;
  username: string;
  displayName: string;
  avatarUrl: string;
}

export interface Conversation {
  id: string;
  isGroup: boolean;
  name: string;
  avatarUrl: string;
  participantIds: string[];
  adminIds: string[];
  participantSummaries: string;
  parsedParticipants: Record<string, ParticipantSummary>;
  lastMessageText: string;
  lastSenderId: string;
  lastMessageAt: number;
  createdAt: number;
  updatedAt: number;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderUsername: string;
  senderAvatar: string;
  text: string;
  mediaUrl: string;
  mediaType: 'none' | 'image' | 'video' | 'post_share';
  sharedPostId: string;
  createdAt: number;
}

export type NotificationType =
  | 'like'
  | 'comment'
  | 'follow'
  | 'follow_request'
  | 'follow_accept'
  | 'message'
  | 'story_reply';

export interface NotificationItem {
  id: string;
  recipientId: string;
  actorId: string;
  actorUsername: string;
  actorAvatar: string;
  type: NotificationType;
  targetId: string;
  previewText: string;
  read: boolean;
  createdAt: number;
}

export interface VirtualStudioItem {
  id: string;
  ownerId: string;
  demoUsername: string;
  demoDisplayName: string;
  demoBio: string;
  demoAvatar: string;
  virtualFollowers: number;
  virtualFollowing: number;
  virtualPostsCount: number;
  demoPostCaption: string;
  demoPostMediaUrl: string;
  virtualLikes: number;
  virtualViews: number;
  virtualComments: number;
  isVirtualDemo: true;
  createdAt: number;
  updatedAt: number;
}
