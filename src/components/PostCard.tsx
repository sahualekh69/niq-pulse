import React, { useEffect, useState } from 'react';
import {
  Heart,
  MessageCircle,
  Send,
  Bookmark,
  MoreHorizontal,
  MapPin,
  Pencil,
  Trash2,
  Flag,
  Ban,
  Check,
  X,
} from 'lucide-react';
import type { Comment, Post, UserProfile } from '../types/niq';
import { Avatar } from './Avatar';
import { formatCompactNumber, formatRelativeTime } from '../lib/media';
import {
  addPostComment,
  blockUser,
  deletePost,
  deletePostComment,
  getPostComments,
  hasUserLikedPost,
  submitReport,
  togglePostLike,
  toggleSavePost,
  updatePost,
} from '../services/niqService';

interface PostCardProps {
  post: Post;
  me: UserProfile;
  isSaved: boolean;
  onToggleSaved: (postId: string, saved: boolean) => void;
  onOpenProfile: (uid: string) => void;
  onSharePost: (post: Post) => void;
  onAuthorBlocked: (blockedUid: string) => void;
}

export const PostCard: React.FC<PostCardProps> = ({
  post,
  me,
  isSaved,
  onToggleSaved,
  onOpenProfile,
  onSharePost,
  onAuthorBlocked,
}) => {
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(post.likesCount);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editCaption, setEditCaption] = useState(post.caption);
  const [editLocation, setEditLocation] = useState(post.location);
  const [reporting, setReporting] = useState(false);
  const [reportReason, setReportReason] = useState('Spam or misleading');
  const [feedbackBanner, setFeedbackBanner] = useState('');
  const [heartBurst, setHeartBurst] = useState(false);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setLikeCount(post.likesCount);
  }, [post.likesCount]);

  useEffect(() => {
    let active = true;
    hasUserLikedPost(post.id, me.uid)
      .then((res) => {
        if (active) setLiked(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [post.id, me.uid]);

  const handleToggleLike = async (forceLike = false) => {
    if (forceLike && liked) {
      setHeartBurst(true);
      setTimeout(() => setHeartBurst(false), 550);
      return;
    }
    const prevLiked = liked;
    const nextLiked = !prevLiked;
    setLiked(nextLiked);
    setLikeCount((c) => Math.max(0, c + (nextLiked ? 1 : -1)));
    if (nextLiked) {
      setHeartBurst(true);
      setTimeout(() => setHeartBurst(false), 550);
    }
    try {
      await togglePostLike(post, me);
    } catch {
      setLiked(prevLiked);
      setLikeCount((c) => Math.max(0, c + (prevLiked ? 1 : -1)));
    }
  };

  const handleOpenComments = async () => {
    const next = !commentsOpen;
    setCommentsOpen(next);
    if (next) {
      setLoadingComments(true);
      try {
        const list = await getPostComments(post.id);
        setComments(list);
      } finally {
        setLoadingComments(false);
      }
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    const text = commentText.trim();
    setCommentText('');
    const created = await addPostComment(post, me, text);
    setComments((prev) => [...prev, created]);
  };

  const handleDeleteComment = async (commentId: string) => {
    await deletePostComment(post.id, commentId);
    setComments((prev) => prev.filter((c) => c.id !== commentId));
  };

  const handleSaveEdit = async () => {
    await updatePost(post.id, {
      caption: editCaption,
      location: editLocation,
      category: post.category,
    });
    setEditing(false);
    setMenuOpen(false);
  };

  const handleDeletePost = async () => {
    await deletePost(post);
    setMenuOpen(false);
  };

  const handleSaveBookmark = async () => {
    const next = await toggleSavePost(me.uid, post.id, isSaved);
    onToggleSaved(post.id, next);
  };

  const handleSubmitReport = async () => {
    await submitReport({
      reporterId: me.uid,
      targetType: 'post',
      targetId: post.id,
      reason: reportReason,
      details: `Reported post by @${post.authorUsername}`,
    });
    setReporting(false);
    setMenuOpen(false);
    setFeedbackBanner('Report submitted. Thank you for helping keep NIQ safe.');
  };

  const handleBlockAuthor = async () => {
    await blockUser(
      me.uid,
      {
        uid: post.authorId,
        username: post.authorUsername,
        displayName: post.authorUsername,
        bio: '',
        avatarUrl: post.authorAvatar,
        isPrivate: post.authorIsPrivate,
        followersCount: 0,
        followingCount: 0,
        postsCount: 0,
        createdAt: 0,
        updatedAt: 0,
      },
      false
    );
    setMenuOpen(false);
    onAuthorBlocked(post.authorId);
  };

  const isMine = post.authorId === me.uid;

  return (
    <article className="border-b border-zinc-200 dark:border-zinc-800/80 pb-5 pt-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 px-4 sm:px-0 mb-3 relative">
        <button
          type="button"
          onClick={() => onOpenProfile(post.authorId)}
          className="flex items-center gap-3 text-left min-h-[44px]"
        >
          <Avatar src={post.authorAvatar} username={post.authorUsername} size="sm" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-sm font-semibold text-zinc-950 dark:text-zinc-50 truncate">
              <span>{post.authorUsername}</span>
              <span className="text-zinc-400 font-normal" aria-hidden="true">·</span>
              <span className="text-xs font-normal text-zinc-500 dark:text-zinc-400">
                {formatRelativeTime(post.createdAt)}
              </span>
            </div>
            {post.location && (
              <p className="text-xs text-zinc-500 dark:text-zinc-400 flex items-center gap-1 truncate">
                <MapPin className="w-3 h-3 shrink-0" />
                <span className="truncate">{post.location}</span>
              </p>
            )}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          aria-label="Post options"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
        >
          <MoreHorizontal className="w-5 h-5" />
        </button>

        {menuOpen && (
          <div className="absolute right-4 sm:right-0 top-12 z-20 w-52 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-lg py-1.5 text-sm">
            {isMine ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(true);
                    setMenuOpen(false);
                  }}
                  className="w-full px-4 py-2.5 text-left flex items-center gap-2.5 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <Pencil className="w-4 h-4" />
                  <span>Edit post</span>
                </button>
                <button
                  type="button"
                  onClick={handleDeletePost}
                  className="w-full px-4 py-2.5 text-left flex items-center gap-2.5 text-rose-600 hover:bg-rose-500/10"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete post</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setReporting(true);
                    setMenuOpen(false);
                  }}
                  className="w-full px-4 py-2.5 text-left flex items-center gap-2.5 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <Flag className="w-4 h-4" />
                  <span>Report post</span>
                </button>
                <button
                  type="button"
                  onClick={handleBlockAuthor}
                  className="w-full px-4 py-2.5 text-left flex items-center gap-2.5 text-rose-600 hover:bg-rose-500/10"
                >
                  <Ban className="w-4 h-4" />
                  <span>Block @{post.authorUsername}</span>
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {feedbackBanner && (
        <div className="mx-4 sm:mx-0 mb-3 px-4 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-900 text-xs text-zinc-700 dark:text-zinc-300 flex items-center justify-between">
          <span>{feedbackBanner}</span>
          <button type="button" onClick={() => setFeedbackBanner('')} aria-label="Dismiss">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {reporting && (
        <div className="mx-4 sm:mx-0 mb-3 p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-3">
          <p className="text-sm font-semibold">Report this post</p>
          <select
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm"
          >
            <option>Spam or misleading</option>
            <option>Harassment or hate</option>
            <option>Inappropriate or explicit media</option>
            <option>Intellectual property concern</option>
          </select>
          <div className="flex items-center gap-2 justify-end">
            <button
              type="button"
              onClick={() => setReporting(false)}
              className="px-3.5 py-2 rounded-xl text-xs font-medium text-zinc-600 dark:text-zinc-400"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmitReport}
              className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-medium"
            >
              Submit report
            </button>
          </div>
        </div>
      )}

      {/* Media Frame */}
      <div
        className="relative bg-zinc-900 sm:rounded-2xl overflow-hidden border-y sm:border border-zinc-200 dark:border-zinc-800 select-none"
        onDoubleClick={() => handleToggleLike(true)}
      >
        {post.mediaType === 'video' ? (
          <video
            src={post.mediaUrl}
            controls
            playsInline
            preload="metadata"
            className="w-full max-h-[600px] object-contain bg-black"
          />
        ) : !imgError ? (
          <img
            src={post.mediaUrl}
            alt={post.caption || `Post by ${post.authorUsername}`}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full max-h-[600px] object-cover"
          />
        ) : (
          <div className="w-full aspect-[4/3] bg-zinc-900 flex flex-col items-center justify-center p-6 text-center text-zinc-400 text-sm">
            <p className="font-medium text-zinc-200">Media unavailable</p>
            <p className="text-xs mt-1">{post.caption || 'NIQ Post'}</p>
          </div>
        )}

        {heartBurst && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <Heart className="w-20 h-20 text-rose-500 fill-rose-500 drop-shadow-xl animate-ping" />
          </div>
        )}
      </div>

      {/* Action Row */}
      <div className="flex items-center justify-between px-3 sm:px-0 pt-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => handleToggleLike(false)}
            aria-label={liked ? 'Unlike post' : 'Like post'}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center gap-1.5 px-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
          >
            <Heart
              className={`w-5 h-5 transition-transform active:scale-125 ${
                liked ? 'text-rose-500 fill-rose-500' : 'text-zinc-800 dark:text-zinc-200'
              }`}
            />
            <span className="text-sm font-medium tabular-nums">{formatCompactNumber(likeCount)}</span>
          </button>

          <button
            type="button"
            onClick={handleOpenComments}
            aria-label="Comments"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center gap-1.5 px-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
          >
            <MessageCircle className="w-5 h-5 text-zinc-800 dark:text-zinc-200" />
            <span className="text-sm font-medium tabular-nums">
              {formatCompactNumber(comments.length > 0 ? comments.length : post.commentsCount)}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSharePost(post)}
            aria-label="Share post"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
          >
            <Send className="w-5 h-5 text-zinc-800 dark:text-zinc-200" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleSaveBookmark}
          aria-label={isSaved ? 'Remove bookmark' : 'Save post'}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
        >
          <Bookmark
            className={`w-5 h-5 ${
              isSaved ? 'text-zinc-950 dark:text-zinc-50 fill-current' : 'text-zinc-800 dark:text-zinc-200'
            }`}
          />
        </button>
      </div>

      {/* Caption / Edit Form */}
      <div className="px-4 sm:px-0 mt-1 space-y-2">
        {editing ? (
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 p-3 space-y-2.5 bg-white dark:bg-zinc-900">
            <textarea
              rows={2}
              value={editCaption}
              onChange={(e) => setEditCaption(e.target.value)}
              placeholder="Write a caption..."
              className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm resize-none"
            />
            <input
              type="text"
              value={editLocation}
              onChange={(e) => setEditLocation(e.target.value)}
              placeholder="Location (optional)"
              className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="px-3 py-1.5 rounded-xl text-xs font-medium text-zinc-500"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                className="px-3.5 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-medium inline-flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Save</span>
              </button>
            </div>
          </div>
        ) : (
          post.caption && (
            <p className="text-sm leading-relaxed text-zinc-900 dark:text-zinc-100">
              <button
                type="button"
                onClick={() => onOpenProfile(post.authorId)}
                className="font-semibold mr-2 hover:underline"
              >
                {post.authorUsername}
              </button>
              <span>{post.caption}</span>
            </p>
          )
        )}

        <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
          <span>{post.category}</span>
          {!commentsOpen && post.commentsCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={handleOpenComments}
                className="hover:text-zinc-800 dark:hover:text-zinc-200"
              >
                View all {post.commentsCount} comments
              </button>
            </>
          )}
        </div>
      </div>

      {/* Comments Drawer */}
      {commentsOpen && (
        <div className="px-4 sm:px-0 mt-3 pt-3 border-t border-zinc-100 dark:border-zinc-900 space-y-3">
          {loadingComments ? (
            <p className="text-xs text-zinc-500">Loading comments...</p>
          ) : comments.length === 0 ? (
            <p className="text-xs text-zinc-500">No comments yet. Start the conversation.</p>
          ) : (
            <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
              {comments.map((c) => (
                <div key={c.id} className="flex items-start justify-between gap-2 text-sm">
                  <div className="flex items-start gap-2 min-w-0">
                    <Avatar src={c.authorAvatar} username={c.authorUsername} size="xs" />
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onOpenProfile(c.authorId)}
                        className="font-semibold text-xs mr-1.5 hover:underline"
                      >
                        {c.authorUsername}
                      </button>
                      <span className="text-zinc-800 dark:text-zinc-200 text-xs break-words">
                        {c.text}
                      </span>
                      <p className="text-[11px] text-zinc-400 mt-0.5">
                        {formatRelativeTime(c.createdAt)}
                      </p>
                    </div>
                  </div>
                  {(c.authorId === me.uid || isMine) && (
                    <button
                      type="button"
                      onClick={() => handleDeleteComment(c.id)}
                      aria-label="Delete comment"
                      className="text-zinc-400 hover:text-rose-500 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleAddComment} className="flex items-center gap-2">
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Add a comment..."
              maxLength={500}
              className="flex-1 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
            <button
              type="submit"
              disabled={!commentText.trim()}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-medium disabled:opacity-40 transition-colors"
            >
              Post
            </button>
          </form>
        </div>
      )}
    </article>
  );
};
