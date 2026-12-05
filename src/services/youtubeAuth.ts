import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { Track } from '../types/music';

export const SCOPES = ['https://www.googleapis.com/auth/youtube.readonly'];
const ACCOUNT_SNAPSHOT_PREFIX = 'nagham_yt_account_snapshot_v1_';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
SCOPES.forEach((scope) => provider.addScope(scope));
provider.setCustomParameters({
  prompt: 'consent select_account',
  include_granted_scopes: 'true',
});

// Flag to indicate if we are in the middle of a sign-in flow.
let isSigningIn = false;
// Cache the access token strictly in memory (never localStorage/sessionStorage).
let cachedAccessToken: string | null = null;

export class YouTubeAuthExpiredError extends Error {
  constructor(message = 'انتهت صلاحية جلسة يوتيوب، يرجى تسجيل الدخول مجدداً') {
    super(message);
    this.name = 'YouTubeAuthExpiredError';
  }
}

export class YouTubeApiError extends Error {
  status: number;
  reason: string;
  constructor(status: number, reason: string, message: string) {
    super(message);
    this.name = 'YouTubeApiError';
    this.status = status;
    this.reason = reason;
  }
}

export interface YouTubeChannelProfile {
  id: string;
  title: string;
  description: string;
  customUrl?: string;
  thumbnailUrl?: string;
  subscriberCount?: string;
  videoCount?: string;
}

export interface YouTubeAccountPlaylist {
  id: string;
  title: string;
  description: string;
  itemCount: number;
  coverImage?: string;
  privacyStatus?: string;
}

export interface YouTubeSubscription {
  id: string;
  channelId: string;
  title: string;
  thumbnailUrl?: string;
}

export interface YouTubeAccountSnapshot {
  channel: YouTubeChannelProfile | null;
  playlists: YouTubeAccountPlaylist[];
  likedTracks: Track[];
  subscriptions: YouTubeSubscription[];
}

export function saveAccountDisplaySnapshot(
  uid: string,
  snapshot: YouTubeAccountSnapshot
) {
  try {
    localStorage.setItem(
      `${ACCOUNT_SNAPSHOT_PREFIX}${uid}`,
      JSON.stringify(snapshot)
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function loadAccountDisplaySnapshot(
  uid: string
): YouTubeAccountSnapshot | null {
  try {
    const raw = localStorage.getItem(`${ACCOUNT_SNAPSHOT_PREFIX}${uid}`);
    if (!raw) return null;
    return JSON.parse(raw) as YouTubeAccountSnapshot;
  } catch {
    return null;
  }
}

export function clearAccountDisplaySnapshot(uid?: string) {
  try {
    if (uid) {
      localStorage.removeItem(`${ACCOUNT_SNAPSHOT_PREFIX}${uid}`);
    }
  } catch {
    // Ignore
  }
}

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: (persistedUser: User | null) => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        if (onAuthFailure) onAuthFailure(user);
      }
    } else {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure(null);
    }
  });
};

export const checkRedirectSignIn = async (): Promise<{
  user: User;
  accessToken: string;
} | null> => {
  try {
    const result = await getRedirectResult(auth);
    if (!result) return null;
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) return null;
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch {
    return null;
  }
};

export const googleSignIn = async (): Promise<{
  user: User;
  accessToken: string;
} | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('تعذر الحصول على تصريح الوصول لحساب يوتيوب');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    const isTopLevel =
      typeof window !== 'undefined' && window.self === window.top;
    if (
      isTopLevel &&
      (code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment')
    ) {
      await signInWithRedirect(auth, provider);
      return null;
    }
    throw err;
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

export const clearAccessToken = () => {
  cachedAccessToken = null;
};

export const logout = async () => {
  const uid = auth.currentUser?.uid;
  await auth.signOut();
  cachedAccessToken = null;
  clearAccountDisplaySnapshot(uid);
};

const VALID_YT_ID = /^[a-zA-Z0-9_-]{11}$/;

export function parseIsoDurationToSeconds(iso?: string): number {
  if (!iso) return 210;
  const match = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!match) return 210;
  const hours = Number(match[1] || 0);
  const mins = Number(match[2] || 0);
  const secs = Number(match[3] || 0);
  const total = hours * 3600 + mins * 60 + secs;
  return total > 0 ? total : 210;
}

function formatCompactCount(raw?: string): string {
  const num = Number(raw || 0);
  if (!Number.isFinite(num) || num <= 0) return 'يوتيوب';
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return String(num);
}

const ACCENT_PALETTE = [
  '#ff0033',
  '#e11d48',
  '#d97706',
  '#0284c7',
  '#0d9488',
  '#7c3aed',
];

