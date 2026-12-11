import React, { useEffect, useRef, useState } from 'react';
import {
  Send,
  Users,
  Plus,
  ArrowLeft,
  Image as ImageIcon,
  LogOut,
  X,
  Check,
  MessageSquarePlus,
} from 'lucide-react';
import type { ChatMessage, Conversation, UserProfile } from '../types/niq';
import { Avatar } from './Avatar';
import { formatRelativeTime, uploadMediaFile } from '../lib/media';
import {
  createGroupConversation,
  getOrCreateDirectConversation,
  leaveGroupConversation,
  searchUsers,
  sendMessage,
  subscribeMessages,
} from '../services/niqService';

interface MessagesViewProps {
  me: UserProfile;
  conversations: Conversation[];
  activeConversationId: string | null;
  onlineUids: Set<string>;
  typingMap: Record<string, string[]>;
  onSelectConversation: (id: string | null) => void;
  onEmitTyping: (conversationId: string, recipientIds: string[], isTyping: boolean) => void;
  onOpenProfile: (uid: string) => void;
}

export const MessagesView: React.FC<MessagesViewProps> = ({
  me,
  conversations,
  activeConversationId,
  onlineUids,
  typingMap,
  onSelectConversation,
  onEmitTyping,
  onOpenProfile,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [uploading, setUploading] = useState(false);
  const [newChatModal, setNewChatModal] = useState<'none' | 'dm' | 'group'>('none');
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [selectedMembers, setSelectedMembers] = useState<UserProfile[]>([]);
  const [groupName, setGroupName] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const typingTimerRef = useRef<number | null>(null);

  const activeConv = conversations.find((c) => c.id === activeConversationId) || null;

  useEffect(() => {
    if (!activeConv) {
      setMessages([]);
      return;
    }
    const unsub = subscribeMessages(activeConv.id, (msgs) => {
      setMessages(msgs);
      window.setTimeout(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    });
    return unsub;
  }, [activeConv?.id]);

  useEffect(() => {
    if (newChatModal === 'none') return;
    searchUsers(userSearch, 30)
      .then((list) => setAllUsers(list.filter((u) => u.uid !== me.uid)))
      .catch(() => {});
  }, [newChatModal, userSearch, me.uid]);

  const getConversationMeta = (conv: Conversation) => {
    if (conv.isGroup) {
      return {
        title: conv.name || 'Group Chat',
        avatar: conv.avatarUrl,
        subtitle: `${conv.participantIds.length} members`,
        otherUid: '',
        isOnline: conv.participantIds.some((id) => id !== me.uid && onlineUids.has(id)),
      };
    }
    const otherId = conv.participantIds.find((id) => id !== me.uid) || me.uid;
    const summary = conv.parsedParticipants[otherId];
    return {
      title: summary?.username || 'NIQ User',
      avatar: summary?.avatarUrl || '',
      subtitle: summary?.displayName || '',
      otherUid: otherId,
      isOnline: onlineUids.has(otherId),
    };
  };

  const handleTextChange = (val: string) => {
    setText(val);
    if (!activeConv) return;
    onEmitTyping(activeConv.id, activeConv.participantIds, Boolean(val.trim()));
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => {
      onEmitTyping(activeConv.id, activeConv.participantIds, false);
    }, 1800);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || !text.trim()) return;
    const payload = text.trim();
    setText('');
    onEmitTyping(activeConv.id, activeConv.participantIds, false);
    await sendMessage({
      conversation: activeConv,
      sender: me,
      text: payload,
    });
  };

  const handleMediaUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeConv) return;
    setUploading(true);
    try {
      const uploaded = await uploadMediaFile(file);
      await sendMessage({
        conversation: activeConv,
        sender: me,
        text: '',
        mediaUrl: uploaded.url,
        mediaType: uploaded.mediaType,
      });
    } finally {
      setUploading(false);
    }
  };

  const handleStartDM = async (other: UserProfile) => {
    const conv = await getOrCreateDirectConversation(me, other);
    setNewChatModal('none');
    onSelectConversation(conv.id);
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedMembers.length === 0) return;
    const conv = await createGroupConversation(me, selectedMembers, groupName);
    setSelectedMembers([]);
    setGroupName('');
    setNewChatModal('none');
    onSelectConversation(conv.id);
  };

  const typingUsers = activeConv ? (typingMap[activeConv.id] || []).filter((id) => id !== me.uid) : [];

  return (
    <div className="h-[calc(100vh-130px)] sm:h-[calc(100vh-100px)] flex rounded-none sm:rounded-3xl border-y sm:border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden">
      {/* Conversation List Pane */}
      <div
        className={`w-full md:w-80 border-r border-zinc-200 dark:border-zinc-800 flex flex-col ${
          activeConv ? 'hidden md:flex' : 'flex'
        }`}
      >
        <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-bold">Messages</h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setNewChatModal('dm')}
              title="New private chat"
              aria-label="New private chat"
              className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300"
            >
              <MessageSquarePlus className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setNewChatModal('group')}
              title="New group chat"
              aria-label="New group chat"
              className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300"
            >
              <Users className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800/70">
          {conversations.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm font-medium">No conversations yet</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Start a real-time private message or create a group chat.
              </p>
              <div className="flex justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setNewChatModal('dm')}
                  className="px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold"
                >
                  New DM
                </button>
                <button
                  type="button"
                  onClick={() => setNewChatModal('group')}
                  className="px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-semibold"
                >
                  New Group
                </button>
              </div>
            </div>
          ) : (
            conversations.map((conv) => {
              const meta = getConversationMeta(conv);
              const selected = conv.id === activeConv?.id;
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => onSelectConversation(conv.id)}
                  className={`w-full px-4 py-3.5 flex items-center gap-3 text-left transition-colors ${
                    selected
                      ? 'bg-zinc-100 dark:bg-zinc-800/80'
                      : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                  }`}
                >
                  {conv.isGroup ? (
                    <div className="w-11 h-11 rounded-full bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0">
                      <Users className="w-5 h-5" />
                    </div>
                  ) : (
                    <Avatar
                      src={meta.avatar}
                      username={meta.title}
                      size="md"
                      online={meta.isOnline}
                    />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold truncate">{meta.title}</span>
                      <span className="text-[11px] text-zinc-400 shrink-0 tabular-nums">
                        {formatRelativeTime(conv.lastMessageAt)}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                      {conv.lastMessageText || meta.subtitle}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Active Thread Pane */}
      <div className={`flex-1 flex flex-col ${activeConv ? 'flex' : 'hidden md:flex'}`}>
        {!activeConv ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-500">
              <Send className="w-6 h-6" />
            </div>
            <h3 className="font-display text-lg font-bold">Real-Time Messaging</h3>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-xs">
              Select a conversation or start a new private or group chat with NIQ creators.
            </p>
          </div>
        ) : (
          <>
            {/* Thread Header */}
            {(() => {
              const meta = getConversationMeta(activeConv);
              return (
                <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => onSelectConversation(null)}
                      aria-label="Back to conversations"
                      className="md:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    >
                      <ArrowLeft className="w-5 h-5" />
                    </button>
                    {activeConv.isGroup ? (
                      <div className="w-9 h-9 rounded-full bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0">
                        <Users className="w-4 h-4" />
                      </div>
                    ) : (
                      <Avatar
                        src={meta.avatar}
                        username={meta.title}
                        size="sm"
                        online={meta.isOnline}
                      />
                    )}
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => meta.otherUid && onOpenProfile(meta.otherUid)}
                        className="text-sm font-semibold truncate hover:underline block text-left"
                      >
                        {meta.title}
                      </button>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                        {typingUsers.length > 0
                          ? 'Typing...'
                          : activeConv.isGroup
                            ? `${activeConv.participantIds.length} members`
                            : meta.isOnline
                              ? 'Active now'
                              : meta.subtitle}
                      </p>
                    </div>
                  </div>

                  {activeConv.isGroup && (
                    <button
                      type="button"
                      onClick={async () => {
                        await leaveGroupConversation(activeConv, me.uid);
                        onSelectConversation(null);
                      }}
                      className="px-3 py-1.5 rounded-xl text-xs font-medium text-rose-500 hover:bg-rose-500/10 inline-flex items-center gap-1.5"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Leave</span>
                    </button>
                  )}
                </div>
              );
            })()}

            {/* Message Feed */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-zinc-50/50 dark:bg-zinc-950/40">
              {messages.map((m) => {
                const isMine = m.senderId === me.uid;
                return (
                  <div
                    key={m.id}
                    className={`flex items-end gap-2 ${isMine ? 'justify-end' : 'justify-start'}`}
                  >
                    {!isMine && (
                      <Avatar src={m.senderAvatar} username={m.senderUsername} size="xs" />
                    )}
                    <div
                      className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 text-sm space-y-2 ${
                        isMine
                          ? 'bg-rose-600 text-white rounded-br-sm'
                          : 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 border border-zinc-200 dark:border-zinc-700 rounded-bl-sm'
                      }`}
                    >
                      {activeConv.isGroup && !isMine && (
                        <p className="text-[11px] font-semibold opacity-75">
                          @{m.senderUsername}
                        </p>
                      )}
                      {m.mediaUrl && (
                        <div className="rounded-xl overflow-hidden max-w-[240px]">
                          {m.mediaType === 'video' ? (
                            <video src={m.mediaUrl} controls playsInline className="w-full max-h-56" />
                          ) : (
                            <img
                              src={m.mediaUrl}
                              alt="Shared attachment"
                              referrerPolicy="no-referrer"
                              className="w-full max-h-56 object-cover"
                            />
                          )}
                        </div>
                      )}
                      {m.text && <p className="break-words leading-relaxed">{m.text}</p>}
                      <p
                        className={`text-[10px] tabular-nums ${
                          isMine ? 'text-rose-100' : 'text-zinc-400'
                        }`}
                      >
                        {formatRelativeTime(m.createdAt)}
                      </p>
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={handleSend}
              className="p-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center gap-2 bg-white dark:bg-zinc-900"
            >
              <label className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer text-zinc-600 dark:text-zinc-300">
                <ImageIcon className="w-5 h-5" />
                <input
                  type="file"
                  accept="image/*,video/*"
                  onChange={handleMediaUpload}
                  disabled={uploading}
                  className="sr-only"
                />
              </label>
              <input
                type="text"
                value={text}
                onChange={(e) => handleTextChange(e.target.value)}
                placeholder={uploading ? 'Uploading media...' : 'Message...'}
                maxLength={2000}
                className="flex-1 px-4 py-2.5 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
              <button
                type="submit"
                disabled={!text.trim()}
                aria-label="Send message"
                className="min-h-[44px] min-w-[44px] rounded-2xl bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center disabled:opacity-40 transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </>
        )}
      </div>

      {/* New DM / Group Chat Modal */}
      {newChatModal !== 'none' && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white dark:bg-zinc-900 rounded-t-3xl sm:rounded-3xl border border-zinc-200 dark:border-zinc-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">
                {newChatModal === 'group' ? 'Create Group Chat' : 'New Private Message'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setNewChatModal('none');
                  setSelectedMembers([]);
                }}
                aria-label="Close"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {newChatModal === 'group' && (
              <input
                type="text"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="Group name (e.g. Tokyo Shoot Crew)"
                maxLength={80}
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm"
              />
            )}

            <input
              type="search"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search people..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm"
            />

            <div className="max-h-60 overflow-y-auto space-y-1.5">
              {allUsers.length === 0 ? (
                <p className="text-xs text-zinc-500 text-center py-6">
                  No other NIQ users found yet. Invite a friend to sign in!
                </p>
              ) : (
                allUsers.map((u) => {
                  const picked = selectedMembers.some((m) => m.uid === u.uid);
                  return (
                    <button
                      key={u.uid}
                      type="button"
                      onClick={() => {
                        if (newChatModal === 'dm') {
                          void handleStartDM(u);
                        } else {
                          setSelectedMembers((prev) =>
                            picked ? prev.filter((m) => m.uid !== u.uid) : [...prev, u]
                          );
                        }
                      }}
                      className="w-full px-3 py-2 rounded-xl flex items-center justify-between gap-3 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-left"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar src={u.avatarUrl} username={u.username} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold truncate">{u.username}</p>
                          <p className="text-xs text-zinc-500 truncate">{u.displayName}</p>
                        </div>
                      </div>
                      {newChatModal === 'group' && (
                        <span
                          className={`w-6 h-6 rounded-full border flex items-center justify-center ${
                            picked
                              ? 'bg-rose-600 border-rose-600 text-white'
                              : 'border-zinc-300 dark:border-zinc-700'
                          }`}
                        >
                          {picked && <Check className="w-3.5 h-3.5" />}
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>

            {newChatModal === 'group' && (
              <button
                type="button"
                disabled={selectedMembers.length === 0}
                onClick={handleCreateGroup}
                className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold disabled:opacity-40 flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" />
                <span>Create Group ({selectedMembers.length} selected)</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
