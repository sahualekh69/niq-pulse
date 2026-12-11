import React from 'react';
import { Bell, CheckCheck, UserPlus, Check, X } from 'lucide-react';
import type { FollowRequest, NotificationItem, UserProfile } from '../types/niq';
import { Avatar } from './Avatar';
import { formatRelativeTime } from '../lib/media';
import {
  acceptFollowRequest,
  declineFollowRequest,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/niqService';

interface NotificationsViewProps {
  me: UserProfile;
  notifications: NotificationItem[];
  followRequests: FollowRequest[];
  onRefreshRequests: () => void;
  onOpenProfile: (uid: string) => void;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  me,
  notifications,
  followRequests,
  onRefreshRequests,
  onOpenProfile,
}) => {
  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleAccept = async (req: FollowRequest) => {
    await acceptFollowRequest(me, req);
    onRefreshRequests();
  };

  const handleDecline = async (req: FollowRequest) => {
    await declineFollowRequest(me.uid, req.requesterId);
    onRefreshRequests();
  };

  return (
    <div className="py-4 px-4 sm:px-0 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-xl font-bold">Notifications</h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Activity across your posts, followers, and messages
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => markAllNotificationsRead(notifications)}
            className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-900"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            <span>Mark all read</span>
          </button>
        )}
      </div>

      {/* Private Account Follow Requests */}
      {followRequests.length > 0 && (
        <section className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <UserPlus className="w-4 h-4 text-rose-500" />
            <span>Follow Requests ({followRequests.length})</span>
          </div>
          <div className="space-y-3">
            {followRequests.map((req) => (
              <div key={req.requesterId} className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onOpenProfile(req.requesterId)}
                  className="flex items-center gap-3 min-w-0 text-left"
                >
                  <Avatar src={req.requesterAvatar} username={req.requesterUsername} size="sm" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{req.requesterUsername}</p>
                    <p className="text-xs text-zinc-500 truncate">{req.requesterDisplayName}</p>
                  </div>
                </button>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleAccept(req)}
                    className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Confirm</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDecline(req)}
                    aria-label="Decline request"
                    className="px-2.5 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Notification Feed */}
      <section className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 divide-y divide-zinc-100 dark:divide-zinc-800">
        {notifications.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Bell className="w-7 h-7 text-zinc-400 mx-auto" />
            <p className="text-sm font-medium">All caught up</p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Likes, comments, follows, and replies will appear here in real time.
            </p>
          </div>
        ) : (
          notifications.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (!item.read) void markNotificationRead(item.id);
                onOpenProfile(item.actorId);
              }}
              className={`w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/50 ${
                !item.read ? 'bg-rose-500/[0.04]' : ''
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Avatar src={item.actorAvatar} username={item.actorUsername} size="sm" />
                <div className="min-w-0 text-sm">
                  <p className="text-zinc-900 dark:text-zinc-100">
                    <span className="font-semibold mr-1.5">{item.actorUsername}</span>
                    <span className="text-zinc-600 dark:text-zinc-400">{item.previewText}</span>
                  </p>
                  <p className="text-xs text-zinc-400 mt-0.5 tabular-nums">
                    {formatRelativeTime(item.createdAt)}
                  </p>
                </div>
              </div>
              {!item.read && (
                <span className="text-[11px] font-semibold text-rose-500 shrink-0">New</span>
              )}
            </button>
          ))
        )}
      </section>
    </div>
  );
};
