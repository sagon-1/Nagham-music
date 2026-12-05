import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  Check,
  ChevronDown,
  Clock,
  Heart,
  ListMusic,
  ListPlus,
  Minus,
  Pause,
  Play,
  Plus,
  Repeat,
  Repeat1,
  Share2,
  Shuffle,
  SkipBack,
  SkipForward,
  Tv2,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { RepeatMode, Track } from '../types/music';
import { formatDuration } from '../utils/formatTime';
import { CoverArt } from './CoverArt';
import { VisualizerCanvas } from './VisualizerCanvas';

export type StageMode = 'art' | 'video' | 'visualizer';
type DrawerTab = 'upnext' | 'lyrics' | 'related';

interface NowPlayingSheetProps {
  track: Track;
  isOpen: boolean;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  isLiked: boolean;
  isDownloaded?: boolean;
  shuffle: boolean;
  repeatMode: RepeatMode;
  queue: Track[];
  relatedTracks: Track[];
  sleepMinutesLeft: number | null;
  stageMode: StageMode;
  onStageModeChange: (mode: StageMode) => void;
  onVideoSlotRect: (rect: DOMRect | null) => void;
  onClose: () => void;
  onTogglePlay: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeek: (time: number) => void;
  onVolumeChange: (val: number) => void;
  onToggleMute: () => void;
  onToggleLike: (trackId: string) => void;
  onToggleDownload?: (track: Track) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onSelectTrack: (track: Track) => void;
  onOpenPlaylistPicker: (track: Track) => void;
  onSetSleepTimer: (minutes: number | null) => void;
  onShareTrack: (track: Track) => void;
  onInspectChannel: (track: Track) => void;
}

