import React from 'react';

interface NiqLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
}

export const NiqLogo: React.FC<NiqLogoProps> = ({ size = 'md', showWordmark = true }) => {
  const boxSize = size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-11 h-11' : 'w-8 h-8';
  const textSize = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-3xl' : 'text-xl';

  return (
    <div className="inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0">
      <svg
        viewBox="0 0 40 40"
        className={`${boxSize} shrink-0`}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="niqPrism" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F43F5E" />
            <stop offset="55%" stopColor="#E11D48" />
            <stop offset="100%" stopColor="#FB7185" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="36" height="36" rx="10" fill="url(#niqPrism)" />
        <path
          d="M12.5 27.5V12.5L21.5 27.5V12.5"
          stroke="white"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="27.5" cy="14" r="2.2" fill="white" />
        <path
          d="M27.5 19.5V27.5"
          stroke="white"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      </svg>
      {showWordmark && (
        <span className={`font-display font-extrabold tracking-tight text-zinc-950 dark:text-zinc-50 ${textSize}`}>
          NIQ <span className="text-rose-500">Pulse</span>
        </span>
      )}
    </div>
  );
};
