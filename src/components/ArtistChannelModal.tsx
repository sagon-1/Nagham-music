import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Disc3,
  Loader2,
  Play,
  Search,
  Shuffle,
  Tv2,
  Users,
  Video,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { Track } from '../types/music';
import { TrackRow } from './TrackRow';

export interface ArtistChannelProfile {
  channelId: string;
  title: string;
  handle?: string;
  description: string;
  avatarUrl?: string;
  bannerUrl?: string;
  subscriberCountText?: string;
  videoCountText?: string;
  isVerified: boolean;
  youtubeUrl: string;
}

export interface ArtistChannelInspection {
  channel: ArtistChannelProfile;
  tracks: Track[];
  officialMusicTracks: Track[];
}

interface ArtistChannelModalProps {
  isOpen: boolean;
  isLoading: boolean;
  error: string | null;
  data: ArtistChannelInspection | null;
  activeTrackId: string | null;
  isPlaying: boolean;
  likedTrackIds: Set<string>;
  downloadedTrackIds?: Set<string>;
  onClose: () => void;
  onPlayTrack: (track: Track, list: Track[]) => void;
  onToggleLike: (trackId: string) => void;
  onOpenMenu: (track: Track) => void;
  onSearchMore: (artistName: string) => void;
}

export const ArtistChannelModal: React.FC<ArtistChannelModalProps> = ({
  isOpen,
  isLoading,
  error,
  data,
  activeTrackId,
  isPlaying,
  likedTrackIds,
  downloadedTrackIds,
  onClose,
  onPlayTrack,
  onToggleLike,
  onOpenMenu,
  onSearchMore,
}) => {
  const { t } = useI18n();
  const [channelTab, setChannelTab] = useState<'videos' | 'music'>('videos');
  const [showFullBio, setShowFullBio] = useState(false);

  useEffect(() => {
    if (data) {
      setShowFullBio(false);
      if (data.tracks.length === 0 && data.officialMusicTracks.length > 0) {
        setChannelTab('music');
      } else {
        setChannelTab('videos');
      }
    }
  }, [data]);

  if (!isOpen) return null;

  const channel = data?.channel;
  const displayedTracks =
    channelTab === 'music' && data?.officialMusicTracks.length
      ? data.officialMusicTracks
      : data?.tracks || [];

  const handlePlayAll = (doShuffle = false) => {
    if (displayedTracks.length === 0) return;
    const ordered = doShuffle
      ? [...displayedTracks].sort(() => Math.random() - 0.5)
      : displayedTracks;
    onPlayTrack(ordered[0], ordered);
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/85 backdrop-blur-md sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#0e0e14] border border-white/10 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={channel?.title || t.inspectChannel}
      >
        {/* Top Banner + Close Button */}
        <div className="relative shrink-0">
          {channel?.bannerUrl ? (
            <div className="h-28 sm:h-36 w-full overflow-hidden bg-zinc-900">
              <img
                src={channel.bannerUrl}
                alt={channel.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover opacity-80"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0e0e14] via-[#0e0e14]/40 to-black/40" />
            </div>
          ) : (
            <div className="h-20 sm:h-24 w-full bg-gradient-to-br from-[#ff0033]/25 via-[#181822] to-[#0e0e14]" />
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="absolute top-3 right-3 min-h-[42px] min-w-[42px] flex items-center justify-center rounded-full bg-black/60 backdrop-blur-md text-white hover:bg-black/80 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto no-scrollbar px-5 pb-6 space-y-5">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3 text-zinc-300">
              <Loader2 className="h-8 w-8 animate-spin text-[#ff0033]" />
              <p className="text-sm font-medium">{t.loadingChannel}</p>
            </div>
          ) : error ? (
            <div className="py-16 text-center space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-500/15 text-red-400">
                <Tv2 className="h-6 w-6" />
              </div>
              <p className="text-sm text-zinc-200">{error}</p>
            </div>
          ) : channel ? (
            <>
              {/* Artist Identity Header */}
              <div className="-mt-10 sm:-mt-12 relative flex flex-col sm:flex-row sm:items-end gap-4">
                {channel.avatarUrl ? (
                  <img
                    src={channel.avatarUrl}
                    alt={channel.title}
                    referrerPolicy="no-referrer"
                    className="h-20 w-20 sm:h-24 sm:w-24 rounded-full object-cover border-4 border-[#0e0e14] shadow-xl bg-zinc-900 shrink-0"
                  />
                ) : (
                  <div className="h-20 w-20 sm:h-24 sm:w-24 rounded-full border-4 border-[#0e0e14] bg-[#ff0033]/20 text-[#ff0033] flex items-center justify-center shrink-0">
                    <Tv2 className="h-9 w-9" />
                  </div>
                )}

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-xl sm:text-2xl font-bold text-white truncate">
                      {channel.title}
                    </h2>
                    {channel.isVerified && (
                      <span
                        title={t.verifiedArtist}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#ff0033]/15 border border-[#ff0033]/30 px-2 py-0.5 text-[11px] font-semibold text-[#ff4d6d]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{t.verifiedArtist}</span>
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400">
                    {channel.handle && (
                      <span dir="ltr" className="font-medium text-zinc-300">
                        {channel.handle}
                      </span>
                    )}
                    {channel.subscriberCountText && (
                      <span className="inline-flex items-center gap-1 text-zinc-300">
                        <Users className="h-3.5 w-3.5 text-[#ff0033]" />
                        <span>{channel.subscriberCountText}</span>
                      </span>
                    )}
                    {channel.videoCountText && (
                      <span className="inline-flex items-center gap-1 text-zinc-300">
                        <Video className="h-3.5 w-3.5 text-zinc-400" />
                        <span>{channel.videoCountText}</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Channel Bio */}
              {channel.description && (
                <div className="rounded-2xl bg-white/[0.04] border border-white/[0.07] p-3.5 text-xs text-zinc-300 leading-relaxed">
                  <div className="font-semibold text-zinc-400 mb-1">
                    {t.channelBioTitle}
                  </div>
                  <p className={showFullBio ? '' : 'line-clamp-2'}>
                    {channel.description}
                  </p>
                  {channel.description.length > 110 && (
                    <button
                      type="button"
                      onClick={() => setShowFullBio((v) => !v)}
                      className="mt-1 text-[11px] font-semibold text-[#ff0033] hover:underline"
                    >
                      {showFullBio ? t.close : '...'}
                    </button>
                  )}
                </div>
              )}

              {/* Actions Bar */}
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={displayedTracks.length === 0}
                  onClick={() => handlePlayAll(false)}
                  className="min-h-[42px] px-5 rounded-xl bg-white text-zinc-950 hover:bg-zinc-200 disabled:opacity-40 text-xs sm:text-sm font-bold flex items-center gap-2 transition-colors"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>{t.playAll}</span>
                </button>

                <button
                  type="button"
                  disabled={displayedTracks.length === 0}
                  onClick={() => handlePlayAll(true)}
                  className="min-h-[42px] px-4 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] disabled:opacity-40 text-xs sm:text-sm font-semibold text-white flex items-center gap-2 transition-colors"
                >
                  <Shuffle className="h-4 w-4" />
                  <span>{t.playShuffle}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onSearchMore(channel.title);
                    onClose();
                  }}
                  className="min-h-[42px] px-4 rounded-xl bg-[#ff0033]/15 hover:bg-[#ff0033]/25 border border-[#ff0033]/30 text-xs font-semibold text-white flex items-center gap-2 transition-colors"
                >
                  <Search className="h-3.5 w-3.5 text-[#ff0033]" />
                  <span>{t.searchButton}</span>
                </button>
              </div>

              {/* Channel Videos vs Official YouTube Music Releases Tabs */}
              <div className="flex items-center gap-2 border-b border-white/[0.08] pb-3">
                <button
                  type="button"
                  onClick={() => setChannelTab('videos')}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                    channelTab === 'videos'
                      ? 'bg-[#ff0033] text-white'
                      : 'bg-white/[0.06] text-zinc-300 hover:bg-white/[0.12]'
                  }`}
                >
                  <Video className="h-3.5 w-3.5" />
                  <span>
                    {t.channelTopSongs} ({data?.tracks.length || 0})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setChannelTab('music')}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                    channelTab === 'music'
                      ? 'bg-[#ff0033] text-white'
                      : 'bg-white/[0.06] text-zinc-300 hover:bg-white/[0.12]'
                  }`}
                >
                  <Disc3 className="h-3.5 w-3.5" />
                  <span>
                    {t.officialMusicReleases} ({data?.officialMusicTracks.length || 0})
                  </span>
                </button>
              </div>

              {/* Tracks List */}
              {displayedTracks.length === 0 ? (
                <p className="py-10 text-center text-xs text-zinc-400">
                  {t.noSearchMatch}
                </p>
              ) : (
                <div className="space-y-1">
                  {displayedTracks.map((tr, idx) => (
                    <TrackRow
                      key={`${channelTab}-${tr.id}`}
                      track={tr}
                      index={idx}
                      isActive={activeTrackId === tr.id}
                      isPlaying={isPlaying}
                      isLiked={likedTrackIds.has(tr.id)}
                      isDownloaded={downloadedTrackIds ? downloadedTrackIds.has(tr.id) : false}
                      onPlay={(item) => onPlayTrack(item, displayedTracks)}
                      onToggleLike={onToggleLike}
                      onOpenMenu={onOpenMenu}
                    />
                  ))}
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
};
