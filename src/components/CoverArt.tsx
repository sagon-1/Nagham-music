import React, { useState } from 'react';
import { Music2 } from 'lucide-react';
import { CoverVariant } from '../types/music';

interface CoverArtProps {
  src?: string;
  variant?: CoverVariant;
  accentColor?: string;
  alt: string;
  className?: string;
  isPlaying?: boolean;
}

export const CoverArt: React.FC<CoverArtProps> = ({
  src,
  variant = 'waves',
  accentColor = '#ff0033',
  alt,
  className = '',
  isPlaying = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (src && !imgFailed) {
    return (
      <div
        className={`relative overflow-hidden bg-zinc-900 select-none ${className}`}
      >
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
        {isPlaying && (
          <div className="pointer-events-none absolute inset-0 bg-black/30 flex items-center justify-center">
            <div className="flex items-end gap-1 h-4" aria-hidden="true">
              <span className="w-1 bg-white rounded-full animate-[bounce_0.8s_ease-in-out_infinite] h-3" />
              <span className="w-1 bg-[#ff0033] rounded-full animate-[bounce_0.6s_ease-in-out_infinite_0.15s] h-4" />
              <span className="w-1 bg-white rounded-full animate-[bounce_0.9s_ease-in-out_infinite_0.3s] h-2.5" />
            </div>
          </div>
        )}
      </div>
    );
  }

  // Bespoke inline vector cover artwork for non-photo tracks & local audio
  return (
    <div
      className={`relative overflow-hidden flex items-center justify-center select-none ${className}`}
      style={{
        background: `radial-gradient(circle at 25% 20%, ${accentColor}55 0%, #141419 60%, #09090d 100%)`,
      }}
      role="img"
      aria-label={alt}
    >
      <svg
        viewBox="0 0 200 200"
        className="absolute inset-0 h-full w-full opacity-75"
        aria-hidden="true"
      >
        {variant === 'waves' && (
          <>
            <path
              d="M-10 120 Q 45 75, 100 120 T 210 120"
              fill="none"
              stroke={accentColor}
              strokeWidth="2.5"
              strokeOpacity="0.8"
            />
            <path
              d="M-10 142 Q 45 97, 100 142 T 210 142"
              fill="none"
              stroke="#ffffff"
              strokeWidth="1.5"
              strokeOpacity="0.28"
            />
            <circle
              cx="100"
              cy="76"
              r="28"
              fill="none"
              stroke="#ffffff"
              strokeOpacity="0.16"
              strokeWidth="1.5"
            />
          </>
        )}
        {variant === 'eclipse' && (
          <>
            <circle cx="100" cy="100" r="56" fill="#050507" />
            <circle
              cx="100"
              cy="100"
              r="58"
              fill="none"
              stroke={accentColor}
              strokeWidth="3"
              strokeOpacity="0.85"
            />
            <circle
              cx="100"
              cy="100"
              r="76"
              fill="none"
              stroke="#ffffff"
              strokeWidth="1"
              strokeOpacity="0.14"
              strokeDasharray="6 6"
            />
          </>
        )}
        {variant === 'prism' && (
          <>
            <polygon
              points="100,28 166,154 34,154"
              fill="none"
              stroke={accentColor}
              strokeWidth="2.5"
              strokeOpacity="0.85"
            />
            <polygon
              points="100,56 144,142 56,142"
              fill="none"
              stroke="#ffffff"
              strokeWidth="1.5"
              strokeOpacity="0.25"
            />
          </>
        )}
        {variant === 'dunes' && (
          <>
            <path
              d="M0 145 Q 60 90 125 135 T 200 120 L 200 200 L 0 200 Z"
              fill={accentColor}
              fillOpacity="0.24"
            />
            <path
              d="M0 165 Q 75 115 150 155 T 200 148 L 200 200 L 0 200 Z"
              fill="#000000"
              fillOpacity="0.45"
            />
          </>
        )}
        {variant === 'neon' && (
          <>
            <rect
              x="34"
              y="34"
              width="132"
              height="132"
              rx="22"
              fill="none"
              stroke={accentColor}
              strokeWidth="2.5"
              strokeOpacity="0.75"
            />
            <line
              x1="34"
              y1="100"
              x2="166"
              y2="100"
              stroke="#ffffff"
              strokeOpacity="0.18"
              strokeWidth="1.5"
            />
          </>
        )}
        {variant === 'arch' && (
          <>
            <path
              d="M52 170 V92 A48 48 0 0 1 148 92 V170"
              fill="none"
              stroke={accentColor}
              strokeWidth="2.5"
              strokeOpacity="0.75"
            />
            <path
              d="M70 170 V98 A30 30 0 0 1 130 98 V170"
              fill="none"
              stroke="#ffffff"
              strokeWidth="1.5"
              strokeOpacity="0.25"
            />
          </>
        )}
        {(!variant ||
          variant === 'oud' ||
          variant === 'vinyl') && (
          <>
            <circle
              cx="100"
              cy="100"
              r="60"
              fill="none"
              stroke="#ffffff"
              strokeOpacity="0.18"
              strokeWidth="1.5"
            />
            <circle
              cx="100"
              cy="100"
              r="34"
              fill="none"
              stroke={accentColor}
              strokeOpacity="0.8"
              strokeWidth="2.5"
            />
          </>
        )}
      </svg>

      {isPlaying ? (
        <div className="relative z-10 flex items-end gap-1 h-5" aria-hidden="true">
          <span className="w-1 bg-white rounded-full animate-[bounce_0.8s_ease-in-out_infinite] h-3" />
          <span className="w-1 bg-[#ff0033] rounded-full animate-[bounce_0.6s_ease-in-out_infinite_0.15s] h-5" />
          <span className="w-1 bg-white rounded-full animate-[bounce_0.9s_ease-in-out_infinite_0.3s] h-2.5" />
        </div>
      ) : (
        <Music2 className="relative z-10 h-6 w-6 text-white/65" strokeWidth={1.6} />
      )}
    </div>
  );
};
