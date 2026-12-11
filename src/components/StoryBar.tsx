import React from 'react';
import { Plus } from 'lucide-react';
import type { Story, UserProfile } from '../types/niq';
import { Avatar } from './Avatar';

interface StoryBarProps {
  me: UserProfile;
  stories: Story[];
  viewedStoryIds: Set<string>;
  onOpenCreateStory: () => void;
  onOpenAuthorStories: (authorId: string) => void;
}

export const StoryBar: React.FC<StoryBarProps> = ({
  me,
  stories,
  viewedStoryIds,
  onOpenCreateStory,
  onOpenAuthorStories,
}) => {
  // Group stories by authorId preserving most recent first
  const grouped = new Map<string, Story[]>();
  for (const story of stories) {
    const list = grouped.get(story.authorId) || [];
    list.push(story);
    grouped.set(story.authorId, list);
  }

  const myStories = grouped.get(me.uid) || [];
  const otherAuthors = Array.from(grouped.entries()).filter(([uid]) => uid !== me.uid);

  return (
    <div className="border-b border-zinc-200 dark:border-zinc-800/80 py-4 px-2 sm:px-0">
      <div className="flex items-center gap-4 overflow-x-auto no-scrollbar px-2">
        {/* Own Story Slot */}
        <div className="flex flex-col items-center gap-1.5 shrink-0">
          <div className="relative">
            <button
              type="button"
              onClick={() => (myStories.length > 0 ? onOpenAuthorStories(me.uid) : onOpenCreateStory())}
              className="min-h-[44px] min-w-[44px] rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
              aria-label={myStories.length > 0 ? 'View your story' : 'Add a 24h story'}
            >
              <Avatar src={me.avatarUrl} username={me.username} size="lg" ring={myStories.length > 0} />
            </button>
            <button
              type="button"
              onClick={onOpenCreateStory}
              aria-label="Create new story"
              className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-rose-600 text-white border-2 border-zinc-50 dark:border-zinc-950 flex items-center justify-center hover:bg-rose-500 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          <span className="text-xs text-zinc-600 dark:text-zinc-400 max-w-[72px] truncate">
            Your story
          </span>
        </div>

        {/* Active 24h Stories from Community */}
        {otherAuthors.map(([authorId, authorStories]) => {
          const latest = authorStories[0];
          const allViewed = authorStories.every((s) => viewedStoryIds.has(s.id));
          return (
            <button
              key={authorId}
              type="button"
              onClick={() => onOpenAuthorStories(authorId)}
              className="flex flex-col items-center gap-1.5 shrink-0 min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 rounded-xl"
            >
              <Avatar
                src={latest.authorAvatar}
                username={latest.authorUsername}
                size="lg"
                ring={!allViewed}
              />
              <span className="text-xs text-zinc-700 dark:text-zinc-300 max-w-[72px] truncate">
                {latest.authorUsername}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
