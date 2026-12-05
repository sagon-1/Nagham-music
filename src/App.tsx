import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  Compass,
  FolderPlus,
  Heart,
  Home,
  Library,
  ListMusic,
  Loader2,
  LogIn,
  Pause,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Repeat,
  Repeat1,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  Tv2,
  Upload,
  User as UserIcon,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { audioEngine } from './audio/AudioEngine';
import {
  deleteOfflineTrack,
  downloadTrackOffline,
  getStoredAudioBlob,
  loadOfflineTracks,
} from './services/offlineStorage';
import {
  PlaylistDetailModal,
  PlaylistPickerModal,
  TrackActionSheet,
} from './components/ActionModals';
import {
  ArtistChannelInspection,
  ArtistChannelModal,
} from './components/ArtistChannelModal';
import { CoverArt } from './components/CoverArt';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { NowPlayingSheet, StageMode } from './components/NowPlayingSheet';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallModal';
import { TrackRow } from './components/TrackRow';
import {
  LanguageSelector,
  YouTubeAccountModal,
} from './components/YouTubeAccountModal';
import { INITIAL_TRACKS, SYSTEM_PLAYLISTS } from './data/catalog';
import { useI18n } from './i18n/I18nContext';
import {
  checkRedirectSignIn,
  fetchMyLikedVideos,
  fetchMyPlaylistTracks,
  fetchMySubscriptions,
  fetchMyYouTubeChannel,
  fetchMyYouTubePlaylists,
  googleSignIn,
  initAuth,
  loadAccountDisplaySnapshot,
  logout,
  saveAccountDisplaySnapshot,
  YouTubeAccountPlaylist,
  YouTubeApiError,
  YouTubeAuthExpiredError,
  YouTubeChannelProfile,
  YouTubeSubscription,
} from './services/youtubeAuth';
import { ActiveTab, Playlist, RepeatMode, Track } from './types/music';
import { formatDuration } from './utils/formatTime';

const STORAGE_LIKED_KEY = 'nagham_liked_tracks_v1';
const STORAGE_PLAYLISTS_KEY = 'nagham_user_playlists_v1';
const STORAGE_RECENT_KEY = 'nagham_recent_tracks_v1';
const STORAGE_SAVED_TRACKS_KEY = 'nagham_saved_youtube_tracks_v1';
const STORAGE_SEARCH_HISTORY_KEY = 'nagham_search_history_v1';

interface HomeFeed {
  trendingArabic: Track[];
  classics: Track[];
  raiAndPop: Track[];
  globalHits: Track[];
  focusBeats: Track[];
}

type HomeFilterId =
  | 'all'
  | 'arabic'
  | 'classics'
  | 'rai'
  | 'global'
  | 'focus';

type SearchPlatformFilter = 'all' | 'ytmusic' | 'youtube';

const QUICK_DISCOVERY_QUERIES = [
  { label: 'Fairuz', labelAr: 'فيروز', query: 'فيروز أجمل الأغاني' },
  { label: 'Amr Diab', labelAr: 'عمرو دياب', query: 'عمرو دياب أغاني' },
  { label: 'Sherine', labelAr: 'شيرين', query: 'شيرين عبد الوهاب أغاني' },
  { label: 'Cheb Khaled', labelAr: 'الشاب خالد', query: 'Cheb Khaled أغاني' },
  { label: 'Tamer Hosny', labelAr: 'تامر حسني', query: 'تامر حسني أغاني' },
  { label: 'Raï Algérien', labelAr: 'راي جزائري', query: 'أغاني راي جزائري جديدة' },
  { label: 'Tarab Classics', labelAr: 'طرب وكلاسيك', query: 'أم كلثوم عبد الحليم طرب' },
  { label: 'Top Global Hits', labelAr: 'نجاحات عالمية', query: 'top global music hits official audio' },
  { label: 'Lo-Fi Beats', labelAr: 'لو-فاي', query: 'lofi hip hop beats chill' },
  { label: 'Chill & Relax', labelAr: 'استرخاء', query: 'chill acoustic ambient music' },
];