function pickAccent(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return ACCENT_PALETTE[Math.abs(hash) % ACCENT_PALETTE.length];
}

async function ytApiFetch<T>(url: string, accessToken: string): Promise<T> {
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (res.status === 401) {
    cachedAccessToken = null;
    throw new YouTubeAuthExpiredError();
  }

  if (!res.ok) {
    let reason = '';
    let message = '';
    try {
      const errBody = await res.json();
      reason =
        errBody?.error?.errors?.[0]?.reason ||
        errBody?.error?.status ||
        '';
      message = errBody?.error?.message || '';
    } catch {
      // Ignore JSON error
    }
    throw new YouTubeApiError(
      res.status,
      reason,
      message || reason || `YouTube API error (${res.status})`
    );
  }

  return (await res.json()) as T;
}

export async function fetchMyYouTubeChannel(
  accessToken: string
): Promise<YouTubeChannelProfile | null> {
  const data = await ytApiFetch<{
    items?: Array<{
      id: string;
      snippet?: {
        title?: string;
        description?: string;
        customUrl?: string;
        thumbnails?: {
          high?: { url?: string };
          medium?: { url?: string };
          default?: { url?: string };
        };
      };
      statistics?: {
        subscriberCount?: string;
        videoCount?: string;
      };
    }>;
  }>(
    'https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true',
    accessToken
  );

  const ch = data.items?.[0];
  if (!ch) return null;

  return {
    id: ch.id,
    title: ch.snippet?.title || 'قناتي على يوتيوب',
    description: ch.snippet?.description || '',
    customUrl: ch.snippet?.customUrl,
    thumbnailUrl:
      ch.snippet?.thumbnails?.high?.url ||
      ch.snippet?.thumbnails?.medium?.url ||
      ch.snippet?.thumbnails?.default?.url,
    subscriberCount: ch.statistics?.subscriberCount,
    videoCount: ch.statistics?.videoCount,
  };
}

export async function fetchMyYouTubePlaylists(
  accessToken: string
): Promise<YouTubeAccountPlaylist[]> {
  const data = await ytApiFetch<{
    items?: Array<{
      id: string;
      snippet?: {
        title?: string;
        description?: string;
        thumbnails?: {
          high?: { url?: string };
          medium?: { url?: string };
          default?: { url?: string };
        };
      };
      contentDetails?: { itemCount?: number };
      status?: { privacyStatus?: string };
    }>;
  }>(
    'https://www.googleapis.com/youtube/v3/playlists?part=snippet,contentDetails,status&mine=true&maxResults=25',
    accessToken
  );

  return (data.items || []).map((item) => ({
    id: item.id,
    title: item.snippet?.title || 'قائمة بدون عنوان',
    description:
      item.snippet?.description || 'قائمة تشغيل من حسابك في يوتيوب',
    itemCount: item.contentDetails?.itemCount ?? 0,
    coverImage:
      item.snippet?.thumbnails?.high?.url ||
      item.snippet?.thumbnails?.medium?.url ||
      item.snippet?.thumbnails?.default?.url,
    privacyStatus: item.status?.privacyStatus,
  }));
}

async function fetchVideoMetadataMap(
  accessToken: string,
  videoIds: string[]
): Promise<Record<string, { duration: number; viewCount?: string }>> {
  const validIds = videoIds.filter((id) => VALID_YT_ID.test(id)).slice(0, 50);
  if (validIds.length === 0) return {};

  try {
    const data = await ytApiFetch<{
      items?: Array<{
        id: string;
        contentDetails?: { duration?: string };
        statistics?: { viewCount?: string };
      }>;
    }>(
      `https://www.googleapis.com/youtube/v3/videos?part=contentDetails,statistics&id=${encodeURIComponent(
        validIds.join(',')
      )}`,
      accessToken
    );

    const map: Record<string, { duration: number; viewCount?: string }> = {};
    for (const item of data.items || []) {
      map[item.id] = {
        duration: parseIsoDurationToSeconds(item.contentDetails?.duration),
        viewCount: item.statistics?.viewCount,
      };
    }
    return map;
  } catch {
    return {};
  }
}

