import React, { useEffect, useState } from 'react';
import { X, ChevronLeft, ChevronRight, Eye, Trash2, Send } from 'lucide-react';
import type { Story, UserProfile } from '../types/niq';
import { Avatar } from './Avatar';
import { formatRelativeTime } from '../lib/media';
import {
  deleteStory,
  getOrCreateDirectConversation,
  getUserProfile,
  recordStoryView,
  sendMessage,
} from '../services/niqService';

interface StoryViewerModalProps {
  stories: Story[];
  initialIndex?: number;
  me: UserProfile;
  onClose: () => void;
  onViewed: (storyId: string) => void;
  onOpenProfile: (uid: string) => void;
}

export const StoryViewerModal: React.FC<StoryViewerModalProps> = ({
  stories,
  initialIndex = 0,
  me,
  onClose,
  onViewed,
  onOpenProfile,
}) => {
  const [index, setIndex] = useState(initialIndex);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [replySent, setReplySent] = useState(false);

  const current = stories[index];

  useEffect(() => {
    if (!current) {
      onClose();
      return;
    }
    setProgress(0);
    setReplySent(false);
    onViewed(current.id);
    void recordStoryView(current, me);
  }, [current?.id]);

  useEffect(() => {
    if (!current || paused) return;
    const duration = current.mediaType === 'video' ? 10000 : 5500;
    const tick = 50;
    const timer = window.setInterval(() => {
      setProgress((prev) => {
        const next = prev + (tick / duration) * 100;
        if (next >= 100) {
          if (index < stories.length - 1) {
            setIndex((i) => i + 1);
            return 0;
          } else {
            onClose();
            return 100;
          }
        }
        return next;
      });
    }, tick);
    return () => window.clearInterval(timer);
  }, [current, paused, index, stories.length, onClose]);

  if (!current) return null;

  const hoursLeft = Math.max(1, Math.ceil((current.expiresAt - Date.now()) / (60 * 60 * 1000)));

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim() || current.authorId === me.uid) return;
    setPaused(true);
    try {
      const target = await getUserProfile(current.authorId);
      if (!target) return;
      const conv = await getOrCreateDirectConversation(me, target);
      await sendMessage({
        conversation: conv,
        sender: me,
        text: `Replied to your story: "${replyText.trim()}"`,
      });
      setReplyText('');
      setReplySent(true);
    } finally {
      setPaused(false);
    }
  };

  const handleDelete = async () => {
    await deleteStory(current.id);
    if (stories.length <= 1) {
      onClose();
    } else if (index >= stories.length - 1) {
      setIndex(Math.max(0, index - 1));
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-0 sm:p-6">
      <div className="relative w-full max-w-[430px] h-full sm:h-[85vh] sm:rounded-3xl overflow-hidden bg-zinc-900 flex flex-col">
        {/* Progress Bars */}
        <div className="absolute top-0 left-0 right-0 z-20 p-3 pt-4 bg-gradient-to-b from-black/75 to-transparent space-y-3">
          <div className="flex items-center gap-1.5">
            {stories.map((s, idx) => (
              <div key={s.id} className="flex-1 h-1 rounded-full bg-white/25 overflow-hidden">
                <div
                  className="h-full bg-white transition-none"
                  style={{
                    width:
                      idx < index ? '100%' : idx === index ? `${progress}%` : '0%',
                  }}
                />
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenProfile(current.authorId);
              }}
              className="flex items-center gap-2.5 text-left min-h-[44px]"
            >
              <Avatar src={current.authorAvatar} username={current.authorUsername} size="sm" />
              <div>
                <p className="text-sm font-semibold text-white">{current.authorUsername}</p>
                <p className="text-xs text-zinc-300">
                  {formatRelativeTime(current.createdAt)} · {hoursLeft}h left
                </p>
              </div>
            </button>
            <div className="flex items-center gap-1">
              {current.authorId === me.uid && (
                <button
                  type="button"
                  onClick={handleDelete}
                  aria-label="Delete story"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center text-white/80 hover:text-rose-400"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close story viewer"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-white"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
          </div>
        </div>

        {/* Media Canvas */}
        <div
          className="relative flex-1 bg-black flex items-center justify-center select-none"
          onPointerDown={() => setPaused(true)}
          onPointerUp={() => setPaused(false)}
        >
          {current.mediaType === 'video' ? (
            <video
              src={current.mediaUrl}
              autoPlay
              playsInline
              loop
              className="w-full h-full object-cover"
            />
          ) : (
            <img
              src={current.mediaUrl}
              alt={current.overlayText || `${current.authorUsername} story`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          )}

          {current.overlayText && (
            <div className="absolute inset-x-6 bottom-24 z-10 bg-black/65 backdrop-blur-md text-white px-4 py-3 rounded-2xl text-center text-sm font-medium">
              {current.overlayText}
            </div>
          )}

          {/* Tap Nav Regions */}
          <button
            type="button"
            aria-label="Previous story"
            onClick={() => index > 0 && setIndex((i) => i - 1)}
            className="absolute inset-y-20 left-0 w-1/3 z-10 flex items-center justify-start pl-2 text-white/0 hover:text-white/70 transition-colors"
          >
            {index > 0 && <ChevronLeft className="w-7 h-7" />}
          </button>
          <button
            type="button"
            aria-label="Next story"
            onClick={() => (index < stories.length - 1 ? setIndex((i) => i + 1) : onClose())}
            className="absolute inset-y-20 right-0 w-1/3 z-10 flex items-center justify-end pr-2 text-white/0 hover:text-white/70 transition-colors"
          >
            <ChevronRight className="w-7 h-7" />
          </button>
        </div>

        {/* Footer: Views or Reply */}
        <div className="p-3 bg-black/80 border-t border-white/10">
          {current.authorId === me.uid ? (
            <div className="flex items-center justify-center gap-2 py-2 text-xs text-zinc-300 tabular-nums">
              <Eye className="w-4 h-4" />
              <span>{current.viewsCount} views · Expires in {hoursLeft}h</span>
            </div>
          ) : (
            <form onSubmit={handleReply} className="flex items-center gap-2">
              <input
                type="text"
                value={replyText}
                onFocus={() => setPaused(true)}
                onBlur={() => setPaused(false)}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder={replySent ? 'Reply sent via DM' : `Reply to ${current.authorUsername}...`}
                className="flex-1 px-4 py-2.5 rounded-full bg-white/10 border border-white/15 text-sm text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
              <button
                type="submit"
                aria-label="Send story reply"
                className="min-h-[44px] min-w-[44px] rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