export const NowPlayingSheet: React.FC<NowPlayingSheetProps> = ({
  track,
  isOpen,
  isPlaying,
  currentTime,
  duration,
  volume,
  isMuted,
  isLiked,
  isDownloaded = false,
  shuffle,
  repeatMode,
  queue,
  relatedTracks,
  sleepMinutesLeft,
  stageMode,
  onStageModeChange,
  onVideoSlotRect,
  onClose,
  onTogglePlay,
  onNext,
  onPrev,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleLike,
  onToggleDownload,
  onToggleShuffle,
  onCycleRepeat,
  onSelectTrack,
  onOpenPlaylistPicker,
  onSetSleepTimer,
  onShareTrack,
  onInspectChannel,
}) => {
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('upnext');
  const [showSleepMenu, setShowSleepMenu] = useState(false);
  const [showVolumePopover, setShowVolumePopover] = useState(false);
  const videoSlotRef = useRef<HTMLDivElement | null>(null);
  const sheetScrollRef = useRef<HTMLDivElement | null>(null);
  const { dir, t } = useI18n();

  const isYouTube = track.source === 'youtube' && Boolean(track.youtubeId);
  const effectiveVolume = isMuted ? 0 : volume;
  const volumePercent = Math.round(effectiveVolume * 100);

  useEffect(() => {
    if (!isYouTube && stageMode === 'video') {
      onStageModeChange('art');
    }
  }, [isYouTube, stageMode, onStageModeChange]);

  useEffect(() => {
    if (!isOpen || stageMode !== 'video' || !isYouTube) {
      onVideoSlotRect(null);
      return;
    }

    const updateRect = () => {
      if (videoSlotRef.current) {
        onVideoSlotRect(videoSlotRef.current.getBoundingClientRect());
      }
    };

    updateRect();
    const ro = new ResizeObserver(updateRect);
    if (videoSlotRef.current) ro.observe(videoSlotRef.current);

    const scrollEl = sheetScrollRef.current;
    scrollEl?.addEventListener('scroll', updateRect, { passive: true });
    window.addEventListener('resize', updateRect);

    return () => {
      ro.disconnect();
      scrollEl?.removeEventListener('scroll', updateRect);
      window.removeEventListener('resize', updateRect);
      onVideoSlotRect(null);
    };
  }, [isOpen, stageMode, isYouTube, onVideoSlotRect]);

  const progressPct =
    duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const activeLyricIndex = useMemo(() => {
    if (!track.lyrics || track.lyrics.length === 0) return -1;
    let idx = 0;
    for (let i = 0; i < track.lyrics.length; i++) {
      if (currentTime >= track.lyrics[i].time) {
        idx = i;
      }
    }
    return idx;
  }, [track.lyrics, currentTime]);

  if (!isOpen) return null;

  return (
    <div
      ref={sheetScrollRef}
      className="fixed inset-0 z-50 flex flex-col bg-[#060609] text-white overflow-y-auto no-scrollbar pt-safe pb-safe transition-transform duration-200"
      style={{
        backgroundImage: `radial-gradient(circle at 50% 18%, ${track.accentColor}38 0%, #09090d 55%, #030305 100%)`,
      }}
      role="dialog"
      aria-modal="true"
      aria-label={t.playerTitleAria(track.title)}
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between px-4 py-3 shrink-0">
        <button
          type="button"
          onClick={onClose}
          aria-label={t.minimizePlayer}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full hover:bg-white/10 transition-colors"
        >
          <ChevronDown className="h-6 w-6" />
        </button>

        {/* Song / Video / Visualizer Mode Switcher */}
        <div className="flex items-center rounded-xl bg-white/[0.08] p-1">
          <button
            type="button"
            onClick={() => onStageModeChange('art')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              stageMode === 'art'
                ? 'bg-white text-zinc-950'
                : 'text-zinc-300 hover:text-white'
            }`}
          >
            {t.stageSong}
          </button>
          {isYouTube && (
            <button
              type="button"
              onClick={() => onStageModeChange('video')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                stageMode === 'video'
                  ? 'bg-white text-zinc-950'
                  : 'text-zinc-300 hover:text-white'
              }`}
            >
              {t.stageVideo}
            </button>
          )}
          <button
            type="button"
            onClick={() => onStageModeChange('visualizer')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              stageMode === 'visualizer'
                ? 'bg-white text-zinc-950'
                : 'text-zinc-300 hover:text-white'
            }`}
          >
            {t.stageVisualizer}
          </button>
        </div>

        <div className="relative flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowSleepMenu((v) => !v)}
            aria-label={t.sleepTimer}
            className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full transition-colors ${
              sleepMinutesLeft !== null
                ? 'text-[#ff0033] bg-[#ff0033]/15'
                : 'text-zinc-300 hover:bg-white/10'
            }`}
          >
            <Clock className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => onShareTrack(track)}
            aria-label={t.shareTrack}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-zinc-300 hover:bg-white/10 transition-colors"
          >
            <Share2 className="h-5 w-5" />
          </button>

          {showSleepMenu && (
            <div
              className={`absolute ${
                dir === 'rtl' ? 'left-0' : 'right-0'
              } top-12 z-20 w-44 rounded-2xl bg-[#18181f] border border-white/10 p-1.5 shadow-2xl`}
            >
              <div className="px-3 py-1.5 text-xs font-semibold text-zinc-400">
                {t.sleepTimerTitle}
              </div>
              {[
                { label: t.sleepOff, val: null },
                { label: t.sleepMinutes(15), val: 15 },
                { label: t.sleepMinutes(30), val: 30 },
                { label: t.sleepMinutes(45), val: 45 },
              ].map((opt) => (
                <button
                  key={String(opt.val)}
                  type="button"
                  onClick={() => {
                    onSetSleepTimer(opt.val);
                    setShowSleepMenu(false);
                  }}
                  className={`w-full text-start px-3 py-2 text-xs rounded-xl transition-colors ${
                    sleepMinutesLeft === opt.val
                      ? 'bg-[#ff0033]/20 text-white font-semibold'
                      : 'text-zinc-300 hover:bg-white/10'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Main Content Responsive Split */}
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col lg:grid lg:grid-cols-12 lg:gap-10 px-6 py-2">
        <div className="flex flex-col items-center justify-center lg:col-span-7">
          {stageMode === 'video' && isYouTube ? (
            <div
              ref={videoSlotRef}
              className="w-full max-w-[440px] aspect-video rounded-2xl overflow-hidden shadow-2xl border border-white/10 bg-black"
            />
          ) : (
            <div className="w-full max-w-[340px] sm:max-w-[380px] aspect-square rounded-2xl overflow-hidden shadow-2xl border border-white/10 bg-black/40 flex items-center justify-center">
              {stageMode === 'art' ? (
                <CoverArt
                  src={track.coverImage}
                  variant={track.coverVariant}
                  accentColor={track.accentColor}
                  alt={track.title}
                  className="h-full w-full"
                />
              ) : (
                <div className="h-full w-full p-6 flex flex-col items-center justify-center gap-4">
                  <div className="h-44 w-full">
                    <VisualizerCanvas
                      isPlaying={isPlaying}
                      accentColor={track.accentColor}
                    />
                  </div>
                  <p className="text-xs text-zinc-400">
                    {track.genre} · {track.album}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Track Meta & Quick Actions */}
          <div className="mt-6 flex w-full max-w-[380px] items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-xl sm:text-2xl font-bold text-white">
                {track.title}
              </h2>
              <div className="mt-0.5 flex items-center gap-1.5 text-sm text-zinc-300 truncate">
                {!track.isLocal ? (
                  <button
                    type="button"
                    onClick={() => onInspectChannel(track)}
                    title={t.inspectChannel}
                    className="inline-flex items-center gap-1 truncate hover:text-white hover:underline transition-colors text-start"
                  >
                    <span className="truncate">{track.artist}</span>
                    <Tv2 className="h-3.5 w-3.5 text-[#ff0033] shrink-0" />
                  </button>
                ) : (
                  <span className="truncate">{track.artist}</span>
                )}
                <span aria-hidden="true">·</span>
                <span className="shrink-0">{track.plays}</span>
              </div>
            </div>

            <div className="relative flex items-center gap-1 shrink-0">
              {!track.isLocal && (
                <button
                  type="button"
                  onClick={() => onInspectChannel(track)}
                  aria-label={t.inspectChannel}
                  title={t.inspectChannel}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-zinc-300 hover:bg-white/10 hover:text-white transition-colors"
                >
                  <Tv2 className="h-4 w-4 text-[#ff0033]" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowVolumePopover((v) => !v)}
                aria-label={t.songVolumeAria}
                className={`min-h-[44px] px-2.5 flex items-center justify-center gap-1 rounded-full transition-colors ${
                  showVolumePopover
                    ? 'bg-white text-zinc-950'
                    : isMuted || effectiveVolume === 0
                    ? 'text-[#ff0033] bg-[#ff0033]/10'
                    : 'text-zinc-200 bg-white/[0.08] hover:bg-white/15'
                }`}
              >
                {isMuted || effectiveVolume === 0 ? (
                  <VolumeX className="h-4 w-4" />
                ) : effectiveVolume < 0.5 ? (
                  <Volume1 className="h-4 w-4" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
                <span className="text-[11px] font-mono-tabular font-semibold">
                  {volumePercent}%
                </span>
              </button>

              <button
                type="button"
                onClick={() => onOpenPlaylistPicker(track)}
                aria-label={t.addToPlaylist}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-zinc-300 hover:bg-white/10 hover:text-white transition-colors"
              >
                <ListPlus className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => onToggleLike(track.id)}
                aria-label={isLiked ? t.unlike : t.like}
                className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full transition-colors ${
                  isLiked
                    ? 'text-[#ff0033] bg-[#ff0033]/10'
                    : 'text-zinc-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Heart
                  className="h-5 w-5"
                  fill={isLiked ? 'currentColor' : 'none'}
                />
              </button>

              {onToggleDownload && (
                <button
                  type="button"
                  onClick={() => onToggleDownload(track)}
                  aria-label={isDownloaded ? t.downloadedTrack : t.downloadTrack}
                  title={isDownloaded ? t.downloadedTrack : t.downloadTrack}
                  className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full transition-colors ${
                    isDownloaded
                      ? 'text-emerald-400 bg-emerald-500/15'
                      : 'text-zinc-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {isDownloaded ? (
                    <Check className="h-5 w-5" />
                  ) : (
                    <ArrowDownToLine className="h-5 w-5" />
                  )}
                </button>
              )}

              {showVolumePopover && (
                <div
                  className={`absolute ${
                    dir === 'rtl' ? 'left-0' : 'right-0'
                  } bottom-12 z-30 w-64 rounded-2xl bg-[#18181f] border border-white/15 p-3.5 shadow-2xl space-y-3`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-white">
                      {t.songVolume}
                    </span>
                    <span className="font-mono-tabular text-zinc-300">
                      {volumePercent}%
                    </span>
                  </div>
                  <div className="flex items-center gap-2" dir="ltr">
                    <button
                      type="button"
                      onClick={onToggleMute}
                      aria-label={isMuted ? t.unmute : t.mute}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-white/[0.07] text-zinc-200 hover:bg-white/15"
                    >
                      {isMuted || effectiveVolume === 0 ? (
                        <VolumeX className="h-4 w-4 text-[#ff0033]" />
                      ) : (
                        <Volume2 className="h-4 w-4" />
                      )}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={effectiveVolume}
                      onChange={(e) => onVolumeChange(Number(e.target.value))}
                      aria-label={t.songVolume}
                      className="nagham-range flex-1"
                      style={{
                        background: `linear-gradient(to right, #ff0033 ${volumePercent}%, rgba(255,255,255,0.2) ${volumePercent}%)`,
                        height: '4px',
                        borderRadius: '9999px',
                      }}
                    />
                  </div>
                  <div className="grid grid-cols-4 gap-1.5" dir="ltr">
                    {[0.25, 0.5, 0.75, 1].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => onVolumeChange(preset)}
                        className={`min-h-[34px] rounded-lg text-xs font-mono-tabular font-semibold transition-colors ${
                          Math.abs(effectiveVolume - preset) < 0.04
                            ? 'bg-[#ff0033] text-white'
                            : 'bg-white/[0.07] text-zinc-300 hover:bg-white/15'
                        }`}
                      >
                        {Math.round(preset * 100)}%
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Scrubber */}
          <div className="mt-5 w-full max-w-[380px]" dir="ltr">
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={0.5}
              value={currentTime}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label={t.play}
              className="nagham-range w-full"
              style={{
                background: `linear-gradient(to right, #ffffff ${progressPct}%, rgba(255,255,255,0.2) ${progressPct}%)`,
                height: '4px',
                borderRadius: '9999px',
              }}
            />
            <div className="mt-2 flex items-center justify-between text-xs text-zinc-400 font-mono-tabular">
              <span>{formatDuration(currentTime)}</span>
              <span>{formatDuration(duration)}</span>
            </div>
          </div>

          {/* Main Playback Controls */}
          <div
            className="mt-4 flex w-full max-w-[380px] items-center justify-between"
            dir="ltr"
          >
            <button
              type="button"
              onClick={onToggleShuffle}
              aria-label={t.shuffle}
              className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full transition-colors ${
                shuffle
                  ? 'text-[#ff0033]'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Shuffle className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={onPrev}
              aria-label={t.prev}
              className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-full text-white hover:bg-white/10 transition-colors"
            >
              <SkipBack className="h-7 w-7 fill-current" />
            </button>

            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? t.pause : t.play}
              className="h-16 w-16 flex items-center justify-center rounded-full bg-white text-zinc-950 shadow-xl hover:scale-105 active:scale-95 transition-transform"
            >
              {isPlaying ? (
                <Pause className="h-7 w-7 fill-current" />
              ) : (
                <Play className="h-7 w-7 fill-current translate-x-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={onNext}
              aria-label={t.next}
              className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-full text-white hover:bg-white/10 transition-colors"
            >
              <SkipForward className="h-7 w-7 fill-current" />
            </button>

            <button
              type="button"
              onClick={onCycleRepeat}
              aria-label={t.repeat}
              className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full transition-colors ${
                repeatMode !== 'off'
                  ? 'text-[#ff0033]'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {repeatMode === 'one' ? (
                <Repeat1 className="h-5 w-5" />
              ) : (
                <Repeat className="h-5 w-5" />
              )}
            </button>
          </div>

          {/* Mobile & Desktop In-App Song Volume Control */}
          <div className="mt-5 w-full max-w-[380px] rounded-2xl bg-white/[0.06] border border-white/[0.08] px-3.5 py-2.5 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <span>{t.songVolume}</span>
              <span className="font-mono-tabular text-zinc-200 font-semibold">
                {isMuted || effectiveVolume === 0
                  ? t.volumeMuted
                  : `${volumePercent}%`}
              </span>
            </div>
            <div className="flex items-center gap-2" dir="ltr">
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={isMuted ? t.unmute : t.mute}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full text-zinc-300 hover:bg-white/10 hover:text-white transition-colors"
              >
                {isMuted || effectiveVolume === 0 ? (
                  <VolumeX className="h-4 w-4 text-[#ff0033]" />
                ) : effectiveVolume < 0.5 ? (
                  <Volume1 className="h-4 w-4" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>

              <button
                type="button"
                onClick={() =>
                  onVolumeChange(
                    Math.max(0, Number((effectiveVolume - 0.1).toFixed(2)))
                  )
                }
                aria-label={t.volumeDecrease}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg bg-white/[0.06] text-zinc-200 hover:bg-white/15 active:scale-95 transition"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>

              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={effectiveVolume}
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                aria-label={t.songVolume}
                className="nagham-range flex-1"
                style={{
                  background: `linear-gradient(to right, #ffffff ${volumePercent}%, rgba(255,255,255,0.2) ${volumePercent}%)`,
                  height: '4px',
                  borderRadius: '9999px',
                }}
              />

              <button
                type="button"
                onClick={() =>
                  onVolumeChange(
                    Math.min(1, Number((effectiveVolume + 0.1).toFixed(2)))
                  )
                }
                aria-label={t.volumeIncrease}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg bg-white/[0.06] text-zinc-200 hover:bg-white/15 active:scale-95 transition"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {sleepMinutesLeft !== null && (
            <p className="mt-3 text-xs text-zinc-400 tabular-nums">
              {t.sleepActiveNote(sleepMinutesLeft)}
            </p>
          )}
        </div>

        {/* Right / Bottom Column: Queue, Lyrics & Related */}
        <div className="mt-7 lg:mt-0 lg:col-span-5 flex flex-col rounded-2xl bg-white/[0.05] border border-white/[0.08] overflow-hidden min-h-[260px] max-h-[420px] lg:max-h-[540px]">
          <div className="grid grid-cols-3 border-b border-white/10">
            {[
              { id: 'upnext' as DrawerTab, label: t.tabUpNext },
              { id: 'lyrics' as DrawerTab, label: t.tabLyrics },
              { id: 'related' as DrawerTab, label: t.tabRelated },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setDrawerTab(tab.id)}
                className={`min-h-[44px] text-xs font-semibold transition-colors border-b-2 ${
                  drawerTab === tab.id
                    ? 'border-white text-white bg-white/[0.04]'
                    : 'border-transparent text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-1 no-scrollbar">
            {drawerTab === 'upnext' && (
              <>
                {queue.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-10 text-zinc-400 text-xs gap-2">
                    <ListMusic className="h-6 w-6 opacity-60" />
                    <span>{t.emptyQueue}</span>
                  </div>
                ) : (
                  queue.map((item) => {
                    const active = item.id === track.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectTrack(item)}
                        className={`w-full min-h-[56px] flex items-center gap-3 rounded-xl px-2.5 py-2 text-start transition-colors ${
                          active
                            ? 'bg-white/10'
                            : 'hover:bg-white/[0.06]'
                        }`}
                      >
                        <CoverArt
                          src={item.coverImage}
                          variant={item.coverVariant}
                          accentColor={item.accentColor}
                          alt={item.title}
                          isPlaying={active && isPlaying}
                          className="h-10 w-10 rounded-lg shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium text-white">
                            {item.title}
                          </div>
                          <div className="truncate text-xs text-zinc-400">
                            {item.artist}
                          </div>
                        </div>
                        <span className="text-xs text-zinc-400 font-mono-tabular shrink-0">
                          {formatDuration(item.duration)}
                        </span>
                      </button>
                    );
                  })
                )}
              </>
            )}

            {drawerTab === 'lyrics' && (
              <div className="p-3 space-y-4">
                {track.lyrics && track.lyrics.length > 0 ? (
                  track.lyrics.map((line, i) => (
                    <button
                      key={`${line.time}-${i}`}
                      type="button"
                      onClick={() => onSeek(line.time)}
                      className={`block w-full text-start text-base sm:text-lg leading-relaxed transition-colors ${
                        i === activeLyricIndex
                          ? 'text-white font-bold'
                          : 'text-zinc-500 hover:text-zinc-300'
                      }`}
                    >
                      {line.text}
                    </button>
                  ))
                ) : (
                  <div className="py-10 text-center space-y-2">
                    <p className="text-sm text-zinc-300">{track.title}</p>
                    <p className="text-xs text-zinc-400">
                      {track.artist} · {track.genre}
                    </p>
                  </div>
                )}
              </div>
            )}

            {drawerTab === 'related' && (
              <>
                {relatedTracks.length === 0 ? (
                  <p className="py-10 text-center text-xs text-zinc-400">
                    {t.loadingRelated}
                  </p>
                ) : (
                  relatedTracks.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectTrack(item)}
                      className="w-full min-h-[56px] flex items-center gap-3 rounded-xl px-2.5 py-2 text-start hover:bg-white/[0.06] transition-colors"
                    >
                      <CoverArt
                        src={item.coverImage}
                        variant={item.coverVariant}
                        accentColor={item.accentColor}
                        alt={item.title}
                        className="h-10 w-10 rounded-lg shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium text-white">
                          {item.title}
                        </div>
                        <div className="truncate text-xs text-zinc-400">
                          {item.artist} · {item.plays}
                        </div>
                      </div>
                      <span className="text-xs text-zinc-400 font-mono-tabular shrink-0">
                        {formatDuration(item.duration)}
                      </span>
                    </button>
                  ))
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