export async function fetchMyPlaylistTracks(
  accessToken: string,
  playlistId: string
): Promise<Track[]> {
  const data = await ytApiFetch<{
    items?: Array<{
      snippet?: {
        title?: string;
        videoOwnerChannelTitle?: string;
        channelTitle?: string;
        resourceId?: { videoId?: string };
        thumbnails?: {
          high?: { url?: string };
          medium?: { url?: string };
          default?: { url?: string };
        };
      };
      contentDetails?: { videoId?: string };
    }>;
  }>(
    `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,contentDetails&playlistId=${encodeURIComponent(
      playlistId
    )}&maxResults=25`,
    accessToken
  );

  const rawItems = (data.items || []).filter((item) => {
    const vid =
      item.contentDetails?.videoId || item.snippet?.resourceId?.videoId;
    const title = item.snippet?.title || '';
    return (
      vid &&
      VALID_YT_ID.test(vid) &&
      title !== 'Private video' &&
      title !== 'Deleted video'
    );
  });

  const videoIds = rawItems.map(
    (item) =>
      (item.contentDetails?.videoId || item.snippet?.resourceId?.videoId)!
  );
  const metaMap = await fetchVideoMetadataMap(accessToken, videoIds);

  return rawItems.map((item) => {
    const vid =
      (item.contentDetails?.videoId || item.snippet?.resourceId?.videoId)!;
    const meta = metaMap[vid];
    const artist = (
      item.snippet?.videoOwnerChannelTitle ||
      item.snippet?.channelTitle ||
      'YouTube'
    ).replace(/\s*-\s*Topic$/i, '');

    return {
      id: `yt-${vid}`,
      source: 'youtube',
      platform: 'youtube',
      youtubeId: vid,
      title: item.snippet?.title || 'مقطع يوتيوب',
      artist,
      album: 'قائمة حسابي',
      duration: meta?.duration ?? 210,
      plays: meta?.viewCount
        ? `${formatCompactCount(meta.viewCount)} مشاهدة`
        : 'من قائمتك',
      mood: 'night',
      genre: 'قائمتك في يوتيوب',
      accentColor: pickAccent(vid),
      coverImage:
        item.snippet?.thumbnails?.high?.url ||
        item.snippet?.thumbnails?.medium?.url ||
        `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
      coverVariant: 'waves',
    };
  });
}

export async function fetchMyLikedVideos(
  accessToken: string
): Promise<Track[]> {
  const data = await ytApiFetch<{
    items?: Array<{
      id: string;
      snippet?: {
        title?: string;
        channelTitle?: string;
        thumbnails?: {
          high?: { url?: string };
          medium?: { url?: string };
          default?: { url?: string };
        };
      };
      contentDetails?: { duration?: string };
      statistics?: { viewCount?: string };
    }>;
  }>(
    'https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,statistics&myRating=like&maxResults=25',
    accessToken
  );

  return (data.items || [])
    .filter((item) => VALID_YT_ID.test(item.id))
    .map((item) => ({
      id: `yt-${item.id}`,
      source: 'youtube',
      platform: 'youtube',
      youtubeId: item.id,
      title: item.snippet?.title || 'مقطع معجب به',
      artist: (item.snippet?.channelTitle || 'YouTube').replace(
        /\s*-\s*Topic$/i,
        ''
      ),
      album: 'إعجابات يوتيوب',
      duration: parseIsoDurationToSeconds(item.contentDetails?.duration),
      plays: item.statistics?.viewCount
        ? `${formatCompactCount(item.statistics.viewCount)} مشاهدة`
        : 'أعجبك على يوتيوب',
      mood: 'night',
      genre: 'مفضلتي على يوتيوب',
      accentColor: pickAccent(item.id),
      coverImage:
        item.snippet?.thumbnails?.high?.url ||
        item.snippet?.thumbnails?.medium?.url ||
        `https://i.ytimg.com/vi/${item.id}/hqdefault.jpg`,
      coverVariant: 'vinyl',
    }));
}

export async function fetchMySubscriptions(
  accessToken: string
): Promise<YouTubeSubscription[]> {
  const data = await ytApiFetch<{
    items?: Array<{
      id: string;
      snippet?: {
        title?: string;
        resourceId?: { channelId?: string };
        thumbnails?: {
          high?: { url?: string };
          medium?: { url?: string };
          default?: { url?: string };
        };
      };
    }>;
  }>(
    'https://www.googleapis.com/youtube/v3/subscriptions?part=snippet&mine=true&maxResults=20',
    accessToken
  );

  return (data.items || [])
    .filter((item) => Boolean(item.snippet?.resourceId?.channelId))
    .map((item) => ({
      id: item.id,
      channelId: item.snippet!.resourceId!.channelId!,
      title: item.snippet?.title || 'قناة يوتيوب',
      thumbnailUrl:
        item.snippet?.thumbnails?.high?.url ||
        item.snippet?.thumbnails?.medium?.url ||
        item.snippet?.thumbnails?.default?.url,
    }));
}
