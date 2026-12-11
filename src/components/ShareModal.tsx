import React, { useEffect, useState } from 'react';
import { X, Send, Copy, Check } from 'lucide-react';
import type { Post, Reel, UserProfile } from '../types/niq';
import { Avatar } from './Avatar';
import { getOrCreateDirectConversation, searchUsers, sendMessage } from '../services/niqService';

interface ShareModalProps {
  me: UserProfile;
  item: { type: 'post'; data: Post } | { type: 'reel'; data: Reel };
  onClose: () => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({ me, item, onClose }) => {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [queryText, setQueryText] = useState('');
  const [sentTo, setSentTo] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    searchUsers(queryText, 12)
      .then((list) => setUsers(list.filter((u) => u.uid !== me.uid)))
      .catch(() => {});
  }, [queryText, me.uid]);

  const handleSendToUser = async (target: UserProfile) => {
    const conv = await getOrCreateDirectConversation(me, target);
    const mediaUrl = item.type === 'post' ? item.data.mediaUrl : item.data.videoUrl;
    const caption = item.data.caption || `${item.type === 'post' ? 'Post' : 'Reel'} by @${item.data.authorUsername}`;
    await sendMessage({
      conversation: conv,
      sender: me,
      text: `Shared @${item.data.authorUsername}'s ${item.type}: ${caption.slice(0, 140)}`,
      mediaUrl,
      mediaType: 'post_share',
      sharedPostId: item.data.id,
    });
    setSentTo((prev) => new Set(prev).add(target.uid));
  };

  const handleCopyLink = async () => {
    const url = `${window.location.origin}/?${item.type}=${item.data.id}`;
    await navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-md bg-white dark:bg-zinc-900 rounded-t-3xl sm:rounded-3xl border border-zinc-200 dark:border-zinc-800 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-bold">Share {item.type === 'post' ? 'Post' : 'Reel'}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share modal"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-zinc-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <input
          type="search"
          value={queryText}
          onChange={(e) => setQueryText(e.target.value)}
          placeholder="Search people to send in DM..."
          className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm"
        />

        <div className="max-h-60 overflow-y-auto space-y-2">
          {users.length === 0 ? (
            <p className="text-xs text-zinc-500 text-center py-4">No other users found yet.</p>
          ) : (
            users.map((u) => {
              const sent = sentTo.has(u.uid);
              return (
                <div key={u.uid} className="flex items-center justify-between gap-3 py-1.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar src={u.avatarUrl} username={u.username} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{u.username}</p>
                      <p className="text-xs text-zinc-500 truncate">{u.displayName}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={sent}
                    onClick={() => handleSendToUser(u)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 ${
                      sent
                        ? 'bg-emerald-500/15 text-emerald-500'
                        : 'bg-rose-600 hover:bg-rose-500 text-white'
                    }`}
                  >
                    {sent ? <Check className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}
                    <span>{sent ? 'Sent' : 'Send'}</span>
                  </button>
                </div>
              );
            })
          )}
        </div>

        <button
          type="button"
          onClick={handleCopyLink}
          className="w-full py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 text-sm font-medium flex items-center justify-center gap-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
        >
          {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
          <span>{copied ? 'Link copied' : 'Copy share link'}</span>
        </button>
      </div>
    </div>
  );
};
