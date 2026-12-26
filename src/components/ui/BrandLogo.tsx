import React, { useState } from 'react';

interface BrandLogoProps {
  compact?: boolean;
  inverted?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ compact = false, inverted = true }) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg overflow-hidden border ${
          inverted
            ? 'bg-white/95 border-white/20'
            : 'bg-ink-900 border-ink-800'
        }`}
      >
        {!imgFailed ? (
          <img
            src="https://www.legendaryone.in/logo.png"
            alt="Legendary One logo"
            className="h-7 w-7 object-contain"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <svg
            viewBox="0 0 32 32"
            className="h-6 w-6"
            aria-label="LEO monogram"
            role="img"
          >
            <rect width="32" height="32" rx="6" fill="#FF5A3C" />
            <path d="M9 8h4v12h10v4H9V8z" fill="#121214" />
          </svg>
        )}
      </div>
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div className={`truncate font-bold tracking-tight text-[15px] ${inverted ? 'text-white' : 'text-ink-900 dark:text-white'}`}>
            LEO <span className="text-coral-500">FootwearPro</span>
          </div>
          <div className={`truncate text-[10.5px] font-medium tracking-wide ${inverted ? 'text-zinc-400' : 'text-chalk-500 dark:text-zinc-400'}`}>
            Size Matrices &amp; Production
          </div>
        </div>
      )}
    </div>
  );
};
