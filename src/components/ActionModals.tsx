import React, { useState } from 'react';
import {
  ArrowDownToLine,
  Check,
  Heart,
  ListEnd,
  ListMusic,
  ListPlus,
  Play,
  Plus,
  Radio,
  Share2,
  Shuffle,
  Trash2,
  Tv2,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { Playlist, Track } from '../types/music';
import { formatDuration } from '../utils/formatTime';
import { CoverArt } from './CoverArt';
import { TrackRow } from './TrackRow';

interface TrackActionSheetProps {
  track: Track | null;
  isLiked: boolean;
  isDownloaded?: boolean;
  onClose: () => void;
  onPlayNext: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  onStartRadio: (track: Track) => void;
  onToggleLike: (trackId: string) => void;
  onToggleDownload?: (track: Track) => void;
  onOpenPlaylistPicker: (track: Track) => void;
  onShare: (track: Track) => void;
  onInspectChannel: (track: Track) => void;
}

export const TrackActionSheet: React.FC<TrackActionSheetProps> = ({
  track,
  isLiked,
  isDownloaded = false,
  onClose,
  onPlayNext,
  onAddToQueue,
  onStartRadio,
  onToggleLike,
  onToggleDownload,
  onOpenPlaylistPicker,
  onShare,
  onInspectChannel,
}) => {
  const { t } = useI18n();

  if (!track) return null;

  const actions = [
    {
      icon: ListMusic,
      label: t.playNext,
      onClick: () => {
        onPlayNext(track);
        onClose();
      },
    },
    {
      icon: ListEnd,
      label: t.addToQueue,
      onClick: () => {
        onAddToQueue(track);
        onClose();
      },
    },
    {
      icon: ListPlus,
      label: t.addToPlaylist,
      onClick: () => {
        onClose();
        onOpenPlaylistPicker(track);
      },
    },
    ...(onToggleDownload
      ? [
          {
            icon: isDownloaded ? Check : ArrowDownToLine,
            label: isDownloaded ? t.downloadedTrack : t.downloadTrack,
            active: isDownloaded,
            onClick: () => {
              onToggleDownload(track);
              onClose();
            },
          },
        ]
      : []),
    {
      icon: Radio,
      label: t.startRadio,
      onClick: () => {
        onStartRadio(track);
        onClose();
      },
    },
    ...(track.isLocal
      ? []
      : [
          {
            icon: Tv2,
            label: t.inspectChannel,
            onClick: () => {
              onClose();
              onInspectChannel(track);
            },
          },
        ]),
    {
      icon: Heart,
      label: isLiked ? t.removeFromLiked : t.addToLiked,
      active: isLiked,
      onClick: () => {
        onToggleLike(track.id);
        onClose();
      },
    },
    {
      icon: Share2,
      label: t.shareTrack,
      onClick: () => {
        onShare(track);
        onClose();
      },
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-[#121216] border border-white/10 pb-6 pt-3 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-zinc-700 sm:hidden" />

        <div className="flex items-center gap-3 px-5 pb-4 border-b border-white/[0.08]">
          <CoverArt
            src={track.coverImage}
            variant={track.coverVariant}
            accentColor={track.accentColor}
            alt={track.title}
            className="h-12 w-12 rounded-lg shrink-0"
          />
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-base font-bold text-white">
              {track.title}
            </h3>
            <p className="truncate text-xs text-zinc-400">
              {track.artist} · {formatDuration(track.duration)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-2 px-2">
          {actions.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                onClick={item.onClick}
                className="w-full min-h-[48px] flex items-center gap-3.5 rounded-xl px-3.5 text-sm font-medium text-zinc-100 hover:bg-white/[0.07] transition-colors"
              >
                <Icon
                  className={`h-5 w-5 shrink-0 ${
                    item.active ? 'text-[#ff0033] fill-[#ff0033]' : 'text-zinc-400'
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface PlaylistPickerModalProps {
  track: Track | null;
  playlists: Playlist[];
  onClose: () => void;
  onAddToPlaylist: (playlistId: string, trackId: string) => void;
  onCreatePlaylist: (title: string, initialTrackId?: string) => void;
}

export const PlaylistPickerModal: React.FC<PlaylistPickerModalProps> = ({
  track,
  playlists,
  onClose,
  onAddToPlaylist,
  onCreatePlaylist,
}) => {
  const [newTitle, setNewTitle] = useState('');
  const { t } = useI18n();

  if (!track) return null;

  const userPlaylists = playlists.filter((p) => !p.isSystem);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed) return;
    onCreatePlaylist(trimmed, track.id);
    setNewTitle('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-[#121216] border border-white/10 p-5 pb-7 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-zinc-700 sm:hidden" />
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-base font-bold text-white">{t.saveInPlaylist}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleCreate} className="mt-3 flex gap-2">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder={t.newPlaylistShort}
            className="min-h-[44px] flex-1 rounded-xl bg-white/[0.06] border border-white/10 px-3.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/30"
          />
          <button
            type="submit"
            className="min-h-[44px] px-4 rounded-xl bg-white text-zinc-950 text-sm font-semibold hover:bg-zinc-200 transition-colors flex items-center gap-1.5 shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>{t.create}</span>
          </button>
        </form>

        <div className="mt-4 max-h-60 overflow-y-auto space-y-1 no-scrollbar">
          {userPlaylists.length === 0 ? (
            <p className="py-6 text-center text-xs text-zinc-400">
              {t.noPlaylistsYet}
            </p>
          ) : (
            userPlaylists.map((pl) => {
              const hasTrack = pl.trackIds.includes(track.id);
              return (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => {
                    onAddToPlaylist(pl.id, track.id);
                    onClose();
                  }}
                  className="w-full min-h-[52px] flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-start hover:bg-white/[0.07] transition-colors"
                >
                  <div>
                    <div className="text-sm font-medium text-white">
                      {pl.title}
                    </div>
                    <div className="text-xs text-zinc-400 tabular-nums">
                      {t.tracksCount(pl.trackIds.length)}
                    </div>
                  </div>
                  <span className="text-xs font-medium text-zinc-300">
                    {hasTrack ? t.alreadyAdded : t.add}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

interface PlaylistDetailModalProps {
  playlist: Playlist | null;
  allTracks: Track[];
  activeTrackId: string | null;
  isPlaying: boolean;
  likedTrackIds: Set<string>;
  downloadedTrackIds?: Set<string>;
  onClose: () => void;
  onPlayList: (tracks: Track[], shuffle?: boolean) => void;
  onPlayTrack: (track: Track) => void;
  onToggleLike: (trackId: string) => void;
  onOpenTrackMenu: (track: Track) => void;
  onDeletePlaylist: (playlistId: string) => void;
  onInspectArtist?: (track: Track) => void;
}

export const PlaylistDetailModal: React.FC<PlaylistDetailModalProps> = ({
  playlist,
  allTracks,
  activeTrackId,
  isPlaying,
  likedTrackIds,
  downloadedTrackIds,
  onClose,
  onPlayList,
  onPlayTrack,
  onToggleLike,
  onOpenTrackMenu,
  onDeletePlaylist,
  onInspectArtist,
}) => {
  const { t } = useI18n();

  if (!playlist) return null;

  const tracks = playlist.trackIds
    .map((id) => allTracks.find((tItem) => tItem.id === id))
    .filter((tItem): tItem is Track => Boolean(tItem));

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#101014] border border-white/10 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="p-5 sm:p-6 border-b border-white/10"
          style={{
            background: `linear-gradient(180deg, ${playlist.accentColor}30 0%, rgba(16,16,20,0) 100%)`,
          }}
        >
          <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-zinc-700 sm:hidden" />
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <CoverArt
                src={playlist.coverImage || tracks[0]?.coverImage}
                variant={playlist.coverVariant || tracks[0]?.coverVariant || 'waves'}
                accentColor={playlist.accentColor}
                alt={playlist.title}
                className="h-20 w-20 sm:h-24 sm:w-24 rounded-xl shrink-0 shadow-lg"
              />
              <div className="min-w-0">
                <h3 className="text-xl font-bold text-white truncate">
                  {playlist.title}
                </h3>
                <p className="mt-1 text-xs sm:text-sm text-zinc-300 line-clamp-2">
                  {playlist.description}
                </p>
                <p className="mt-1.5 text-xs text-zinc-400 tabular-nums">
                  {t.tracksCount(tracks.length)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.closePlaylist}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-zinc-300 hover:bg-white/10 shrink-0"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-5 flex items-center gap-3">
            <button
              type="button"
              disabled={tracks.length === 0}
              onClick={() => onPlayList(tracks, false)}
              className="min-h-[44px] flex-1 sm:flex-none px-6 rounded-xl bg-white text-zinc-950 text-sm font-bold flex items-center justify-center gap-2 hover:bg-zinc-200 disabled:opacity-40 transition-colors"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>{t.playAll}</span>
            </button>

            <button
              type="button"
              disabled={tracks.length === 0}
              onClick={() => onPlayList(tracks, true)}
              className="min-h-[44px] px-4 rounded-xl bg-white/10 text-white text-sm font-medium flex items-center justify-center gap-2 hover:bg-white/15 disabled:opacity-40 transition-colors"
            >
              <Shuffle className="h-4 w-4" />
              <span>{t.playShuffle}</span>
            </button>

            {!playlist.isSystem && (
              <button
                type="button"
                onClick={() => {
                  onDeletePlaylist(playlist.id);
                  onClose();
                }}
                aria-label={t.deletePlaylist}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/[0.06] text-zinc-300 hover:text-red-400 hover:bg-red-500/15 transition-colors"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-1 no-scrollbar">
          {tracks.length === 0 ? (
            <p className="py-12 text-center text-sm text-zinc-400">
              {t.emptyPlaylistHint}
            </p>
          ) : (
            tracks.map((tr, idx) => (
              <TrackRow
                key={tr.id}
                track={tr}
                index={idx}
                isActive={tr.id === activeTrackId}
                isPlaying={isPlaying}
                isLiked={likedTrackIds.has(tr.id)}
                isDownloaded={downloadedTrackIds ? downloadedTrackIds.has(tr.id) : false}
                onPlay={onPlayTrack}
                onToggleLike={onToggleLike}
                onOpenMenu={onOpenTrackMenu}
                onInspectArtist={onInspectArtist}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
};
