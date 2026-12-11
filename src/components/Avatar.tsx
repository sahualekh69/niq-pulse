import React, { useState } from 'react';

interface AvatarProps {
  src?: string;
  username?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  ring?: boolean;
  online?: boolean;
}

const SIZE_MAP: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'w-7 h-7 text-xs',
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-16 h-16 text-lg',
  xl: 'w-24 h-24 text-2xl',
};

export const Avatar: React.FC<AvatarProps> = ({
  src,
  username = 'n',
  size = 'md',
  ring = false,
  online = false,
}) => {
  const [failed, setFailed] = useState(false);
  const initial = (username || 'N').charAt(0).toUpperCase();
  const showImg = Boolean(src) && !failed;

  return (
    <div className="relative inline-flex shrink-0">
      <div
        className={`rounded-full overflow-hidden flex items-center justify-center font-display font-semibold bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 ${SIZE_MAP[size]} ${
          ring ? 'ring-2 ring-rose-500 ring-offset-2 ring-offset-zinc-50 dark:ring-offset-zinc-950' : 'border border-zinc-200 dark:border-zinc-800'
        }`}
      >
        {showImg ? (
          <img
            src={src}
            alt={`${username} avatar`}
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <span>{initial}</span>
        )}
      </div>
      {online && (
        <span
          aria-label="Online"
          className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-zinc-950"
        />
      )}
    </div>
  );
};