export default function App() {
  const { lang, dir, t } = useI18n();
  const isRtl = dir === 'rtl';

  const [savedTracksMap, setSavedTracksMap] = useState<Record<string, Track>>(
    () => {
      const base: Record<string, Track> = {};
      INITIAL_TRACKS.forEach((tr) => {
        base[tr.id] = tr;
      });
      try {
        const raw = localStorage.getItem(STORAGE_SAVED_TRACKS_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Track[];
          parsed.forEach((tr) => {
            if (tr && tr.id) base[tr.id] = tr;
          });
        }
      } catch {
        // Ignore parse errors
      }
      try {
        const offline = loadOfflineTracks();
        offline.forEach((tr) => {
          if (tr && tr.id) base[tr.id] = tr;
        });
      } catch {
        // Ignore
      }
      return base;
    }
  );

  const [homeFeed, setHomeFeed] = useState<HomeFeed>({
    trendingArabic: [],
    classics: [],
    raiAndPop: [],
    globalHits: [],
    focusBeats: [],
  });
  const [isHomeLoading, setIsHomeLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [homeFilter, setHomeFilter] = useState<HomeFilterId>('all');

  // Unified YouTube + YouTube Music Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [submittedSearch, setSubmittedSearch] = useState('');
  const [combinedResults, setCombinedResults] = useState<Track[]>([]);
  const [ytMusicResults, setYtMusicResults] = useState<Track[]>([]);
  const [ytVideoResults, setYtVideoResults] = useState<Track[]>([]);
  const [searchPlatformFilter, setSearchPlatformFilter] =
    useState<SearchPlatformFilter>('all');
  const [isSearching, setIsSearching] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [searchHistory, setSearchHistory] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_SEARCH_HISTORY_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [librarySubTab, setLibrarySubTab] = useState<
    'youtube' | 'liked' | 'playlists' | 'local' | 'downloads'
  >('liked');

  const [downloadedTracks, setDownloadedTracks] = useState<Track[]>(() => {
    return loadOfflineTracks();
  });
  const downloadedTrackIds = useMemo(
    () => new Set(downloadedTracks.map((t) => t.id)),
    [downloadedTracks]
  );

  // YouTube Account Auth & Personal Data (access token stored strictly in memory)
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [ytAccessToken, setYtAccessToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isSyncingYouTube, setIsSyncingYouTube] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [ytChannel, setYtChannel] = useState<YouTubeChannelProfile | null>(null);
  const [noChannelFound, setNoChannelFound] = useState(false);
  const [ytAccountPlaylists, setYtAccountPlaylists] = useState<
    YouTubeAccountPlaylist[]
  >([]);
  const [ytPlaylistTracksMap, setYtPlaylistTracksMap] = useState<
    Record<string, Track[]>
  >({});
  const [ytLikedTracks, setYtLikedTracks] = useState<Track[]>([]);
  const [ytSubscriptions, setYtSubscriptions] = useState<YouTubeSubscription[]>(
    []
  );
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [loadingYtPlaylistId, setLoadingYtPlaylistId] = useState<string | null>(
    null
  );

  // Persisted local collections
  const [likedIds, setLikedIds] = useState<Set<string>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_LIKED_KEY);
      return saved ? new Set(JSON.parse(saved)) : new Set();
    } catch {
      return new Set();
    }
  });

  const [userPlaylists, setUserPlaylists] = useState<Playlist[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PLAYLISTS_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [recentIds, setRecentIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_RECENT_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [localTracks, setLocalTracks] = useState<Track[]>([]);

  // Player state
  const [queue, setQueue] = useState<Track[]>(INITIAL_TRACKS);
  const [activeTrack, setActiveTrack] = useState<Track | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [isPlayerExpanded, setIsPlayerExpanded] = useState(false);
  const [stageMode, setStageMode] = useState<StageMode>('art');
  const [videoSlotRect, setVideoSlotRect] = useState<DOMRect | null>(null);
  const [relatedTracks, setRelatedTracks] = useState<Track[]>([]);

  // Sleep timer & modals
  const [sleepMinutesLeft, setSleepMinutesLeft] = useState<number | null>(null);
  const [menuTrack, setMenuTrack] = useState<Track | null>(null);
  const [pickerTrack, setPickerTrack] = useState<Track | null>(null);
  const [selectedPlaylist, setSelectedPlaylist] = useState<Playlist | null>(null);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [showCreatePlaylist, setShowCreatePlaylist] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Singer / Artist Channel Inspector state
  const [isChannelModalOpen, setIsChannelModalOpen] = useState(false);
  const [isInspectingChannel, setIsInspectingChannel] = useState(false);
  const [channelInspectError, setChannelInspectError] = useState<string | null>(
    null
  );
  const [inspectedChannel, setInspectedChannel] =
    useState<ArtistChannelInspection | null>(null);
  const [channelInspectInput, setChannelInspectInput] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const ytHostRef = useRef<HTMLDivElement | null>(null);
  const homeSearchInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    if (ytHostRef.current) {
      audioEngine.mountYouTubeHost(ytHostRef.current);
    }
  }, []);

  const registerTracks = useCallback((list: Track[]) => {
    if (list.length === 0) return;
    setSavedTracksMap((prev) => {
      const next = { ...prev };
      list.forEach((tr) => {
        next[tr.id] = tr;
      });
      return next;
    });
  }, []);

  const inspectArtistChannel = useCallback(
    async (params: {
      videoId?: string;
      artist?: string;
      channelId?: string;
    }) => {
      setIsChannelModalOpen(true);
      setIsInspectingChannel(true);
      setChannelInspectError(null);
      setInspectedChannel(null);

      try {
        const qs = new URLSearchParams();
        if (params.videoId) qs.set('videoId', params.videoId);
        if (params.artist) qs.set('artist', params.artist);
        if (params.channelId) qs.set('channelId', params.channelId);

        const res = await fetch(`/api/youtube/channel?${qs.toString()}`);
        if (!res.ok) {
          throw new Error(t.channelNotFoundError);
        }
        const data = (await res.json()) as ArtistChannelInspection;
        setInspectedChannel(data);
        registerTracks([
          ...(data.tracks || []),
          ...(data.officialMusicTracks || []),
        ]);
      } catch {
        setChannelInspectError(t.channelNotFoundError);
      } finally {
        setIsInspectingChannel(false);
      }
    },
    [registerTracks, t.channelNotFoundError]
  );

  // Sync YouTube Account data using in-memory OAuth access token
  const syncYouTubeAccount = useCallback(
    async (token: string, uid?: string) => {
      setIsSyncingYouTube(true);
      setAuthError(null);
      setNoChannelFound(false);

      try {
        const [chRes, plRes, likedRes, subRes] = await Promise.allSettled([
          fetchMyYouTubeChannel(token),
          fetchMyYouTubePlaylists(token),
          fetchMyLikedVideos(token),
          fetchMySubscriptions(token),
        ]);

        const results = [chRes, plRes, likedRes, subRes];
        const anyExpired = results.some(
          (r) =>
            r.status === 'rejected' && r.reason instanceof YouTubeAuthExpiredError
        );
        if (anyExpired) {
          setYtAccessToken(null);
          setAuthError(t.ytSessionExpiredHint);
          return;
        }

        const rejectedReasons = results
          .filter((r): r is PromiseRejectedResult => r.status === 'rejected')
          .map((r) => r.reason);

        const apiError = rejectedReasons.find(
          (err): err is YouTubeApiError => err instanceof YouTubeApiError
        );

        const nextChannel = chRes.status === 'fulfilled' ? chRes.value : null;
        const nextPlaylists = plRes.status === 'fulfilled' ? plRes.value : [];
        const nextLiked =
          likedRes.status === 'fulfilled' ? likedRes.value : [];
        const nextSubs = subRes.status === 'fulfilled' ? subRes.value : [];

        if (chRes.status === 'fulfilled') {
          setYtChannel(nextChannel);
          setNoChannelFound(nextChannel === null);
        }
        if (plRes.status === 'fulfilled') {
          setYtAccountPlaylists(nextPlaylists);
        }
        if (likedRes.status === 'fulfilled') {
          setYtLikedTracks(nextLiked);
          registerTracks(nextLiked);
        }
        if (subRes.status === 'fulfilled') {
          setYtSubscriptions(nextSubs);
        }

        if (apiError) {
          const reasonLower = (apiError.reason || apiError.message || '').toLowerCase();
          if (
            reasonLower.includes('accessnotconfigured') ||
            reasonLower.includes('not been used') ||
            reasonLower.includes('disabled') ||
            reasonLower.includes('service_disabled')
          ) {
            setAuthError(t.ytApiNotEnabledError);
            showToast(t.ytApiNotEnabledError);
          } else if (
            reasonLower.includes('insufficient') ||
            reasonLower.includes('scope') ||
            reasonLower.includes('forbidden')
          ) {
            setAuthError(t.ytInsufficientScopeError);
            showToast(t.ytInsufficientScopeError);
          } else if (reasonLower.includes('youtubesignuprequired')) {
            setNoChannelFound(true);
            setAuthError(t.ytNoChannelNote);
          } else {
            setAuthError(apiError.message || t.ytSignInErrorToast);
          }
        } else if (rejectedReasons.length > 0 && results.every((r) => r.status === 'rejected')) {
          const first = rejectedReasons[0];
          setAuthError(
            first instanceof Error ? first.message : t.ytSignInErrorToast
          );
        }

        if (uid) {
          saveAccountDisplaySnapshot(uid, {
            channel: nextChannel,
            playlists: nextPlaylists,
            likedTracks: nextLiked,
            subscriptions: nextSubs,
          });
        }
      } catch (err: unknown) {
        if (err instanceof YouTubeAuthExpiredError) {
          setYtAccessToken(null);
        }
        setAuthError(
          err instanceof Error ? err.message : t.ytSignInErrorToast
        );
      } finally {
        setIsSyncingYouTube(false);
      }
    },
    [
      registerTracks,
      showToast,
      t.ytApiNotEnabledError,
      t.ytInsufficientScopeError,
      t.ytNoChannelNote,
      t.ytSessionExpiredHint,
      t.ytSignInErrorToast,
    ]
  );

  // Initialize Firebase Auth state listener & check mobile redirect login result
  useEffect(() => {
    void checkRedirectSignIn().then((res) => {
      if (res) {
        setFirebaseUser(res.user);
        setYtAccessToken(res.accessToken);
        void syncYouTubeAccount(res.accessToken, res.user.uid);
      }
    });

    const unsubscribe = initAuth(
      (user, token) => {
        setFirebaseUser(user);
        setYtAccessToken(token);
      },
      (persistedUser) => {
        setFirebaseUser(persistedUser);
        setYtAccessToken(null);
        if (persistedUser) {
          const snap = loadAccountDisplaySnapshot(persistedUser.uid);
          if (snap) {
            setYtChannel(snap.channel);
            setYtAccountPlaylists(snap.playlists || []);
            if (snap.likedTracks?.length) {
              setYtLikedTracks(snap.likedTracks);
              registerTracks(snap.likedTracks);
            }
            setYtSubscriptions(snap.subscriptions || []);
          }
        }
      }
    );
    return () => unsubscribe();
  }, [registerTracks, syncYouTubeAccount]);

  const handleGoogleSignIn = async () => {
    setIsLoggingIn(true);
    setAuthError(null);
    try {
      const result = await googleSignIn();
      if (!result) {
        // Redirecting on mobile browser
        return;
      }
      setFirebaseUser(result.user);
      setYtAccessToken(result.accessToken);
      await syncYouTubeAccount(result.accessToken, result.user.uid);
      const name =
        result.user.displayName || result.user.email || t.ytAccountTitle;
      showToast(t.ytSignedInToast(name));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t.ytSignInErrorToast;
      setAuthError(msg);
      showToast(t.ytSignInErrorToast);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setFirebaseUser(null);
    setYtAccessToken(null);
    setYtChannel(null);
    setNoChannelFound(false);
    setYtAccountPlaylists([]);
    setYtPlaylistTracksMap({});
    setYtLikedTracks([]);
    setYtSubscriptions([]);
    setAuthError(null);
    showToast(t.ytSignedOutToast);
  };

  const handleOpenAccountPlaylist = async (ytPl: YouTubeAccountPlaylist) => {
    const cached = ytPlaylistTracksMap[ytPl.id];
    if (cached) {
      setSelectedPlaylist({
        id: `yt-acc-${ytPl.id}`,
        title: ytPl.title,
        description: ytPl.description,
        trackIds: cached.map((tr) => tr.id),
        coverImage: ytPl.coverImage || cached[0]?.coverImage,
        accentColor: '#ff0033',
        isSystem: true,
      });
      return;
    }

    if (!ytAccessToken) {
      setIsAccountModalOpen(true);
      return;
    }

    setLoadingYtPlaylistId(ytPl.id);
    showToast(t.ytLoadingPlaylistToast);
    try {
      const tracks = await fetchMyPlaylistTracks(ytAccessToken, ytPl.id);
      registerTracks(tracks);
      setYtPlaylistTracksMap((prev) => ({ ...prev, [ytPl.id]: tracks }));
      setSelectedPlaylist({
        id: `yt-acc-${ytPl.id}`,
        title: ytPl.title,
        description: ytPl.description,
        trackIds: tracks.map((tr) => tr.id),
        coverImage: ytPl.coverImage || tracks[0]?.coverImage,
        accentColor: '#ff0033',
        isSystem: true,
      });
    } catch (err: unknown) {
      if (err instanceof YouTubeAuthExpiredError) {
        setYtAccessToken(null);
        setIsAccountModalOpen(true);
      }
      showToast(err instanceof Error ? err.message : t.searchErrorToast);
    } finally {
      setLoadingYtPlaylistId(null);
    }
  };

  // Load real YouTube Home catalog on startup
  useEffect(() => {
    let cancelled = false;
    async function loadHome() {
      setIsHomeLoading(true);
      try {
        const res = await fetch('/api/youtube/home');
        if (!res.ok) throw new Error('Failed to load');
        const data = (await res.json()) as HomeFeed;
        if (cancelled) return;

        const allLoaded = [
          ...(data.trendingArabic || []),
          ...(data.classics || []),
          ...(data.raiAndPop || []),
          ...(data.globalHits || []),
          ...(data.focusBeats || []),
        ];

        if (allLoaded.length > 0) {
          setHomeFeed(data);
          registerTracks(allLoaded);
          setQueue(allLoaded);
          setActiveTrack((curr) => curr ?? allLoaded[0]);
          setDuration((curr) => (curr === 0 ? allLoaded[0].duration : curr));
        } else {
          setActiveTrack((curr) => curr ?? INITIAL_TRACKS[0]);
          setDuration((curr) =>
            curr === 0 ? INITIAL_TRACKS[0].duration : curr
          );
        }
      } catch {
        if (!cancelled) {
          setActiveTrack((curr) => curr ?? INITIAL_TRACKS[0]);
          setDuration((curr) =>
            curr === 0 ? INITIAL_TRACKS[0].duration : curr
          );
        }
      } finally {
        if (!cancelled) setIsHomeLoading(false);
      }
    }
    void loadHome();
    return () => {
      cancelled = true;
    };
  }, [registerTracks]);

  // Persist user data cleanly
  useEffect(() => {
    try {
      const toPersist = Object.values(savedTracksMap)
        .filter(
          (tr) =>
            !tr.isLocal &&
            (likedIds.has(tr.id) ||
              recentIds.includes(tr.id) ||
              userPlaylists.some((p) => p.trackIds.includes(tr.id)))
        )
        .slice(0, 120);
      localStorage.setItem(STORAGE_SAVED_TRACKS_KEY, JSON.stringify(toPersist));
    } catch {
      // Ignore quota errors
    }
  }, [savedTracksMap, likedIds, recentIds, userPlaylists]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_LIKED_KEY, JSON.stringify([...likedIds]));
    } catch {
      // Ignore
    }
  }, [likedIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PLAYLISTS_KEY, JSON.stringify(userPlaylists));
    } catch {
      // Ignore
    }
  }, [userPlaylists]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_RECENT_KEY, JSON.stringify(recentIds));
    } catch {
      // Ignore
    }
  }, [recentIds]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_SEARCH_HISTORY_KEY,
        JSON.stringify(searchHistory)
      );
    } catch {
      // Ignore
    }
  }, [searchHistory]);

  // Autocomplete suggestions as user types
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q || q.length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/youtube/suggest?q=${encodeURIComponent(q)}`
        );
        if (!res.ok) return;
        const data = (await res.json()) as { suggestions?: string[] };
        setSuggestions(data.suggestions || []);
      } catch {
        // Ignore
      }
    }, 260);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  // Unified YouTube + YouTube Music search — stays directly on Home page
  const executeCombinedSearch = useCallback(
    async (rawQuery: string) => {
      const q = rawQuery.trim();
      if (!q) return;

      setSearchQuery(q);
      setSubmittedSearch(q);
      setShowSuggestions(false);
      setActiveTab('home');
      setSearchPlatformFilter('all');
      setIsSearching(true);
      setSearchHistory((prev) => [q, ...prev.filter((x) => x !== q)].slice(0, 8));

      try {
        const res = await fetch(
          `/api/youtube/search?q=${encodeURIComponent(q)}`
        );
        const data = (await res.json()) as {
          tracks?: Track[];
          musicTracks?: Track[];
          videoTracks?: Track[];
        };
        const combined = data.tracks || [];
        const music = data.musicTracks || [];
        const video = data.videoTracks || [];

        setCombinedResults(combined);
        setYtMusicResults(music);
        setYtVideoResults(video);
        registerTracks(combined);

        if (combined.length === 0) {
          showToast(t.noSearchToast);
        }
      } catch {
        showToast(t.searchErrorToast);
      } finally {
        setIsSearching(false);
      }
    },
    [registerTracks, showToast, t.noSearchToast, t.searchErrorToast]
  );

  const clearSearch = useCallback(() => {
    setSearchQuery('');
    setSubmittedSearch('');
    setCombinedResults([]);
    setYtMusicResults([]);
    setYtVideoResults([]);
    setSuggestions([]);
    setShowSuggestions(false);
  }, []);

  // Fetch related tracks whenever active YouTube track changes
  useEffect(() => {
    if (!activeTrack?.youtubeId) {
      setRelatedTracks(
        Object.values(savedTracksMap)
          .filter((tr) => tr.id !== activeTrack?.id)
          .slice(0, 8)
      );
      return;
    }

    let cancelled = false;
    const vid = activeTrack.youtubeId;
    const fallbackQ = `${activeTrack.artist} ${activeTrack.title}`.trim();
    setRelatedTracks([]);

    fetch(
      `/api/youtube/related?videoId=${encodeURIComponent(
        vid
      )}&q=${encodeURIComponent(fallbackQ)}`
    )
      .then((r) => r.json())
      .then((data: { tracks?: Track[] }) => {
        if (cancelled) return;
        const rel = data.tracks || [];
        setRelatedTracks(rel);
        registerTracks(rel);
      })
      .catch(() => {
        // Ignore
      });

    return () => {
      cancelled = true;
    };
  }, [
    activeTrack?.id,
    activeTrack?.youtubeId,
    activeTrack?.artist,
    activeTrack?.title,
    registerTracks,
    savedTracksMap,
  ]);

  const recordRecent = useCallback((trackId: string) => {
    setRecentIds((prev) =>
      [trackId, ...prev.filter((id) => id !== trackId)].slice(0, 14)
    );
  }, []);

  const playTrack = useCallback(
    async (track: Track, customQueue?: Track[]) => {
      let resolvedTrack = track;
      if (track.isLocal && !track.localAudioUrl) {
        const blob = await getStoredAudioBlob(track.id);
        if (blob) {
          resolvedTrack = {
            ...track,
            localAudioUrl: URL.createObjectURL(blob),
          };
        }
      }
      registerTracks([resolvedTrack]);
      if (customQueue && customQueue.length > 0) {
        registerTracks(customQueue);
        setQueue(customQueue);
      } else if (!queue.some((q) => q.id === resolvedTrack.id)) {
        setQueue((prev) => [resolvedTrack, ...prev]);
      }

      setActiveTrack(resolvedTrack);
      setCurrentTime(0);
      setDuration(resolvedTrack.duration);
      setIsPlaying(true);
      recordRecent(resolvedTrack.id);
      audioEngine.loadAndPlay(resolvedTrack, true);
    },
    [queue, recordRecent, registerTracks]
  );

  const handleToggleDownload = useCallback(
    async (track: Track) => {
      const isAlready = downloadedTrackIds.has(track.id);
      if (isAlready) {
        await deleteOfflineTrack(track.id);
        setDownloadedTracks((prev) => prev.filter((t) => t.id !== track.id));
        showToast(t.removeOfflineToast(track.title));
      } else {
        const saved = await downloadTrackOffline(track);
        registerTracks([saved]);
        setDownloadedTracks((prev) => [
          saved,
          ...prev.filter((t) => t.id !== track.id),
        ]);
        showToast(t.downloadOfflineToast(track.title));
      }
    },
    [downloadedTrackIds, registerTracks, showToast, t]
  );

  const handleClearAllDownloads = useCallback(async () => {
    for (const track of downloadedTracks) {
      await deleteOfflineTrack(track.id);
    }
    setDownloadedTracks([]);
    showToast(t.allDownloadsClearedToast);
  }, [downloadedTracks, showToast, t]);

  const handleTogglePlay = useCallback(() => {
    if (!activeTrack) {
      const first = homeFeed.trendingArabic[0] || INITIAL_TRACKS[0];
      playTrack(first);
      return;
    }

    if (isPlaying) {
      audioEngine.pause();
      setIsPlaying(false);
    } else {
      if (currentTime === 0 && activeTrack.source !== 'youtube') {
        audioEngine.loadAndPlay(activeTrack, true);
      } else {
        audioEngine.play();
      }
      setIsPlaying(true);
    }
  }, [activeTrack, currentTime, homeFeed.trendingArabic, isPlaying, playTrack]);

  const handleNext = useCallback(() => {
    const workingQueue = queue.length > 0 ? queue : relatedTracks;
    if (workingQueue.length === 0) return;

    if (repeatMode === 'one' && activeTrack) {
      audioEngine.seek(0);
      audioEngine.play();
      setIsPlaying(true);
      return;
    }

    const currentIdx = activeTrack
      ? workingQueue.findIndex((tr) => tr.id === activeTrack.id)
      : -1;

    let nextIdx = 0;
    if (shuffle && workingQueue.length > 1) {
      do {
        nextIdx = Math.floor(Math.random() * workingQueue.length);
      } while (nextIdx === currentIdx);
    } else {
      nextIdx = currentIdx + 1;
      if (nextIdx >= workingQueue.length) {
        if (repeatMode === 'all') {
          nextIdx = 0;
        } else if (relatedTracks.length > 0) {
          const nextQueue = [...workingQueue, ...relatedTracks];
          setQueue(nextQueue);
          playTrack(relatedTracks[0], nextQueue);
          return;
        } else {
          setIsPlaying(false);
          audioEngine.pause();
          return;
        }
      }
    }

    playTrack(workingQueue[nextIdx]);
  }, [activeTrack, playTrack, queue, relatedTracks, repeatMode, shuffle]);

  const handlePrev = useCallback(() => {
    if (!activeTrack || queue.length === 0) return;
    if (currentTime > 3) {
      audioEngine.seek(0);
      return;
    }
    const currentIdx = queue.findIndex((tr) => tr.id === activeTrack.id);
    const prevIdx = currentIdx <= 0 ? queue.length - 1 : currentIdx - 1;
    playTrack(queue[prevIdx]);
  }, [activeTrack, currentTime, playTrack, queue]);

  const handleMediaPlay = useCallback(() => {
    if (!activeTrack) {
      const first = homeFeed.trendingArabic[0] || INITIAL_TRACKS[0];
      playTrack(first);
      return;
    }
    if (currentTime === 0 && activeTrack.source !== 'youtube') {
      audioEngine.loadAndPlay(activeTrack, true);
    } else {
      audioEngine.play();
    }
    setIsPlaying(true);
  }, [activeTrack, currentTime, homeFeed.trendingArabic, playTrack]);

  const handleMediaPause = useCallback(() => {
    audioEngine.pause();
    setIsPlaying(false);
  }, []);

  useEffect(() => {
    audioEngine.setCallbacks(
      (time, dur) => {
        setCurrentTime(time);
        if (dur > 0) setDuration(dur);
      },
      () => {
        handleNext();
      },
      (playing) => {
        setIsPlaying(playing);
      },
      (errMsg) => {
        showToast(
          errMsg === 'yt_embed_restricted' ? t.ytEmbedRestrictedToast : errMsg
        );
        handleNext();
      }
    );
  }, [handleNext, showToast, t.ytEmbedRestrictedToast]);

  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.setActionHandler('play', handleMediaPlay);
      navigator.mediaSession.setActionHandler('pause', handleMediaPause);
      navigator.mediaSession.setActionHandler('stop', handleMediaPause);
      navigator.mediaSession.setActionHandler('nexttrack', handleNext);
      navigator.mediaSession.setActionHandler('previoustrack', handlePrev);
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number') {
          audioEngine.seek(details.seekTime);
        }
      });
      navigator.mediaSession.setActionHandler('seekbackward', (details) => {
        const offset = details.seekOffset ?? 10;
        audioEngine.seek(Math.max(0, currentTime - offset));
      });
      navigator.mediaSession.setActionHandler('seekforward', (details) => {
        const offset = details.seekOffset ?? 10;
        audioEngine.seek(Math.min(duration || 0, currentTime + offset));
      });
    } catch {
      // Ignore
    }
  }, [
    currentTime,
    duration,
    handleMediaPause,
    handleMediaPlay,
    handleNext,
    handlePrev,
  ]);

  useEffect(() => {
    if (sleepMinutesLeft === null) return;
    if (sleepMinutesLeft <= 0) {
      audioEngine.pause();
      setIsPlaying(false);
      setSleepMinutesLeft(null);
      showToast(t.sleepAutoPausedToast);
      return;
    }
    const timer = window.setTimeout(() => {
      setSleepMinutesLeft((m) => (m !== null ? m - 1 : null));
    }, 60_000);
    return () => window.clearTimeout(timer);
  }, [sleepMinutesLeft, showToast, t.sleepAutoPausedToast]);

  const handleSeek = (val: number) => {
    setCurrentTime(val);
    audioEngine.seek(val);
  };

  const handleVolumeChange = (val: number) => {
    setVolume(val);
    setIsMuted(val === 0);
    audioEngine.setMuted(val === 0);
    audioEngine.setVolume(val);
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    audioEngine.setMuted(nextMuted);
  };

  const handleToggleLike = (trackId: string) => {
    setLikedIds((prev) => {
      const next = new Set(prev);
      if (next.has(trackId)) {
        next.delete(trackId);
        showToast(t.removedLikedToast);
      } else {
        next.add(trackId);
        showToast(t.addedLikedToast);
      }
      return next;
    });
  };

  const handlePlayNext = (track: Track) => {
    registerTracks([track]);
    setQueue((prev) => {
      const filtered = prev.filter((tr) => tr.id !== track.id);
      const activeIdx = activeTrack
        ? filtered.findIndex((tr) => tr.id === activeTrack.id)
        : -1;
      const copy = [...filtered];
      copy.splice(activeIdx + 1, 0, track);
      return copy;
    });
    showToast(t.playNextToast(track.title));
  };

  const handleAddToQueue = (track: Track) => {
    registerTracks([track]);
    setQueue((prev) => {
      if (prev.some((tr) => tr.id === track.id)) return prev;
      return [...prev, track];
    });
    showToast(t.addedQueueToast(track.title));
  };

  const handleStartRadio = async (track: Track) => {
    if (track.youtubeId) {
      showToast(t.startingRadioToast(track.title));
      try {
        const fallbackQ = `${track.artist} ${track.title}`.trim();
        const res = await fetch(
          `/api/youtube/related?videoId=${encodeURIComponent(
            track.youtubeId
          )}&q=${encodeURIComponent(fallbackQ)}`
        );
        const data = (await res.json()) as { tracks?: Track[] };
        const rel = data.tracks || [];
        if (rel.length > 0) {
          playTrack(track, [track, ...rel]);
          return;
        }
      } catch {
        // Fallback below
      }
    }
    const pool = Object.values(savedTracksMap).filter((tr) => tr.id !== track.id);
    playTrack(track, [track, ...pool.slice(0, 15)]);
    showToast(t.startingRadioToast(track.title));
  };

  const handleCreatePlaylist = (title: string, initialTrackId?: string) => {
    const newPl: Playlist = {
      id: `pl-user-${Date.now()}`,
      title,
      description: t.personalPlaylistLabel,
      trackIds: initialTrackId ? [initialTrackId] : [],
      accentColor: '#ff0033',
      coverVariant: 'vinyl',
      createdAt: Date.now(),
    };
    setUserPlaylists((prev) => [newPl, ...prev]);
    showToast(t.createdPlaylistToast(title));
  };

  const handleAddToPlaylist = (playlistId: string, trackId: string) => {
    setUserPlaylists((prev) =>
      prev.map((pl) => {
        if (pl.id !== playlistId) return pl;
        if (pl.trackIds.includes(trackId)) return pl;
        return { ...pl, trackIds: [...pl.trackIds, trackId] };
      })
    );
    showToast(t.addedToPlaylistToast);
  };

  const handleDeletePlaylist = (playlistId: string) => {
    setUserPlaylists((prev) => prev.filter((p) => p.id !== playlistId));
    showToast(t.deletedPlaylistToast);
  };

  const handleShareTrack = async (track: Track) => {
    const shareUrl = track.youtubeId
      ? `https://music.youtube.com/watch?v=${track.youtubeId}`
      : window.location.href;
    const shareText = t.sharePromptText(track.title, track.artist);
    if (navigator.share) {
      try {
        await navigator.share({
          title: track.title,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch {
        // Cancelled
      }
    }
    try {
      await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
      showToast(t.copiedLinkToast);
    } catch {
      showToast(shareText);
    }
  };

  const handleLocalAudioImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const imported: Track[] = [];
    Array.from(files).forEach((file, idx) => {
      const url = URL.createObjectURL(file);
      const cleanName = file.name.replace(/\.[^/.]+$/, '');
      const tempAudio = new Audio(url);
      const newId = `local-${Date.now()}-${idx}`;

      const newTrack: Track = {
        id: newId,
        source: 'local',
        title: cleanName,
        artist: t.localTrackArtist,
        album: t.localTrackAlbum,
        duration: 180,
        plays: t.localTrackPlays,
        mood: 'focus',
        genre: t.localTrackGenre,
        accentColor: '#ff0033',
        coverVariant: 'vinyl',
        localAudioUrl: url,
        isLocal: true,
      };

      tempAudio.addEventListener('loadedmetadata', () => {
        if (Number.isFinite(tempAudio.duration)) {
          setLocalTracks((prev) =>
            prev.map((tr) =>
              tr.id === newId
                ? { ...tr, duration: Math.round(tempAudio.duration) }
                : tr
            )
          );
        }
      });

      imported.push(newTrack);
    });

    setLocalTracks((prev) => [...imported, ...prev]);
    registerTracks(imported);
    setActiveTab('library');
    setLibrarySubTab('local');
    playTrack(imported[0], imported);
    showToast(t.importedLocalToast(imported.length));
    e.target.value = '';
  };

  const homeFilters = useMemo<{ id: HomeFilterId; label: string }[]>(
    () => [
      { id: 'all', label: t.filterAll },
      { id: 'arabic', label: t.filterArabic },
      { id: 'classics', label: t.filterClassics },
      { id: 'rai', label: t.filterRai },
      { id: 'global', label: t.filterGlobal },
      { id: 'focus', label: t.filterFocus },
    ],
    [t]
  );

  const dynamicYouTubePlaylists = useMemo<Playlist[]>(() => {
    const lists: Playlist[] = [];
    if (homeFeed.trendingArabic.length > 0) {
      lists.push({
        id: 'yt-pl-arabic',
        title: t.filterArabic,
        description: t.directFromYt,
        trackIds: homeFeed.trendingArabic.map((tr) => tr.id),
        coverImage: homeFeed.trendingArabic[0]?.coverImage,
        accentColor: '#ff0033',
        isSystem: true,
      });
    }
    if (homeFeed.classics.length > 0) {
      lists.push({
        id: 'yt-pl-classics',
        title: t.filterClassics,
        description: t.directFromYt,
        trackIds: homeFeed.classics.map((tr) => tr.id),
        coverImage: homeFeed.classics[0]?.coverImage,
        accentColor: '#d97706',
        isSystem: true,
      });
    }
    if (homeFeed.raiAndPop.length > 0) {
      lists.push({
        id: 'yt-pl-rai',
        title: t.filterRai,
        description: t.directFromYt,
        trackIds: homeFeed.raiAndPop.map((tr) => tr.id),
        coverImage: homeFeed.raiAndPop[0]?.coverImage,
        accentColor: '#e11d48',
        isSystem: true,
      });
    }
    if (homeFeed.globalHits.length > 0) {
      lists.push({
        id: 'yt-pl-global',
        title: t.filterGlobal,
        description: t.directFromYt,
        trackIds: homeFeed.globalHits.map((tr) => tr.id),
        coverImage: homeFeed.globalHits[0]?.coverImage,
        accentColor: '#0284c7',
        isSystem: true,
      });
    }
    if (homeFeed.focusBeats.length > 0) {
      lists.push({
        id: 'yt-pl-focus',
        title: t.filterFocus,
        description: t.directFromYt,
        trackIds: homeFeed.focusBeats.map((tr) => tr.id),
        coverImage: homeFeed.focusBeats[0]?.coverImage,
        accentColor: '#0d9488',
        isSystem: true,
      });
    }
    return lists.length > 0 ? lists : SYSTEM_PLAYLISTS;
  }, [homeFeed, t]);

  const allPlaylists = useMemo(
    () => [...userPlaylists, ...dynamicYouTubePlaylists],
    [userPlaylists, dynamicYouTubePlaylists]
  );

  const activeHomeTracks = useMemo(() => {
    const hasYouTube = homeFeed.trendingArabic.length > 0;
    if (!hasYouTube) return INITIAL_TRACKS;

    switch (homeFilter) {
      case 'arabic':
        return homeFeed.trendingArabic;
      case 'classics':
        return homeFeed.classics;
      case 'rai':
        return homeFeed.raiAndPop;
      case 'global':
        return homeFeed.globalHits;
      case 'focus':
        return homeFeed.focusBeats;
      default:
        return [
          ...homeFeed.trendingArabic.slice(0, 4),
          ...homeFeed.raiAndPop.slice(0, 3),
          ...homeFeed.classics.slice(0, 3),
          ...homeFeed.globalHits.slice(0, 2),
        ];
    }
  }, [homeFeed, homeFilter]);

  const visibleSearchTracks = useMemo(() => {
    if (searchPlatformFilter === 'ytmusic') return ytMusicResults;
    if (searchPlatformFilter === 'youtube') return ytVideoResults;
    return combinedResults;
  }, [
    searchPlatformFilter,
    combinedResults,
    ytMusicResults,
    ytVideoResults,
  ]);

  const allSavedTrackList = useMemo(
    () => Object.values(savedTracksMap),
    [savedTracksMap]
  );

  const recentTracks = useMemo(() => {
    const fromHistory = recentIds
      .map((id) => savedTracksMap[id])
      .filter((tr): tr is Track => Boolean(tr));
    if (fromHistory.length > 0) return fromHistory;
    return homeFeed.trendingArabic.length > 0
      ? homeFeed.trendingArabic.slice(0, 6)
      : INITIAL_TRACKS.slice(0, 6);
  }, [recentIds, savedTracksMap, homeFeed.trendingArabic]);

  const likedTracks = useMemo(
    () =>
      [...likedIds]
        .map((id) => savedTracksMap[id])
        .filter((tr): tr is Track => Boolean(tr)),
    [likedIds, savedTracksMap]
  );

  const progressPct =
    duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const isVideoVisible =
    isPlayerExpanded &&
    stageMode === 'video' &&
    activeTrack?.source === 'youtube' &&
    videoSlotRect !== null;

  const accountAvatar =
    ytChannel?.thumbnailUrl || firebaseUser?.photoURL || undefined;
  const accountName =
    ytChannel?.title || firebaseUser?.displayName || firebaseUser?.email || '';
  const isSignedInWithToken = Boolean(firebaseUser && ytAccessToken);
  const hasLinkedYouTubeAccount = Boolean(
    firebaseUser &&
      (ytAccessToken ||
        ytChannel ||
        ytLikedTracks.length > 0 ||
        ytAccountPlaylists.length > 0)
  );

  return (
    <div
      dir={dir}
      className="min-h-screen bg-[#030305] text-white flex flex-col lg:flex-row"
    >
      <OfflineIndicator />

      {/* Persistent YouTube IFrame Host */}
      <div
        ref={ytHostRef}
        style={
          isVideoVisible && videoSlotRect
            ? {
                position: 'fixed',
                top: `${videoSlotRect.top}px`,
                left: `${videoSlotRect.left}px`,
                width: `${videoSlotRect.width}px`,
                height: `${videoSlotRect.height}px`,
                zIndex: 60,
                borderRadius: '16px',
                overflow: 'hidden',
                opacity: 1,
                pointerEvents: 'auto',
              }
            : {
                position: 'fixed',
                bottom: '96px',
                left: '12px',
                width: '160px',
                height: '90px',
                zIndex: -10,
                opacity: 0.01,
                pointerEvents: 'none',
              }
        }
      />

      {/* Hidden file input for local device audio */}
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        multiple
        onChange={handleLocalAudioImport}
        className="hidden"
      />

      {/* Ambient Top Wash based on active track */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 h-80 z-0 transition-colors duration-500"
        style={{
          background: activeTrack
            ? `radial-gradient(ellipse 80% 60% at 50% 0%, ${activeTrack.accentColor}26 0%, rgba(3,3,5,0) 100%)`
            : 'none',
        }}
      />

      {/* Desktop Side Rail Navigation (automatically flips for RTL / LTR) */}
      <aside
        className={`hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 z-30 bg-[#07070a]/95 backdrop-blur-xl px-4 py-5 justify-between ${
          isRtl
            ? 'lg:right-0 border-l border-white/[0.08]'
            : 'lg:left-0 border-r border-white/[0.08]'
        }`}
      >
        <div className="space-y-5 overflow-y-auto no-scrollbar">
          <div className="flex items-center gap-3 px-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#ff0033] shadow-lg shadow-[#ff0033]/25">
              <Play className="h-4 w-4 fill-white text-white translate-x-0.5" />
            </div>
            <span className="font-display text-xl font-bold tracking-tight text-white">
              {t.appName}
            </span>
          </div>

          <nav className="space-y-1" aria-label={t.navHomeFull}>
            {[
              { id: 'home' as ActiveTab, label: t.navHomeFull, icon: Home },
              { id: 'explore' as ActiveTab, label: t.navExplore, icon: Compass },
              { id: 'library' as ActiveTab, label: t.navLibrary, icon: Library },
            ].map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full min-h-[46px] flex items-center gap-3.5 rounded-xl px-3.5 text-sm font-semibold transition-colors ${
                    active
                      ? 'bg-white/[0.1] text-white'
                      : 'text-zinc-400 hover:bg-white/[0.05] hover:text-white'
                  }`}
                >
                  <Icon
                    className={`h-5 w-5 ${active ? 'text-[#ff0033]' : ''}`}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Desktop Sidebar YouTube Account Card */}
          <div className="border-t border-white/[0.08] pt-4 space-y-2">
            {isSignedInWithToken ? (
              <button
                type="button"
                onClick={() => setIsAccountModalOpen(true)}
                className="w-full min-h-[52px] flex items-center gap-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 px-3 py-2 text-start transition-colors"
              >
                {accountAvatar ? (
                  <img
                    src={accountAvatar}
                    alt={accountName}
                    referrerPolicy="no-referrer"
                    className="h-9 w-9 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <div className="h-9 w-9 rounded-full bg-[#ff0033]/20 text-[#ff0033] flex items-center justify-center shrink-0">
                    <UserIcon className="h-4 w-4" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-bold text-white">
                    {accountName}
                  </div>
                  <div className="truncate text-[11px] text-zinc-400">
                    {t.ytAccountTitle}
                  </div>
                </div>
              </button>
            ) : (
              <GoogleSignInButton
                onClick={() => void handleGoogleSignIn()}
                loading={isLoggingIn}
                label={
                  firebaseUser ? t.googleReconnectLabel : t.googleSignInLabel
                }
                className="w-full"
              />
            )}
          </div>

          <div className="border-t border-white/[0.08] pt-4 space-y-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full min-h-[44px] flex items-center gap-3 rounded-xl px-3.5 text-sm font-medium text-zinc-300 bg-white/[0.04] hover:bg-white/[0.09] transition-colors"
            >
              <Upload className="h-4 w-4 text-[#ff0033]" />
              <span>{t.importLocalAudio}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('library');
                setLibrarySubTab('playlists');
                setShowCreatePlaylist(true);
              }}
              className="w-full min-h-[44px] flex items-center gap-3 rounded-xl px-3.5 text-sm font-medium text-zinc-300 hover:bg-white/[0.06] transition-colors"
            >
              <Plus className="h-4 w-4" />
              <span>{t.newPlaylist}</span>
            </button>
          </div>

          <div className="space-y-1 max-h-44 overflow-y-auto no-scrollbar">
            <p className="px-3.5 text-xs font-medium text-zinc-500">
              {t.playlistsAndLibrary}
            </p>
            {allPlaylists.map((pl) => (
              <button
                key={pl.id}
                type="button"
                onClick={() => setSelectedPlaylist(pl)}
                className="w-full min-h-[40px] flex items-center justify-between gap-2 rounded-lg px-3.5 text-start text-xs text-zinc-300 hover:bg-white/[0.06] hover:text-white transition-colors"
              >
                <span className="truncate">{pl.title}</span>
                <span className="text-[11px] text-zinc-500 tabular-nums shrink-0">
                  {pl.trackIds.length}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="pt-4 border-t border-white/[0.08] space-y-2.5">
          <LanguageSelector />
          <PWAInstallButton />
        </div>
      </aside>

      {/* Main Content Area */}
      <main
        className={`relative z-10 flex-1 ${isRtl ? 'lg:pr-64' : 'lg:pl-64'} ${
          activeTrack ? 'pb-36 lg:pb-24' : 'pb-20 lg:pb-10'
        }`}
      >
        {/* Mobile Top App Bar (non-sticky so bottom sticky <= 15%) */}
        <header className="lg:hidden flex items-center justify-between px-4 pt-safe h-16 gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#ff0033] shadow-md shadow-[#ff0033]/30 shrink-0">
              <Play className="h-3.5 w-3.5 fill-white text-white translate-x-0.5" />
            </div>
            <span className="font-display text-lg font-bold text-white whitespace-nowrap truncate">
              {t.appName}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <LanguageSelector compact />
            <PWAInstallButton variant="compact" />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label={t.importLocalAudio}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-white/[0.07] text-zinc-200 hover:bg-white/[0.12] transition-colors"
            >
              <Upload className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('home');
                window.setTimeout(() => homeSearchInputRef.current?.focus(), 60);
              }}
              aria-label={t.searchButton}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-white/[0.07] text-zinc-200 hover:bg-white/[0.12] transition-colors"
            >
              <Search className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setIsAccountModalOpen(true)}
              aria-label={t.ytAccountTitle}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-white/[0.07] border border-white/10 text-zinc-100 hover:bg-white/[0.14] transition-colors overflow-hidden"
            >
              {isSignedInWithToken && accountAvatar ? (
                <img
                  src={accountAvatar}
                  alt={accountName}
                  referrerPolicy="no-referrer"
                  className="h-9 w-9 rounded-full object-cover"
                />
              ) : (
                <UserIcon
                  className={`h-4 w-4 ${
                    isSignedInWithToken ? 'text-[#ff0033]' : ''
                  }`}
                />
              )}
            </button>
          </div>
        </header>

        {/* Desktop Top Header */}
        <header className="hidden lg:flex items-center justify-between gap-4 px-8 py-3.5 border-b border-white/[0.06] bg-[#030305]/80 backdrop-blur-md sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-sm font-semibold text-zinc-300 truncate">
              {activeTab === 'home'
                ? t.headerHomeSubtitle
                : activeTab === 'explore'
                ? t.headerExploreSubtitle
                : t.headerLibrarySubtitle}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <LanguageSelector compact />
            <PWAInstallButton variant="compact" />
            {activeTrack && !activeTrack.isLocal && (
              <button
                type="button"
                onClick={() =>
                  void inspectArtistChannel({
                    videoId: activeTrack.youtubeId,
                    artist: activeTrack.artist,
                  })
                }
                className="min-h-[44px] px-3.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] text-xs font-semibold text-white flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Tv2 className="h-4 w-4 text-[#ff0033]" />
                <span>{t.inspectChannelShort}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (activeTrack) void handleStartRadio(activeTrack);
              }}
              className="min-h-[44px] px-4 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] text-xs font-semibold text-white flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Radio className="h-4 w-4 text-[#ff0033]" />
              <span>{t.similarRadio}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsAccountModalOpen(true)}
              className="min-h-[44px] px-3.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/10 text-xs font-semibold text-white flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              {isSignedInWithToken && accountAvatar ? (
                <img
                  src={accountAvatar}
                  alt={accountName}
                  referrerPolicy="no-referrer"
                  className="h-6 w-6 rounded-full object-cover"
                />
              ) : (
                <LogIn className="h-4 w-4 text-[#ff0033]" />
              )}
              <span className="max-w-[140px] truncate">
                {isSignedInWithToken ? accountName : t.ytSignInShort}
              </span>
            </button>
          </div>
        </header>

        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-2 lg:pt-6 space-y-7">
          {/* ==================== HOME TAB ==================== */}
          {activeTab === 'home' && (
            <>
              {/* 1. Prominent PWA Install Button at the very top of Home Page */}
              <PWAInstallButton variant="banner" />

              {/* 2. Unified YouTube & YouTube Music Search Directly Inside Home Page */}
              <section aria-label={t.searchButton} className="space-y-3">
                <div className="relative">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void executeCombinedSearch(searchQuery);
                    }}
                    className="relative"
                  >
                    <Search
                      className={`pointer-events-none absolute ${
                        isRtl ? 'right-4' : 'left-4'
                      } top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400`}
                    />
                    <input
                      ref={homeSearchInputRef}
                      type="text"
                      value={searchQuery}
                      onFocus={() => setShowSuggestions(true)}
                      onBlur={() =>
                        window.setTimeout(() => setShowSuggestions(false), 180)
                      }
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t.searchPlaceholder}
                      className={`min-h-[50px] w-full rounded-2xl bg-white/[0.09] border border-white/15 ${
                        isRtl ? 'pr-11 pl-32' : 'pl-11 pr-32'
                      } text-sm text-white placeholder:text-zinc-400 focus:outline-none focus:border-[#ff0033]`}
                    />
                    <div
                      className={`absolute ${
                        isRtl ? 'left-1.5' : 'right-1.5'
                      } top-1/2 -translate-y-1/2 flex items-center gap-1`}
                    >
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={clearSearch}
                          aria-label={t.clearSearch}
                          className="min-h-[38px] min-w-[36px] flex items-center justify-center text-zinc-400 hover:text-white"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        type="submit"
                        className="min-h-[38px] px-4 rounded-xl bg-[#ff0033] hover:bg-[#e6002e] text-xs font-bold text-white transition-colors whitespace-nowrap"
                      >
                        {t.searchButton}
                      </button>
                    </div>
                  </form>

                  {/* Live Autocomplete Dropdown */}
                  {showSuggestions && suggestions.length > 0 && (
                    <div className="absolute top-14 inset-x-0 z-30 rounded-2xl bg-[#15151b] border border-white/10 p-1.5 shadow-2xl">
                      {suggestions.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onMouseDown={() => void executeCombinedSearch(s)}
                          className="w-full min-h-[44px] flex items-center gap-2.5 rounded-xl px-3 py-2 text-start text-sm text-zinc-200 hover:bg-white/10 transition-colors"
                        >
                          <Search className="h-4 w-4 text-zinc-400 shrink-0" />
                          <span className="truncate">{s}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Quick Search Shortcuts & History */}
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                  {searchHistory.slice(0, 4).map((hist) => (
                    <button
                      key={`hist-${hist}`}
                      type="button"
                      onClick={() => void executeCombinedSearch(hist)}
                      className="min-h-[36px] px-3.5 rounded-xl bg-white/[0.08] border border-white/10 text-xs font-medium text-zinc-200 hover:bg-white/[0.14] whitespace-nowrap shrink-0 transition-colors"
                    >
                      {hist}
                    </button>
                  ))}
                  {QUICK_DISCOVERY_QUERIES.slice(0, 7).map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => void executeCombinedSearch(item.query)}
                      className="min-h-[36px] px-3.5 rounded-xl bg-[#14141a] border border-white/[0.07] text-xs font-medium text-zinc-300 hover:bg-white/[0.1] hover:text-white whitespace-nowrap shrink-0 transition-colors"
                    >
                      {lang === 'ar' ? item.labelAr : item.label}
                    </button>
                  ))}
                </div>
              </section>

              {/* 3. Inline Unified Search Results */}
              {(isSearching || submittedSearch) && (
                <section
                  aria-label={t.resultsFor(submittedSearch)}
                  className="rounded-2xl bg-[#0e0e13] border border-white/[0.08] p-4 sm:p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg sm:text-xl font-bold text-white">
                        {t.resultsFor(submittedSearch)}
                      </h2>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        {t.combinedSearchSub}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {visibleSearchTracks.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            playTrack(visibleSearchTracks[0], visibleSearchTracks)
                          }
                          className="min-h-[38px] px-4 rounded-xl bg-white text-zinc-950 text-xs font-bold hover:bg-zinc-200 transition-colors"
                        >
                          {t.playAll}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={clearSearch}
                        className="min-h-[38px] px-3.5 rounded-xl bg-white/[0.08] text-zinc-300 hover:text-white text-xs font-medium transition-colors"
                      >
                        {t.closeSearch}
                      </button>
                    </div>
                  </div>

                  {/* Platform Filter Tabs */}
                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                    {[
                      {
                        id: 'all' as SearchPlatformFilter,
                        label: t.allCount(combinedResults.length),
                      },
                      {
                        id: 'ytmusic' as SearchPlatformFilter,
                        label: `YouTube Music (${ytMusicResults.length})`,
                      },
                      {
                        id: 'youtube' as SearchPlatformFilter,
                        label: `YouTube (${ytVideoResults.length})`,
                      },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setSearchPlatformFilter(tab.id)}
                        className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                          searchPlatformFilter === tab.id
                            ? 'bg-[#ff0033] text-white'
                            : 'bg-white/[0.07] text-zinc-300 hover:bg-white/[0.12]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {isSearching ? (
                    <div className="flex flex-col items-center justify-center py-12 gap-3 text-zinc-400">
                      <Loader2 className="h-7 w-7 animate-spin text-[#ff0033]" />
                      <span className="text-sm">{t.searchingWait}</span>
                    </div>
                  ) : visibleSearchTracks.length === 0 ? (
                    <p className="py-10 text-center text-sm text-zinc-400">
                      {t.noSearchMatch}
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-5 gap-y-1">
                      {visibleSearchTracks.map((tr) => (
                        <TrackRow
                          key={`${tr.platform || 'yt'}-${tr.id}`}
                          track={tr}
                          isActive={activeTrack?.id === tr.id}
                          isPlaying={isPlaying}
                          isLiked={likedIds.has(tr.id)}
                          isDownloaded={downloadedTrackIds.has(tr.id)}
                          onPlay={(trackItem) =>
                            playTrack(trackItem, visibleSearchTracks)
                          }
                          onToggleLike={handleToggleLike}
                          onOpenMenu={setMenuTrack}
                          onInspectArtist={(item) =>
                            void inspectArtistChannel({
                              videoId: item.youtubeId,
                              artist: item.artist,
                            })
                          }
                        />
                      ))}
                    </div>
                  )}
                </section>
              )}

              {/* Linked YouTube Account Section directly on Home */}
              {hasLinkedYouTubeAccount ? (
                <section
                  aria-label={t.ytFromYourAccount}
                  className="rounded-2xl bg-[#111116] border border-white/[0.08] p-4 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {accountAvatar ? (
                        <img
                          src={accountAvatar}
                          alt={accountName}
                          referrerPolicy="no-referrer"
                          className="h-9 w-9 rounded-full object-cover shrink-0 border border-white/15"
                        />
                      ) : (
                        <div className="h-9 w-9 rounded-full bg-[#ff0033]/20 text-[#ff0033] flex items-center justify-center shrink-0">
                          <UserIcon className="h-4 w-4" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <h2 className="text-sm sm:text-base font-bold text-white truncate">
                          {t.ytFromYourAccount}
                        </h2>
                        <p className="text-xs text-zinc-400 truncate">
                          {accountName}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {ytAccessToken ? (
                        <button
                          type="button"
                          onClick={() =>
                            void syncYouTubeAccount(ytAccessToken, firebaseUser?.uid)
                          }
                          disabled={isSyncingYouTube}
                          className="min-h-[36px] px-3 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-xs font-semibold text-white flex items-center gap-1.5"
                        >
                          <RefreshCw
                            className={`h-3.5 w-3.5 ${
                              isSyncingYouTube ? 'animate-spin' : ''
                            }`}
                          />
                          <span>{t.ytRefresh}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleGoogleSignIn()}
                          className="min-h-[36px] px-3 rounded-xl bg-[#ff0033] hover:bg-[#e6002e] text-xs font-semibold text-white"
                        >
                          {t.googleReconnectLabel}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('library');
                          setLibrarySubTab('youtube');
                        }}
                        className="min-h-[36px] px-3 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-xs font-semibold text-white whitespace-nowrap"
                      >
                        {t.ytOpenInLibrary}
                      </button>
                    </div>
                  </div>

                  {authError && (
                    <div className="rounded-xl bg-red-500/15 border border-red-500/30 px-3.5 py-2.5 text-xs text-red-200 leading-relaxed">
                      {authError}
                    </div>
                  )}

                  {!authError && noChannelFound && (
                    <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 px-3.5 py-2.5 text-xs text-amber-200 leading-relaxed">
                      {t.ytNoChannelNote}
                    </div>
                  )}

                  {ytAccountPlaylists.length > 0 && (
                    <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
                      {ytAccountPlaylists.slice(0, 8).map((pl) => (
                        <button
                          key={pl.id}
                          type="button"
                          onClick={() => void handleOpenAccountPlaylist(pl)}
                          className="w-36 sm:w-40 shrink-0 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.06] p-2.5 text-start transition-colors"
                        >
                          <div className="relative aspect-square rounded-lg overflow-hidden bg-zinc-900">
                            <CoverArt
                              src={pl.coverImage}
                              variant="waves"
                              accentColor="#ff0033"
                              alt={pl.title}
                              className="h-full w-full"
                            />
                            {loadingYtPlaylistId === pl.id && (
                              <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                                <Loader2 className="h-5 w-5 animate-spin text-white" />
                              </div>
                            )}
                          </div>
                          <div className="mt-2 truncate text-xs font-bold text-white">
                            {pl.title}
                          </div>
                          <div className="text-[11px] text-zinc-400 tabular-nums">
                            {t.tracksCount(pl.itemCount)}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {ytLikedTracks.length > 0 && (
                    <div className="space-y-2 pt-1 border-t border-white/[0.06]">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-zinc-200">
                          {t.ytLikedSectionTitle}
                        </span>
                        <button
                          type="button"
                          onClick={() => playTrack(ytLikedTracks[0], ytLikedTracks)}
                          className="text-xs font-semibold text-[#ff0033] hover:underline"
                        >
                          {t.playAll}
                        </button>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4">
                        {ytLikedTracks.slice(0, 4).map((tr) => (
                          <TrackRow
                            key={`home-yt-like-${tr.id}`}
                            track={tr}
                            isActive={activeTrack?.id === tr.id}
                            isPlaying={isPlaying}
                            isLiked={likedIds.has(tr.id)}
                            isDownloaded={downloadedTrackIds.has(tr.id)}
                            onPlay={(item) => playTrack(item, ytLikedTracks)}
                            onToggleLike={handleToggleLike}
                            onOpenMenu={setMenuTrack}
                            onInspectArtist={(item) =>
                              void inspectArtistChannel({
                                videoId: item.youtubeId,
                                artist: item.artist,
                              })
                            }
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {ytSubscriptions.length > 0 && (
                    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1">
                      {ytSubscriptions.slice(0, 10).map((sub) => (
                        <button
                          key={`home-sub-${sub.id}`}
                          type="button"
                          onClick={() =>
                            void inspectArtistChannel({
                              channelId: sub.channelId,
                              artist: sub.title,
                            })
                          }
                          className="min-h-[38px] px-2.5 py-1 rounded-xl bg-white/[0.05] hover:bg-white/[0.11] border border-white/[0.06] flex items-center gap-2 shrink-0 transition-colors"
                        >
                          {sub.thumbnailUrl && (
                            <img
                              src={sub.thumbnailUrl}
                              alt={sub.title}
                              referrerPolicy="no-referrer"
                              className="h-6 w-6 rounded-full object-cover shrink-0"
                            />
                          )}
                          <span className="text-xs font-medium text-zinc-200 whitespace-nowrap">
                            {sub.title}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </section>
              ) : (
                <section className="space-y-2.5 rounded-2xl bg-[#101016] border border-white/[0.08] px-4 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-white">
                        {t.ytConnectCardTitle}
                      </div>
                      <div className="text-xs text-zinc-400">
                        {t.ytAccountSub}
                      </div>
                    </div>
                    <GoogleSignInButton
                      onClick={() => void handleGoogleSignIn()}
                      loading={isLoggingIn}
                      label={t.googleSignInLabel}
                    />
                  </div>
                  {authError && (
                    <div className="rounded-xl bg-red-500/15 border border-red-500/30 px-3 py-2 text-xs text-red-200 leading-relaxed">
                      {authError}
                    </div>
                  )}
                </section>
              )}

              {/* 4. Interactive Mood / Genre Filter Bar */}
              <div
                className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
                role="tablist"
                aria-label={t.filterAll}
              >
                {homeFilters.map((f) => {
                  const active = homeFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setHomeFilter(f.id)}
                      className={`min-h-[40px] px-4 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        active
                          ? 'bg-white text-zinc-950'
                          : 'bg-white/[0.08] text-zinc-200 hover:bg-white/[0.14]'
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>

              {/* 5. Listen Again / Trending */}
              <section aria-labelledby="listen-again-heading">
                <div className="flex items-center justify-between mb-3.5">
                  <div>
                    <h2
                      id="listen-again-heading"
                      className="text-xl sm:text-2xl font-bold text-white"
                    >
                      {recentIds.length > 0 ? t.listenAgain : t.trendingOnYt}
                    </h2>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      {t.directFromYt}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      recentTracks.length > 0 &&
                      playTrack(recentTracks[0], recentTracks)
                    }
                    className="min-h-[38px] px-3.5 rounded-xl border border-white/15 text-xs font-semibold text-white hover:bg-white/10 transition-colors whitespace-nowrap"
                  >
                    {t.playAll}
                  </button>
                </div>

                {isHomeLoading && recentTracks.length === 0 ? (
                  <div className="flex gap-3.5 overflow-x-auto no-scrollbar">
                    {Array.from({ length: 6 }).map((_, i) => (
                      <div
                        key={i}
                        className="w-36 sm:w-44 shrink-0 space-y-2 animate-pulse"
                      >
                        <div className="aspect-square rounded-xl bg-white/[0.07]" />
                        <div className="h-3.5 w-3/4 rounded bg-white/[0.07]" />
                        <div className="h-3 w-1/2 rounded bg-white/[0.05]" />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex gap-3.5 overflow-x-auto no-scrollbar snap-x snap-mandatory sm:grid sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 sm:overflow-visible">
                    {recentTracks.slice(0, 6).map((track) => {
                      const active = activeTrack?.id === track.id;
                      return (
                        <button
                          key={track.id}
                          type="button"
                          onClick={() => playTrack(track, recentTracks)}
                          className="group w-36 sm:w-auto shrink-0 snap-start text-start"
                        >
                          <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-zinc-900 border border-white/[0.06]">
                            <CoverArt
                              src={track.coverImage}
                              variant={track.coverVariant}
                              accentColor={track.accentColor}
                              alt={track.title}
                              isPlaying={active && isPlaying}
                              className="h-full w-full transition-transform duration-300 group-hover:scale-105"
                            />
                            <div
                              className={`absolute bottom-2 ${
                                isRtl ? 'left-2' : 'right-2'
                              } flex h-9 w-9 items-center justify-center rounded-full bg-black/75 backdrop-blur-md text-white opacity-95 group-hover:bg-[#ff0033] transition-colors`}
                            >
                              {active && isPlaying ? (
                                <Pause className="h-4 w-4 fill-current" />
                              ) : (
                                <Play className="h-4 w-4 fill-current translate-x-0.5" />
                              )}
                            </div>
                          </div>
                          <div className="mt-2 truncate text-sm font-semibold text-white">
                            {track.title}
                          </div>
                          <div className="truncate text-xs text-zinc-400">
                            {track.artist}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* 6. Quick Picks */}
              <section aria-labelledby="quick-picks-heading">
                <div className="flex items-center justify-between mb-3.5">
                  <div>
                    <h2
                      id="quick-picks-heading"
                      className="text-xl sm:text-2xl font-bold text-white"
                    >
                      {t.quickPicks}
                    </h2>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      {t.instantPlaySub}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      activeHomeTracks.length > 0 &&
                      playTrack(activeHomeTracks[0], activeHomeTracks)
                    }
                    className="min-h-[38px] px-3.5 rounded-xl bg-white text-zinc-950 text-xs font-bold hover:bg-zinc-200 transition-colors whitespace-nowrap"
                  >
                    {t.playList}
                  </button>
                </div>

                {isHomeLoading && homeFeed.trendingArabic.length === 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                    {Array.from({ length: 6 }).map((_, i) => (
                      <div
                        key={i}
                        className="h-16 rounded-xl bg-white/[0.06] animate-pulse"
                      />
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-x-5 gap-y-1">
                    {activeHomeTracks.slice(0, 12).map((track) => (
                      <TrackRow
                        key={track.id}
                        track={track}
                        isActive={activeTrack?.id === track.id}
                        isPlaying={isPlaying}
                        isLiked={likedIds.has(track.id)}
                        isDownloaded={downloadedTrackIds.has(track.id)}
                        onPlay={(tr) => playTrack(tr, activeHomeTracks)}
                        onToggleLike={handleToggleLike}
                        onOpenMenu={setMenuTrack}
                        onInspectArtist={(item) =>
                          void inspectArtistChannel({
                            videoId: item.youtubeId,
                            artist: item.artist,
                          })
                        }
                      />
                    ))}
                  </div>
                )}
              </section>

              {/* 7. Curated YouTube Playlists */}
              <section aria-labelledby="mixes-heading">
                <div className="mb-3.5">
                  <h2
                    id="mixes-heading"
                    className="text-xl sm:text-2xl font-bold text-white"
                  >
                    {t.curatedMixes}
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    {t.curatedMixesSub}
                  </p>
                </div>

                <div className="flex gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory sm:grid sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 sm:overflow-visible">
                  {allPlaylists.map((pl) => (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => setSelectedPlaylist(pl)}
                      className="group w-56 sm:w-auto shrink-0 snap-start rounded-2xl bg-[#121216] border border-white/[0.07] p-3 text-start hover:bg-[#18181e] transition-colors"
                    >
                      <div className="relative aspect-square w-full rounded-xl overflow-hidden">
                        <CoverArt
                          src={pl.coverImage}
                          variant={pl.coverVariant || 'waves'}
                          accentColor={pl.accentColor}
                          alt={pl.title}
                          className="h-full w-full transition-transform duration-300 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
                        <div className="absolute bottom-2.5 right-3 left-3 flex items-end justify-between gap-2">
                          <span className="text-xs font-medium text-zinc-200 tabular-nums">
                            {t.tracksCount(pl.trackIds.length)}
                          </span>
                          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-zinc-950 shadow-lg">
                            <Play className="h-4 w-4 fill-current translate-x-0.5" />
                          </span>
                        </div>
                      </div>
                      <h3 className="mt-3 truncate text-sm font-bold text-white">
                        {pl.title}
                      </h3>
                      <p className="mt-0.5 line-clamp-2 text-xs text-zinc-400">
                        {pl.description}
                      </p>
                    </button>
                  ))}
                </div>
              </section>
            </>
          )}

          {/* ==================== EXPLORE TAB ==================== */}
          {activeTab === 'explore' && (
            <div className="space-y-6">
              {/* Direct Singer / Artist Channel Inspector Box */}
              <section className="rounded-2xl bg-[#111116] border border-white/[0.08] p-4 sm:p-5 space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ff0033]/15 text-[#ff0033] shrink-0">
                    <Tv2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base sm:text-lg font-bold text-white">
                      {t.inspectChannel}
                    </h2>
                    <p className="text-xs text-zinc-400">
                      {t.channelSearchHint}
                    </p>
                  </div>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const q = channelInspectInput.trim();
                    if (!q) return;
                    void inspectArtistChannel({ artist: q });
                  }}
                  className="flex flex-col sm:flex-row gap-2.5"
                >
                  <input
                    type="text"
                    value={channelInspectInput}
                    onChange={(e) => setChannelInspectInput(e.target.value)}
                    placeholder={t.channelInspectPlaceholder}
                    className="min-h-[44px] flex-1 rounded-xl bg-white/[0.07] border border-white/10 px-4 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#ff0033]"
                  />
                  <button
                    type="submit"
                    className="min-h-[44px] px-5 rounded-xl bg-[#ff0033] hover:bg-[#e6002e] text-xs sm:text-sm font-bold text-white flex items-center justify-center gap-2 transition-colors shrink-0"
                  >
                    <Tv2 className="h-4 w-4" />
                    <span>{t.channelInspectBtn}</span>
                  </button>
                </form>
              </section>

              <section>
                <h2 className="text-xl font-bold text-white mb-1">
                  {t.exploreHeading}
                </h2>
                <p className="text-xs text-zinc-400 mb-4">{t.exploreSub}</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  {QUICK_DISCOVERY_QUERIES.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => void executeCombinedSearch(item.query)}
                      className="min-h-[60px] rounded-2xl px-4 py-3 text-start bg-[#121216] border border-white/[0.08] text-sm font-bold text-zinc-100 hover:bg-[#1a1a22] hover:border-white/20 transition-colors"
                    >
                      {lang === 'ar' ? item.labelAr : item.label}
                    </button>
                  ))}
                </div>
              </section>

              {homeFeed.globalHits.length > 0 && (
                <section>
                  <h2 className="text-xl font-bold text-white mb-3">
                    {t.globalCharts}
                  </h2>
                  <div className="rounded-2xl bg-[#111115] border border-white/[0.06] p-2 sm:p-3 grid grid-cols-1 lg:grid-cols-2 gap-x-6">
                    {homeFeed.globalHits.map((track, idx) => (
                      <TrackRow
                        key={track.id}
                        track={track}
                        index={idx}
                        isActive={activeTrack?.id === track.id}
                        isPlaying={isPlaying}
                        isLiked={likedIds.has(track.id)}
                        isDownloaded={downloadedTrackIds.has(track.id)}
                        onPlay={(tr) => playTrack(tr, homeFeed.globalHits)}
                        onToggleLike={handleToggleLike}
                        onOpenMenu={setMenuTrack}
                        onInspectArtist={(item) =>
                          void inspectArtistChannel({
                            videoId: item.youtubeId,
                            artist: item.artist,
                          })
                        }
                      />
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* ==================== LIBRARY & YOUTUBE ACCOUNT TAB ==================== */}
          {activeTab === 'library' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-bold text-white">
                    {t.libraryTitle}
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">{t.librarySub}</p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[44px] px-4 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-xs font-semibold text-white flex items-center gap-2 transition-colors"
                  >
                    <Upload className="h-4 w-4 text-[#ff0033]" />
                    <span>{t.importAudioBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCreatePlaylist((v) => !v)}
                    className="min-h-[44px] px-4 rounded-xl bg-white text-zinc-950 hover:bg-zinc-200 text-xs font-bold flex items-center gap-1.5 transition-colors"
                  >
                    <FolderPlus className="h-4 w-4" />
                    <span>{t.newPlaylistBtn}</span>
                  </button>
                </div>
              </div>

              {showCreatePlaylist && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newPlaylistName.trim()) return;
                    handleCreatePlaylist(newPlaylistName.trim());
                    setNewPlaylistName('');
                    setShowCreatePlaylist(false);
                    setLibrarySubTab('playlists');
                  }}
                  className="rounded-2xl bg-[#121216] border border-white/10 p-4 flex flex-col sm:flex-row gap-3"
                >
                  <input
                    type="text"
                    value={newPlaylistName}
                    onChange={(e) => setNewPlaylistName(e.target.value)}
                    placeholder={t.playlistNamePlaceholder}
                    className="min-h-[44px] flex-1 rounded-xl bg-white/[0.06] border border-white/10 px-3.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/30"
                  />
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="min-h-[44px] px-5 rounded-xl bg-[#ff0033] text-white text-sm font-semibold hover:bg-[#e6002e] transition-colors"
                    >
                      {t.savePlaylist}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCreatePlaylist(false)}
                      className="min-h-[44px] px-4 rounded-xl bg-white/[0.08] text-zinc-300 text-sm hover:bg-white/[0.14]"
                    >
                      {t.cancel}
                    </button>
                  </div>
                </form>
              )}

              <div className="flex items-center gap-2 border-b border-white/[0.08] pb-3 overflow-x-auto no-scrollbar">
                {[
                  {
                    id: 'youtube' as const,
                    label: t.tabYouTubeAccount,
                  },
                  {
                    id: 'liked' as const,
                    label: t.tabLiked(likedTracks.length),
                  },
                  {
                    id: 'downloads' as const,
                    label: t.tabDownloads(downloadedTracks.length),
                  },
                  {
                    id: 'playlists' as const,
                    label: t.tabPlaylists(allPlaylists.length),
                  },
                  {
                    id: 'local' as const,
                    label: t.tabLocal(localTracks.length),
                  },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setLibrarySubTab(tab.id)}
                    className={`min-h-[40px] px-4 rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                      librarySubTab === tab.id
                        ? 'bg-white text-zinc-950'
                        : 'bg-white/[0.06] text-zinc-300 hover:bg-white/[0.12]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* YouTube Account Sub-Tab */}
              {librarySubTab === 'youtube' && (
                <div className="space-y-6">
                  {!hasLinkedYouTubeAccount ? (
                    <div className="rounded-2xl bg-[#121218] border border-white/10 p-6 max-w-xl mx-auto text-center space-y-4">
                      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ff0033]/15 text-[#ff0033]">
                        <UserIcon className="h-7 w-7" />
                      </div>
                      <div className="space-y-1.5">
                        <h3 className="text-lg font-bold text-white">
                          {t.ytConnectCardTitle}
                        </h3>
                        <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                          {firebaseUser
                            ? t.ytSessionExpiredHint
                            : t.ytConnectCardDesc}
                        </p>
                      </div>
                      {authError && (
                        <p className="rounded-xl bg-red-500/15 border border-red-500/30 px-3 py-2 text-xs text-red-200">
                          {authError}
                        </p>
                      )}
                      <div className="flex justify-center pt-1">
                        <GoogleSignInButton
                          onClick={() => void handleGoogleSignIn()}
                          loading={isLoggingIn}
                          label={
                            firebaseUser
                              ? t.googleReconnectLabel
                              : t.googleSignInLabel
                          }
                        />
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* Connected Channel Header */}
                      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#121218] border border-white/10 p-4">
                        <div className="flex items-center gap-3.5 min-w-0">
                          {accountAvatar ? (
                            <img
                              src={accountAvatar}
                              alt={accountName}
                              referrerPolicy="no-referrer"
                              className="h-14 w-14 rounded-full object-cover border border-white/15 shrink-0"
                            />
                          ) : (
                            <div className="h-14 w-14 rounded-full bg-[#ff0033]/20 text-[#ff0033] flex items-center justify-center shrink-0">
                              <UserIcon className="h-6 w-6" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <h3 className="text-base sm:text-lg font-bold text-white truncate">
                              {accountName}
                            </h3>
                            <p className="text-xs text-zinc-400 truncate">
                              {ytChannel?.customUrl || firebaseUser?.email}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              ytAccessToken
                                ? void syncYouTubeAccount(
                                    ytAccessToken,
                                    firebaseUser?.uid
                                  )
                                : void handleGoogleSignIn()
                            }
                            disabled={isSyncingYouTube}
                            className="min-h-[42px] px-3.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-xs font-semibold text-white flex items-center gap-1.5 transition-colors"
                          >
                            <RefreshCw
                              className={`h-4 w-4 ${
                                isSyncingYouTube ? 'animate-spin' : ''
                              }`}
                            />
                            <span>{t.ytRefresh}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setIsAccountModalOpen(true)}
                            className="min-h-[42px] px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-zinc-200 transition-colors"
                          >
                            {t.ytAccountTitle}
                          </button>
                        </div>
                      </div>

                      {isSyncingYouTube && (
                        <div className="flex items-center gap-2.5 text-xs text-zinc-300 px-1">
                          <Loader2 className="h-4 w-4 animate-spin text-[#ff0033]" />
                          <span>{t.ytSyncing}</span>
                        </div>
                      )}

                      {authError && (
                        <div className="rounded-2xl bg-red-500/15 border border-red-500/30 px-4 py-3 text-xs text-red-200 leading-relaxed">
                          {authError}
                        </div>
                      )}

                      {/* My YouTube Playlists */}
                      <section className="space-y-3">
                        <h3 className="text-lg font-bold text-white">
                          {t.ytPlaylistsSectionTitle}
                        </h3>
                        {ytAccountPlaylists.length === 0 ? (
                          <p className="rounded-2xl bg-[#121216] border border-white/[0.06] py-8 text-center text-xs text-zinc-400">
                            {t.ytPlaylistsSectionEmpty}
                          </p>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                            {ytAccountPlaylists.map((pl) => (
                              <button
                                key={pl.id}
                                type="button"
                                onClick={() => void handleOpenAccountPlaylist(pl)}
                                className="flex items-center gap-3.5 rounded-2xl bg-[#121216] border border-white/[0.07] p-3 text-start hover:bg-[#191920] transition-colors"
                              >
                                <CoverArt
                                  src={pl.coverImage}
                                  variant="waves"
                                  accentColor="#ff0033"
                                  alt={pl.title}
                                  className="h-16 w-16 rounded-xl shrink-0"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="truncate text-sm font-bold text-white">
                                    {pl.title}
                                  </div>
                                  <div className="mt-0.5 truncate text-xs text-zinc-400 tabular-nums">
                                    {t.ytAccountPlaylistLabel} ·{' '}
                                    {t.tracksCount(pl.itemCount)}
                                  </div>
                                </div>
                                {loadingYtPlaylistId === pl.id ? (
                                  <Loader2 className="h-4 w-4 animate-spin text-[#ff0033] shrink-0" />
                                ) : (
                                  <ListMusic className="h-4 w-4 text-zinc-500 shrink-0" />
                                )}
                              </button>
                            ))}
                          </div>
                        )}
                      </section>

                      {/* Liked on YouTube */}
                      <section className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-lg font-bold text-white">
                            {t.ytLikedSectionTitle}
                          </h3>
                          {ytLikedTracks.length > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                playTrack(ytLikedTracks[0], ytLikedTracks)
                              }
                              className="min-h-[38px] px-3.5 rounded-xl bg-white text-zinc-950 text-xs font-bold hover:bg-zinc-200 transition-colors"
                            >
                              {t.playAll}
                            </button>
                          )}
                        </div>
                        {ytLikedTracks.length === 0 ? (
                          <p className="rounded-2xl bg-[#121216] border border-white/[0.06] py-8 text-center text-xs text-zinc-400">
                            {t.ytLikedSectionEmpty}
                          </p>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-5 gap-y-1">
                            {ytLikedTracks.map((tr, idx) => (
                              <TrackRow
                                key={tr.id}
                                track={tr}
                                index={idx}
                                isActive={activeTrack?.id === tr.id}
                                isPlaying={isPlaying}
                                isLiked={likedIds.has(tr.id)}
                                isDownloaded={downloadedTrackIds.has(tr.id)}
                                onPlay={(item) => playTrack(item, ytLikedTracks)}
                                onToggleLike={handleToggleLike}
                                onOpenMenu={setMenuTrack}
                                onInspectArtist={(item) =>
                                  void inspectArtistChannel({
                                    videoId: item.youtubeId,
                                    artist: item.artist,
                                  })
                                }
                              />
                            ))}
                          </div>
                        )}
                      </section>

                      {/* Subscribed Channels */}
                      {ytSubscriptions.length > 0 && (
                        <section className="space-y-3">
                          <h3 className="text-lg font-bold text-white">
                            {t.ytSubscriptionsTitle}
                          </h3>
                          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
                            {ytSubscriptions.map((sub) => (
                              <button
                                key={sub.id}
                                type="button"
                                onClick={() =>
                                  void inspectArtistChannel({
                                    channelId: sub.channelId,
                                    artist: sub.title,
                                  })
                                }
                                className="w-28 shrink-0 rounded-2xl bg-[#121216] border border-white/[0.07] p-3 flex flex-col items-center gap-2 text-center hover:bg-[#191920] transition-colors"
                              >
                                {sub.thumbnailUrl ? (
                                  <img
                                    src={sub.thumbnailUrl}
                                    alt={sub.title}
                                    referrerPolicy="no-referrer"
                                    className="h-14 w-14 rounded-full object-cover"
                                  />
                                ) : (
                                  <div className="h-14 w-14 rounded-full bg-white/10 flex items-center justify-center">
                                    <UserIcon className="h-5 w-5 text-zinc-400" />
                                  </div>
                                )}
                                <span className="w-full truncate text-xs font-semibold text-white">
                                  {sub.title}
                                </span>
                              </button>
                            ))}
                          </div>
                        </section>
                      )}
                    </>
                  )}
                </div>
              )}

              {librarySubTab === 'liked' && (
                <div>
                  {likedTracks.length === 0 ? (
                    <div className="rounded-2xl bg-[#121216] border border-white/[0.06] py-14 text-center space-y-2">
                      <Heart className="h-8 w-8 mx-auto text-zinc-500" />
                      <p className="text-sm text-zinc-400">{t.emptyLikedHint}</p>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      {likedTracks.map((tr, idx) => (
                        <TrackRow
                          key={tr.id}
                          track={tr}
                          index={idx}
                          isActive={activeTrack?.id === tr.id}
                          isPlaying={isPlaying}
                          isLiked={true}
                          isDownloaded={downloadedTrackIds.has(tr.id)}
                          onPlay={(item) => playTrack(item, likedTracks)}
                          onToggleLike={handleToggleLike}
                          onOpenMenu={setMenuTrack}
                          onInspectArtist={(item) =>
                            void inspectArtistChannel({
                              videoId: item.youtubeId,
                              artist: item.artist,
                            })
                          }
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {librarySubTab === 'playlists' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {allPlaylists.map((pl) => (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => setSelectedPlaylist(pl)}
                      className="flex items-center gap-3.5 rounded-2xl bg-[#121216] border border-white/[0.07] p-3 text-start hover:bg-[#191920] transition-colors"
                    >
                      <CoverArt
                        src={pl.coverImage}
                        variant={pl.coverVariant || 'waves'}
                        accentColor={pl.accentColor}
                        alt={pl.title}
                        className="h-16 w-16 rounded-xl shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-sm font-bold text-white">
                          {pl.title}
                        </h3>
                        <p className="mt-0.5 truncate text-xs text-zinc-400">
                          {pl.isSystem
                            ? t.systemPlaylistLabel
                            : t.personalPlaylistLabel}{' '}
                          ·{' '}
                          <span className="tabular-nums">
                            {t.tracksCount(pl.trackIds.length)}
                          </span>
                        </p>
                      </div>
                      <ListMusic className="h-4 w-4 text-zinc-500 shrink-0" />
                    </button>
                  ))}
                </div>
              )}

              {librarySubTab === 'local' && (
                <div>
                  {localTracks.length === 0 ? (
                    <div className="rounded-2xl bg-[#121216] border border-white/[0.06] py-14 px-4 text-center space-y-3">
                      <Upload className="h-8 w-8 mx-auto text-zinc-400" />
                      <p className="text-sm text-zinc-300">{t.emptyLocalHint}</p>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="min-h-[44px] px-5 rounded-xl bg-[#ff0033] text-white text-sm font-semibold hover:bg-[#e6002e] transition-colors"
                      >
                        {t.chooseAudioFiles}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      {localTracks.map((tr, idx) => (
                        <TrackRow
                          key={tr.id}
                          track={tr}
                          index={idx}
                          isActive={activeTrack?.id === tr.id}
                          isPlaying={isPlaying}
                          isLiked={likedIds.has(tr.id)}
                          isDownloaded={downloadedTrackIds.has(tr.id)}
                          onPlay={(item) => playTrack(item, localTracks)}
                          onToggleLike={handleToggleLike}
                          onOpenMenu={setMenuTrack}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {librarySubTab === 'downloads' && (
                <div className="space-y-4">
                  {downloadedTracks.length > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-white/[0.06]">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            playTrack(downloadedTracks[0], downloadedTracks)
                          }
                          className="min-h-[40px] px-4 rounded-xl bg-[#ff0033] text-white text-xs sm:text-sm font-semibold hover:bg-[#e6002e] transition-colors flex items-center gap-2"
                        >
                          <Play className="h-4 w-4 fill-current" />
                          <span>{t.playAll}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const shuffled = [...downloadedTracks].sort(
                              () => Math.random() - 0.5
                            );
                            playTrack(shuffled[0], shuffled);
                          }}
                          className="min-h-[40px] px-3.5 rounded-xl bg-white/[0.08] text-zinc-200 text-xs sm:text-sm font-medium hover:bg-white/[0.14] transition-colors flex items-center gap-2"
                        >
                          <Shuffle className="h-4 w-4" />
                          <span>{t.shuffle}</span>
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleClearAllDownloads()}
                        className="text-xs text-zinc-400 hover:text-red-400 transition-colors py-1.5 px-2.5 rounded-lg hover:bg-white/[0.05]"
                      >
                        {t.deleteAllDownloads}
                      </button>
                    </div>
                  )}

                  {downloadedTracks.length === 0 ? (
                    <div className="rounded-2xl bg-[#121216] border border-white/[0.06] py-14 px-4 text-center space-y-3">
                      <ArrowDownToLine className="h-8 w-8 mx-auto text-emerald-400" />
                      <p className="text-sm text-zinc-300 max-w-md mx-auto">
                        {t.emptyDownloadsHint}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      {downloadedTracks.map((tr, idx) => (
                        <TrackRow
                          key={tr.id}
                          track={tr}
                          index={idx}
                          isActive={activeTrack?.id === tr.id}
                          isPlaying={isPlaying}
                          isLiked={likedIds.has(tr.id)}
                          isDownloaded={true}
                          onPlay={(item) => playTrack(item, downloadedTracks)}
                          onToggleLike={handleToggleLike}
                          onOpenMenu={setMenuTrack}
                          onInspectArtist={(item) =>
                            void inspectArtistChannel({
                              videoId: item.youtubeId,
                              artist: item.artist,
                            })
                          }
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* ==================== DESKTOP BOTTOM PLAYER BAR ==================== */}
      {activeTrack && (
        <div className="hidden lg:flex fixed bottom-0 inset-x-0 z-40 h-[76px] bg-[#0e0e13]/95 backdrop-blur-xl border-t border-white/[0.08] px-6 items-center justify-between gap-6">
          <div
            className="absolute top-0 left-0 right-0 h-[2px] bg-white/10"
            dir="ltr"
          >
            <div
              className="h-full bg-[#ff0033] transition-all duration-150"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <button
            type="button"
            onClick={() => setIsPlayerExpanded(true)}
            className="flex items-center gap-3.5 min-w-0 w-72 text-start group"
          >
            <CoverArt
              src={activeTrack.coverImage}
              variant={activeTrack.coverVariant}
              accentColor={activeTrack.accentColor}
              alt={activeTrack.title}
              isPlaying={isPlaying}
              className="h-12 w-12 rounded-lg shrink-0"
            />
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-white group-hover:underline">
                {activeTrack.title}
              </div>
              <div className="truncate text-xs text-zinc-400">
                {activeTrack.artist} · {activeTrack.plays}
              </div>
            </div>
          </button>

          <div className="flex flex-1 max-w-xl flex-col items-center gap-1.5">
            <div className="flex items-center gap-4" dir="ltr">
              <button
                type="button"
                onClick={() => setShuffle((s) => !s)}
                aria-label={t.shuffle}
                className={`p-1.5 rounded-full transition-colors ${
                  shuffle ? 'text-[#ff0033]' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Shuffle className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handlePrev}
                aria-label={t.prev}
                className="p-1.5 text-zinc-200 hover:text-white"
              >
                <SkipBack className="h-5 w-5 fill-current" />
              </button>
              <button
                type="button"
                onClick={handleTogglePlay}
                aria-label={isPlaying ? t.pause : t.play}
                className="h-10 w-10 flex items-center justify-center rounded-full bg-white text-zinc-950 hover:scale-105 transition-transform"
              >
                {isPlaying ? (
                  <Pause className="h-5 w-5 fill-current" />
                ) : (
                  <Play className="h-5 w-5 fill-current translate-x-0.5" />
                )}
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label={t.next}
                className="p-1.5 text-zinc-200 hover:text-white"
              >
                <SkipForward className="h-5 w-5 fill-current" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setRepeatMode((m) =>
                    m === 'off' ? 'all' : m === 'all' ? 'one' : 'off'
                  )
                }
                aria-label={t.repeat}
                className={`p-1.5 rounded-full transition-colors ${
                  repeatMode !== 'off'
                    ? 'text-[#ff0033]'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {repeatMode === 'one' ? (
                  <Repeat1 className="h-4 w-4" />
                ) : (
                  <Repeat className="h-4 w-4" />
                )}
              </button>
            </div>

            <div className="flex w-full items-center gap-2.5" dir="ltr">
              <span className="text-[11px] text-zinc-400 font-mono-tabular w-9 text-right">
                {formatDuration(currentTime)}
              </span>
              <input
                type="range"
                min={0}
                max={duration || 100}
                step={0.5}
                value={currentTime}
                onChange={(e) => handleSeek(Number(e.target.value))}
                aria-label={t.play}
                className="nagham-range flex-1"
                style={{
                  background: `linear-gradient(to right, #ff0033 ${progressPct}%, rgba(255,255,255,0.18) ${progressPct}%)`,
                  height: '3px',
                  borderRadius: '9999px',
                }}
              />
              <span className="text-[11px] text-zinc-400 font-mono-tabular w-9">
                {formatDuration(duration)}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 w-72">
            <button
              type="button"
              onClick={() => handleToggleLike(activeTrack.id)}
              aria-label={t.like}
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full transition-colors ${
                likedIds.has(activeTrack.id)
                  ? 'text-[#ff0033]'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Heart
                className="h-4 w-4"
                fill={likedIds.has(activeTrack.id) ? 'currentColor' : 'none'}
              />
            </button>

            <div className="flex items-center gap-2 w-28" dir="ltr">
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={t.mute}
                className="text-zinc-400 hover:text-white"
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="h-4 w-4" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={isMuted ? 0 : volume}
                onChange={(e) => handleVolumeChange(Number(e.target.value))}
                aria-label={t.songVolume}
                className="nagham-range flex-1"
                style={{
                  background: `linear-gradient(to right, #ffffff ${(isMuted ? 0 : volume) * 100}%, rgba(255,255,255,0.2) ${(isMuted ? 0 : volume) * 100}%)`,
                  height: '3px',
                  borderRadius: '9999px',
                }}
              />
            </div>

            <button
              type="button"
              onClick={() => setIsPlayerExpanded(true)}
              className="px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-xs font-medium text-white whitespace-nowrap"
            >
              {t.fullScreen}
            </button>
          </div>
        </div>
      )}

      {/* ==================== MOBILE BOTTOM DOCK ==================== */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 pb-safe bg-[#09090d]/95 backdrop-blur-xl border-t border-white/[0.08]">
        {activeTrack && (
          <div className="relative flex items-center justify-between gap-2 px-3 h-14 border-b border-white/[0.06]">
            <div
              className="absolute top-0 left-0 right-0 h-[2px] bg-white/10"
              dir="ltr"
            >
              <div
                className="h-full bg-[#ff0033]"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <button
              type="button"
              onClick={() => setIsPlayerExpanded(true)}
              className="flex min-w-0 flex-1 items-center gap-2.5 text-start h-full"
            >
              <CoverArt
                src={activeTrack.coverImage}
                variant={activeTrack.coverVariant}
                accentColor={activeTrack.accentColor}
                alt={activeTrack.title}
                isPlaying={isPlaying}
                className="h-10 w-10 rounded-lg shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-bold text-white">
                  {activeTrack.title}
                </div>
                <div className="truncate text-[11px] text-zinc-400">
                  {activeTrack.artist}
                </div>
              </div>
            </button>

            <div className="flex items-center shrink-0">
              <button
                type="button"
                onClick={() => handleToggleLike(activeTrack.id)}
                aria-label={t.like}
                className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full ${
                  likedIds.has(activeTrack.id)
                    ? 'text-[#ff0033]'
                    : 'text-zinc-300'
                }`}
              >
                <Heart
                  className="h-4 w-4"
                  fill={likedIds.has(activeTrack.id) ? 'currentColor' : 'none'}
                />
              </button>
              <button
                type="button"
                onClick={handleTogglePlay}
                aria-label={isPlaying ? t.pause : t.play}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-white"
              >
                {isPlaying ? (
                  <Pause className="h-5 w-5 fill-current" />
                ) : (
                  <Play className="h-5 w-5 fill-current translate-x-0.5" />
                )}
              </button>
            </div>
          </div>
        )}

        <nav
          className="grid grid-cols-3 items-center h-14"
          aria-label={t.navHome}
        >
          {[
            { id: 'home' as ActiveTab, label: t.navHome, icon: Home },
            { id: 'explore' as ActiveTab, label: t.navExplore, icon: Compass },
            { id: 'library' as ActiveTab, label: t.navLibrary, icon: Library },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active ? 'text-white' : 'text-zinc-400'
                }`}
              >
                <Icon
                  className={`h-5 w-5 ${active ? 'text-[#ff0033]' : ''}`}
                  strokeWidth={active ? 2.4 : 1.8}
                />
                <span className="text-[11px] font-medium tracking-tight">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* ==================== FULL-SCREEN NOW PLAYING SHEET ==================== */}
      {activeTrack && (
        <NowPlayingSheet
          track={activeTrack}
          isOpen={isPlayerExpanded}
          isPlaying={isPlaying}
          currentTime={currentTime}
          duration={duration}
          volume={volume}
          isMuted={isMuted}
          isLiked={likedIds.has(activeTrack.id)}
          isDownloaded={downloadedTrackIds.has(activeTrack.id)}
          shuffle={shuffle}
          repeatMode={repeatMode}
          queue={queue}
          relatedTracks={relatedTracks}
          sleepMinutesLeft={sleepMinutesLeft}
          stageMode={stageMode}
          onStageModeChange={setStageMode}
          onVideoSlotRect={setVideoSlotRect}
          onClose={() => setIsPlayerExpanded(false)}
          onTogglePlay={handleTogglePlay}
          onNext={handleNext}
          onPrev={handlePrev}
          onSeek={handleSeek}
          onVolumeChange={handleVolumeChange}
          onToggleMute={handleToggleMute}
          onToggleLike={handleToggleLike}
          onToggleDownload={handleToggleDownload}
          onToggleShuffle={() => setShuffle((s) => !s)}
          onCycleRepeat={() =>
            setRepeatMode((m) =>
              m === 'off' ? 'all' : m === 'all' ? 'one' : 'off'
            )
          }
          onSelectTrack={(tr) => playTrack(tr)}
          onOpenPlaylistPicker={(tr) => setPickerTrack(tr)}
          onSetSleepTimer={(m) => {
            setSleepMinutesLeft(m);
            showToast(m === null ? t.sleepCanceledToast : t.sleepSetToast(m));
          }}
          onShareTrack={handleShareTrack}
          onInspectChannel={(tr) =>
            void inspectArtistChannel({
              videoId: tr.youtubeId,
              artist: tr.artist,
            })
          }
        />
      )}

      {/* ==================== ACTION MODALS & YOUTUBE ACCOUNT ==================== */}
      <YouTubeAccountModal
        isOpen={isAccountModalOpen}
        onClose={() => setIsAccountModalOpen(false)}
        firebaseUser={firebaseUser}
        hasToken={Boolean(ytAccessToken)}
        channel={ytChannel}
        noChannelFound={noChannelFound}
        isLoggingIn={isLoggingIn}
        isSyncing={isSyncingYouTube}
        authError={authError}
        likedCount={ytLikedTracks.length}
        playlistsCount={ytAccountPlaylists.length}
        subscriptionsCount={ytSubscriptions.length}
        onSignIn={() => void handleGoogleSignIn()}
        onSignOut={() => void handleSignOut()}
        onRefresh={() =>
          ytAccessToken && void syncYouTubeAccount(ytAccessToken)
        }
        onOpenAccountLibrary={() => {
          setActiveTab('library');
          setLibrarySubTab('youtube');
        }}
      />

      <TrackActionSheet
        track={menuTrack}
        isLiked={menuTrack ? likedIds.has(menuTrack.id) : false}
        isDownloaded={menuTrack ? downloadedTrackIds.has(menuTrack.id) : false}
        onClose={() => setMenuTrack(null)}
        onPlayNext={handlePlayNext}
        onAddToQueue={handleAddToQueue}
        onStartRadio={(tr) => void handleStartRadio(tr)}
        onToggleLike={handleToggleLike}
        onToggleDownload={handleToggleDownload}
        onOpenPlaylistPicker={(tr) => setPickerTrack(tr)}
        onShare={handleShareTrack}
        onInspectChannel={(tr) =>
          void inspectArtistChannel({
            videoId: tr.youtubeId,
            artist: tr.artist,
          })
        }
      />

      <PlaylistPickerModal
        track={pickerTrack}
        playlists={allPlaylists}
        onClose={() => setPickerTrack(null)}
        onAddToPlaylist={handleAddToPlaylist}
        onCreatePlaylist={handleCreatePlaylist}
      />

      <PlaylistDetailModal
        playlist={selectedPlaylist}
        allTracks={allSavedTrackList}
        activeTrackId={activeTrack?.id || null}
        isPlaying={isPlaying}
        likedTrackIds={likedIds}
        downloadedTrackIds={downloadedTrackIds}
        onClose={() => setSelectedPlaylist(null)}
        onPlayList={(plTracks, doShuffle) => {
          if (plTracks.length === 0) return;
          const ordered = doShuffle
            ? [...plTracks].sort(() => Math.random() - 0.5)
            : plTracks;
          setShuffle(Boolean(doShuffle));
          playTrack(ordered[0], ordered);
        }}
        onPlayTrack={(tr) => playTrack(tr)}
        onToggleLike={handleToggleLike}
        onOpenTrackMenu={setMenuTrack}
        onDeletePlaylist={handleDeletePlaylist}
        onInspectArtist={(tr) =>
          void inspectArtistChannel({
            videoId: tr.youtubeId,
            artist: tr.artist,
          })
        }
      />

      <ArtistChannelModal
        isOpen={isChannelModalOpen}
        isLoading={isInspectingChannel}
        error={channelInspectError}
        data={inspectedChannel}
        activeTrackId={activeTrack?.id || null}
        isPlaying={isPlaying}
        likedTrackIds={likedIds}
        downloadedTrackIds={downloadedTrackIds}
        onClose={() => setIsChannelModalOpen(false)}
        onPlayTrack={(tr, list) => playTrack(tr, list)}
        onToggleLike={handleToggleLike}
        onOpenMenu={setMenuTrack}
        onSearchMore={(artistName) => void executeCombinedSearch(artistName)}
      />

      {/* Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-32 lg:bottom-24 left-1/2 -translate-x-1/2 z-50 rounded-xl bg-white text-zinc-950 px-4 py-2.5 text-xs font-semibold shadow-2xl whitespace-nowrap max-w-[90vw] truncate"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
