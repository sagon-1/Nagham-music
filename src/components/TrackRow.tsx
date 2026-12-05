import React from 'react';
import { ArrowDownToLine, Heart, MoreVertical } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { Track } from '../types/music';
import { formatDuration } from '../utils/formatTime';
import { CoverArt } from './CoverArt';

interface TrackRowProps {
  track: Track;
  index?: number;
  isActive: boolean;
  isPlaying: boolean;
  isLiked: boolean;
  isDownloaded?: boolean;
  onPlay: (track: Track) => void;
  onToggleLike: (trackId: string) => void;
  onOpenMenu: (track: Track) => void;
  onInspectArtist?: (track: Track) => void;
}

export const TrackRow: React.FC<TrackRowProps> = ({
  track,
  index,
  isActive,
  isPlaying,
  isLiked,
  isDownloaded = false,
  onPlay,
  onToggleLike,
  onOpenMenu,
  onInspectArtist,
}) => {
  const { t } = useI18n();

  return (
    <div
      className={`group flex items-center gap-3 rounded-xl px-2 py-1.5 min-h-[62px] transition-colors ${
        isActive ? 'bg-white/[0.08]' : 'hover:bg-white/[0.05]'
      }`}
    >
      {typeof index === 'number' && (
        <span
          className={`w-6 text-center text-xs font-mono-tabular shrink-0 ${
            isActive ? 'text-[#ff0033] font-bold' : 'text-zinc-500'
          }`}
        >
          {(index + 1).toString().padStart(2, '0')}
        </span>
      )}

      <div className="flex min-w-0 flex-1 items-center gap-3">
        <button
          type="button"
          onClick={() => onPlay(track)}
          aria-label={`${t.play}: ${track.title}`}
          className="shrink-0 rounded-lg focus:outline-none"
        >
          <CoverArt
            src={track.coverImage}
            variant={track.coverVariant}
            accentColor={track.accentColor}
            alt={track.title}
            isPlaying={isActive && isPlaying}
            className="h-12 w-12 rounded-lg"
          />
        </button>
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => onPlay(track)}
            className="block w-full text-start"
          >
            <div
              className={`flex items-center gap-1.5 truncate text-sm font-semibold ${
                isActive ? 'text-[#ff0033]' : 'text-white'
              }`}
            >
              <span className="truncate">{track.title}</span>
              {isDownloaded && (
                <span
                  title={t.downloadedTrack}
                  className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400"
                >
                  <ArrowDownToLine className="h-2.5 w-2.5" />
                </span>
              )}
            </div>
          </button>
          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-400 truncate">
            {onInspectArtist && !track.isLocal ? (
              <button
                type="button"
                onClick={() => onInspectArtist(track)}
                title={t.inspectChannel}
                className="truncate hover:text-white hover:underline transition-colors text-start"
              >
                {track.artist}
              </button>
            ) : (
              <span className="truncate">{track.artist}</span>
            )}
            <span aria-hidden="true">·</span>
            <span className="shrink-0">{track.plays}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular shrink-0">
              {formatDuration(track.duration)}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={() => onToggleLike(track.id)}
          aria-label={isLiked ? t.removeFromLiked : t.addToLiked}
          className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full transition-colors ${
            isLiked
              ? 'text-[#ff0033]'
              : 'text-zinc-400 hover:text-white hover:bg-white/10'
          }`}
        >
          <Heart className="h-4 w-4" fill={isLiked ? 'currentColor' : 'none'} />
        </button>

        <button
          type="button"
          onClick={() => onOpenMenu(track)}
          aria-label={t.trackOptionsAria(track.title)}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
        >
          <MoreVertical className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
