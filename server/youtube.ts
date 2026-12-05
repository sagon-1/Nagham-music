import type { MoodCategory, Track } from '../src/types/music.ts';

interface CacheEntry<T> {
  expiresAt: number;
  data: T;
}

const CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_CACHE_SIZE = 200;
const cache = new Map<string, CacheEntry<unknown>>();

const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

const ALLOWED_THUMB_HOSTS = new Set([
  'i.ytimg.com',
  'i9.ytimg.com',
  'yt3.googleusercontent.com',
  'yt3.ggpht.com',
  'lh3.googleusercontent.com',
]);

function getCached<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.data as T;
}

function setCached<T>(key: string, data: T): void {
  if (cache.size >= MAX_CACHE_SIZE) {
    const firstKey = cache.keys().next().value;
    if (firstKey) cache.delete(firstKey);
  }
  cache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, data });
}

export function isValidYouTubeId(id: string): boolean {
  return YOUTUBE_ID_REGEX.test(id);
}

function sanitizeThumbnailUrl(rawUrl: string | undefined, videoId: string): string {
  const fallback = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  if (!rawUrl) return fallback;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' || !ALLOWED_THUMB_HOSTS.has(parsed.hostname)) {
      return fallback;
    }
    // Upgrade small YTM square thumbnails (w120-h120) to crisp 544px square
    return rawUrl.replace(/=w\d+-h\d+-/g, '=w544-h544-');
  } catch {
    return fallback;
  }
}

function parseDurationText(text: string): number {
  const parts = text
    .trim()
    .split(':')
    .map((p) => Number.parseInt(p, 10));
  if (parts.some((n) => Number.isNaN(n))) return 210;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 210;
}

function extractYtInitialData(html: string): Record<string, unknown> | null {
  const markers = ['var ytInitialData = ', 'window["ytInitialData"] = '];
  for (const marker of markers) {
    const startIdx = html.indexOf(marker);
    if (startIdx === -1) continue;
    const jsonStart = startIdx + marker.length;
    const endIdx = html.indexOf(';</script>', jsonStart);
    if (endIdx === -1) continue;
    const jsonStr = html.slice(jsonStart, endIdx);
    try {
      return JSON.parse(jsonStr) as Record<string, unknown>;
    } catch {
      continue;
    }
  }
  return null;
}

const ACCENT_PALETTE = [
  '#ff0033',
  '#e11d48',
  '#d97706',
  '#0284c7',
  '#9333ea',
  '#0d9488',
  '#ca8a04',
];

function pickAccent(videoId: string): string {
  let sum = 0;
  for (let i = 0; i < videoId.length; i++) {
    sum += videoId.charCodeAt(i);
  }
  return ACCENT_PALETTE[sum % ACCENT_PALETTE.length];
}

function mapVideoRendererToTrack(
  v: Record<string, unknown>,
  mood: Exclude<MoodCategory, 'all'>,
  genre: string
): Track | null {
  const videoId = typeof v.videoId === 'string' ? v.videoId : '';
  if (!isValidYouTubeId(videoId)) return null;

  const lengthObj = v.lengthText as { simpleText?: string } | undefined;
  const durText = lengthObj?.simpleText;
  if (!durText) return null;

  const duration = parseDurationText(durText);
  if (duration <= 15) return null;

  const titleRuns =
    (v.title as { runs?: Array<{ text?: string }>; simpleText?: string }) || {};
  const title =
    titleRuns.runs?.map((r) => r.text || '').join('') ||
    titleRuns.simpleText ||
    'مقطع موسيقي';

  const ownerRuns =
    (v.ownerText as { runs?: Array<{ text?: string }> })?.runs ||
    (v.longBylineText as { runs?: Array<{ text?: string }> })?.runs ||
    (v.shortBylineText as { runs?: Array<{ text?: string }> })?.runs;
  const artist = ownerRuns?.[0]?.text?.trim() || 'YouTube';

  const shortView = (v.shortViewCountText as { simpleText?: string })
    ?.simpleText;
  const viewCount = (v.viewCountText as { simpleText?: string })?.simpleText;
  const plays = shortView || viewCount || 'يوتيوب';

  return {
    id: `yt-${videoId}`,
    youtubeId: videoId,
    source: 'youtube',
    platform: 'youtube',
    title: title.trim(),
    artist,
    album: 'YouTube',
    duration,
    plays,
    mood,
    genre,
    accentColor: pickAccent(videoId),
    coverImage: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
  };
}

export async function searchYouTubeMusicTracks(
  query: string,
  limit = 15
): Promise<Track[]> {
  const cleanQuery = query.trim().slice(0, 120);
  if (!cleanQuery) return [];

  const safeLimit = Math.min(Math.max(limit, 1), 25);
  const cacheKey = `ytm:${cleanQuery}:${safeLimit}`;
  const cached = getCached<Track[]>(cacheKey);
  if (cached) return cached;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7500);

  try {
    const res = await fetch('https://music.youtube.com/youtubei/v1/search', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': USER_AGENT,
        Origin: 'https://music.youtube.com',
        Referer: 'https://music.youtube.com/',
      },
      body: JSON.stringify({
        context: {
          client: {
            clientName: 'WEB_REMIX',
            clientVersion: '1.20240724.01.00',
            hl: 'ar',
            gl: 'EG',
          },
        },
        query: cleanQuery,
        params: 'EgWKAQIIAWoKEAMQBBAJEAoQBQ%3D%3D',
      }),
    });

    if (!res.ok) return [];
    const data = (await res.json()) as {
      contents?: {
        tabbedSearchResultsRenderer?: {
          tabs?: Array<{
            tabRenderer?: {
              content?: {
                sectionListRenderer?: {
                  contents?: Array<{
                    musicShelfRenderer?: {
                      contents?: Array<{
                        musicResponsiveListItemRenderer?: Record<
                          string,
                          unknown
                        >;
                      }>;
                    };
                  }>;
                };
              };
            };
          }>;
        };
      };
    };

    const sections =
      data?.contents?.tabbedSearchResultsRenderer?.tabs?.[0]?.tabRenderer
        ?.content?.sectionListRenderer?.contents || [];

    const tracks: Track[] = [];
    const seen = new Set<string>();

    for (const sec of sections) {
      const items = sec?.musicShelfRenderer?.contents || [];
      for (const item of items) {
        const m = item?.musicResponsiveListItemRenderer as
          | {
              playlistItemData?: { videoId?: string };
              overlay?: {
                musicItemThumbnailOverlayRenderer?: {
                  content?: {
                    musicPlayButtonRenderer?: {
                      playNavigationEndpoint?: {
                        watchEndpoint?: { videoId?: string };
                      };
                    };
                  };
                };
              };
              flexColumns?: Array<{
                musicResponsiveListItemFlexColumnRenderer?: {
                  text?: { runs?: Array<{ text?: string }> };
                };
              }>;
              thumbnail?: {
                musicThumbnailRenderer?: {
                  thumbnail?: { thumbnails?: Array<{ url?: string }> };
                };
              };
            }
          | undefined;

        if (!m) continue;

        const videoId =
          m.playlistItemData?.videoId ||
          m.overlay?.musicItemThumbnailOverlayRenderer?.content
            ?.musicPlayButtonRenderer?.playNavigationEndpoint?.watchEndpoint
            ?.videoId ||
          '';

        if (!isValidYouTubeId(videoId) || seen.has(`yt-${videoId}`)) continue;

        const cols = m.flexColumns || [];
        const title =
          cols[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs
            ?.map((r) => r.text || '')
            .join('')
            .trim() || '';
        if (!title) continue;

        const subRuns =
          cols[1]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs?.map(
            (r) => r.text || ''
          ) || [];
        const subText = subRuns.join('').trim();
        const subParts = subText
          .split('•')
          .map((p) => p.trim())
          .filter(Boolean);

        // Extract artist, album, and duration from flex column 2
        let artist = 'YouTube Music';
        let album = 'YouTube Music';
        let duration = 210;

        if (subParts.length > 0) {
          const last = subParts[subParts.length - 1];
          if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(last)) {
            duration = parseDurationText(last);
            const metaParts = subParts.slice(0, -1);
            if (metaParts.length >= 1) artist = metaParts[0];
            if (metaParts.length >= 2) album = metaParts[1];
          } else {
            artist = subParts[0];
          }
        }

        const thumbs =
          m.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails || [];
        const rawThumb = thumbs[thumbs.length - 1]?.url;

        seen.add(`yt-${videoId}`);
        tracks.push({
          id: `yt-${videoId}`,
          youtubeId: videoId,
          source: 'youtube',
          platform: 'ytmusic',
          title,
          artist,
          album,
          duration,
          plays: 'YouTube Music',
          mood: 'energy',
          genre: 'أغنية رسمية',
          accentColor: pickAccent(videoId),
          coverImage: sanitizeThumbnailUrl(rawThumb, videoId),
        });

        if (tracks.length >= safeLimit) break;
      }
      if (tracks.length >= safeLimit) break;
    }

    if (tracks.length > 0) {
      setCached(cacheKey, tracks);
    }
    return tracks;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export async function searchYouTubeTracks(
  query: string,
  options: {
    limit?: number;
    mood?: Exclude<MoodCategory, 'all'>;
    genre?: string;
  } = {}
): Promise<Track[]> {
  const cleanQuery = query.trim().slice(0, 120);
  if (!cleanQuery) return [];

  const limit = Math.min(Math.max(options.limit ?? 18, 1), 30);
  const mood = options.mood ?? 'energy';
  const genre = options.genre ?? 'يوتيوب موسيقى';

  const cacheKey = `search:${cleanQuery}:${limit}:${mood}`;
  const cached = getCached<Track[]>(cacheKey);
  if (cached) return cached;

  const targetUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    cleanQuery
  )}&sp=EgIQAQ%253D%253D`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7500);

  try {
    const res = await fetch(targetUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        'Accept-Language': 'ar,en-US;q=0.9,en;q=0.8',
      },
    });
    if (!res.ok) {
      throw new Error(`YouTube responded with ${res.status}`);
    }
    const html = await res.text();
    const data = extractYtInitialData(html);
    if (!data) return [];

    const contents =
      (
        data as {
          contents?: {
            twoColumnSearchResultsRenderer?: {
              primaryContents?: {
                sectionListRenderer?: {
                  contents?: Array<{
                    itemSectionRenderer?: {
                      contents?: Array<{ videoRenderer?: Record<string, unknown> }>;
                    };
                  }>;
                };
              };
            };
          };
        }
      )?.contents?.twoColumnSearchResultsRenderer?.primaryContents
        ?.sectionListRenderer?.contents || [];

    const tracks: Track[] = [];
    const seen = new Set<string>();

    for (const section of contents) {
      const items = section.itemSectionRenderer?.contents || [];
      for (const item of items) {
        if (!item.videoRenderer) continue;
        const track = mapVideoRendererToTrack(item.videoRenderer, mood, genre);
        if (!track || seen.has(track.id)) continue;
        seen.add(track.id);
        tracks.push(track);
        if (tracks.length >= limit) break;
      }
      if (tracks.length >= limit) break;
    }

    if (tracks.length > 0) {
      setCached(cacheKey, tracks);
    }
    return tracks;
  } finally {
    clearTimeout(timer);
  }
}

export async function searchCombinedYouTubeAndMusic(query: string): Promise<{
  tracks: Track[];
  musicTracks: Track[];
  videoTracks: Track[];
}> {
  const cleanQuery = query.trim().slice(0, 120);
  if (!cleanQuery) {
    return { tracks: [], musicTracks: [], videoTracks: [] };
  }

  const [musicTracks, videoTracks] = await Promise.all([
    searchYouTubeMusicTracks(cleanQuery, 14),
    searchYouTubeTracks(cleanQuery, {
      limit: 14,
      mood: 'energy',
      genre: 'يوتيوب',
    }),
  ]);

  // Interleave Music & Video tracks while deduplicating by id
  const combined: Track[] = [];
  const seen = new Set<string>();
  const maxLen = Math.max(musicTracks.length, videoTracks.length);

  for (let i = 0; i < maxLen; i++) {
    const m = musicTracks[i];
    if (m && !seen.has(m.id)) {
      seen.add(m.id);
      combined.push(m);
    }
    const v = videoTracks[i];
    if (v && !seen.has(v.id)) {
      seen.add(v.id);
      combined.push(v);
    }
  }

  return {
    tracks: combined,
    musicTracks,
    videoTracks,
  };
}

export async function getRelatedYouTubeTracks(
  videoId: string,
  limit = 12
): Promise<Track[]> {
  if (!isValidYouTubeId(videoId)) return [];

  const cacheKey = `related:${videoId}:${limit}`;
  const cached = getCached<Track[]>(cacheKey);
  if (cached) return cached;

  const targetUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(
    videoId
  )}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7500);

  try {
    const res = await fetch(targetUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        'Accept-Language': 'ar,en-US;q=0.9,en;q=0.8',
      },
    });
    if (!res.ok) return [];
    const html = await res.text();
    const data = extractYtInitialData(html);
    if (!data) return [];

    const results =
      (
        data as {
          contents?: {
            twoColumnWatchNextResults?: {
              secondaryResults?: {
                secondaryResults?: {
                  results?: Array<{
                    compactVideoRenderer?: Record<string, unknown>;
                  }>;
                };
              };
            };
          };
        }
      )?.contents?.twoColumnWatchNextResults?.secondaryResults
        ?.secondaryResults?.results || [];

    const tracks: Track[] = [];
    const seen = new Set<string>([`yt-${videoId}`]);

    for (const r of results) {
      if (!r.compactVideoRenderer) continue;
      const track = mapVideoRendererToTrack(
        r.compactVideoRenderer,
        'night',
        'تشغيل تلقائي'
      );
      if (!track || seen.has(track.id)) continue;
      seen.add(track.id);
      tracks.push(track);
      if (tracks.length >= limit) break;
    }

    if (tracks.length > 0) {
      setCached(cacheKey, tracks);
    }
    return tracks;
  } finally {
    clearTimeout(timer);
  }
}

export async function getYouTubeSuggestions(query: string): Promise<string[]> {
  const cleanQuery = query.trim().slice(0, 100);
  if (!cleanQuery) return [];

  const cacheKey = `suggest:${cleanQuery}`;
  const cached = getCached<string[]>(cacheKey);
  if (cached) return cached;

  const targetUrl = `https://suggestqueries.google.com/complete/search?client=firefox&ds=yt&hl=ar&q=${encodeURIComponent(
    cleanQuery
  )}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);

  try {
    const res = await fetch(targetUrl, {
      signal: controller.signal,
      headers: { 'User-Agent': USER_AGENT },
    });
    if (!res.ok) return [];
    const json = (await res.json()) as unknown;
    if (!Array.isArray(json) || !Array.isArray(json[1])) return [];
    const suggestions = (json[1] as unknown[])
      .filter((item): item is string => typeof item === 'string')
      .slice(0, 8);
    setCached(cacheKey, suggestions);
    return suggestions;
  } finally {
    clearTimeout(timer);
  }
}

export async function getYouTubeHomeFeed() {
  const cacheKey = 'home-feed-v2';
  const cached = getCached<{
    trendingArabic: Track[];
    classics: Track[];
    raiAndPop: Track[];
    globalHits: Track[];
    focusBeats: Track[];
  }>(cacheKey);
  if (cached) return cached;

  const [trendingArabic, classics, raiAndPop, globalHits, focusBeats] =
    await Promise.all([
      searchYouTubeTracks('أغاني عربية جديدة مشهورة official audio', {
        limit: 10,
        mood: 'energy',
        genre: 'عربي رائج',
      }),
      searchYouTubeTracks('فيروز أغاني', {
        limit: 8,
        mood: 'night',
        genre: 'طرب وكلاسيك',
      }),
      searchYouTubeTracks('أغاني راي وبوب عربي 2025 official', {
        limit: 8,
        mood: 'workout',
        genre: 'راي وبوب',
      }),
      searchYouTubeTracks('top global music hits official audio', {
        limit: 8,
        mood: 'energy',
        genre: 'توب عالمي',
      }),
      searchYouTubeTracks('lofi hip hop chill study beats music', {
        limit: 8,
        mood: 'focus',
        genre: 'تركيز ولو-فاي',
      }),
    ]);

  const feed = {
    trendingArabic,
    classics,
    raiAndPop,
    globalHits,
    focusBeats,
  };
  if (
    trendingArabic.length > 0 &&
    classics.length > 0 &&
    raiAndPop.length > 0
  ) {
    setCached(cacheKey, feed);
  }
  return feed;
}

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

const CHANNEL_ID_REGEX = /^UC[a-zA-Z0-9_-]{20,32}$/;

function sanitizeImageHost(rawUrl: string | undefined): string | undefined {
  if (!rawUrl) return undefined;
  try {
    const normalized = rawUrl.startsWith('//') ? `https:${rawUrl}` : rawUrl;
    const parsed = new URL(normalized);
    if (
      parsed.protocol !== 'https:' ||
      !ALLOWED_THUMB_HOSTS.has(parsed.hostname)
    ) {
      return undefined;
    }
    return normalized;
  } catch {
    return undefined;
  }
}

async function resolveChannelFromWatch(videoId: string): Promise<{
  channelId?: string;
  title?: string;
  avatarUrl?: string;
  subscriberCountText?: string;
  isVerified?: boolean;
} | null> {
  if (!isValidYouTubeId(videoId)) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7500);

  try {
    const res = await fetch(
      `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`,
      {
        signal: controller.signal,
        headers: {
          'User-Agent': USER_AGENT,
          'Accept-Language': 'ar,en-US;q=0.9,en;q=0.8',
        },
      }
    );
    if (!res.ok) return null;
    const html = await res.text();
    const data = extractYtInitialData(html);
    if (!data) return null;

    const contents =
      (
        data as {
          contents?: {
            twoColumnWatchNextResults?: {
              results?: {
                results?: {
                  contents?: Array<{
                    videoSecondaryInfoRenderer?: {
                      owner?: {
                        videoOwnerRenderer?: {
                          thumbnail?: { thumbnails?: Array<{ url?: string }> };
                          title?: {
                            runs?: Array<{
                              text?: string;
                              navigationEndpoint?: {
                                browseEndpoint?: { browseId?: string };
                              };
                            }>;
                          };
                          subscriberCountText?: { simpleText?: string };
                          badges?: Array<{
                            metadataBadgeRenderer?: { style?: string };
                          }>;
                        };
                      };
                    };
                  }>;
                };
              };
            };
          };
        }
      )?.contents?.twoColumnWatchNextResults?.results?.results?.contents || [];

    const sec = contents.find((c) => c.videoSecondaryInfoRenderer)
      ?.videoSecondaryInfoRenderer;
    const owner = sec?.owner?.videoOwnerRenderer;
    if (!owner) return null;

    const firstRun = owner.title?.runs?.[0];
    const channelId = firstRun?.navigationEndpoint?.browseEndpoint?.browseId;
    const thumbs = owner.thumbnail?.thumbnails || [];
    const avatarUrl = sanitizeImageHost(thumbs[thumbs.length - 1]?.url);
    const isVerified = Boolean(
      owner.badges?.some(
        (b) =>
          b.metadataBadgeRenderer?.style === 'BADGE_STYLE_TYPE_VERIFIED_ARTIST' ||
          b.metadataBadgeRenderer?.style === 'BADGE_STYLE_TYPE_VERIFIED'
      )
    );

    return {
      channelId,
      title: firstRun?.text?.trim(),
      avatarUrl,
      subscriberCountText: owner.subscriberCountText?.simpleText,
      isVerified,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function searchChannelByQuery(query: string): Promise<{
  channelId?: string;
  title?: string;
  handle?: string;
  subscriberCountText?: string;
  avatarUrl?: string;
  isVerified?: boolean;
} | null> {
  const clean = query.replace(/\s*-\s*Topic$/i, '').trim().slice(0, 100);
  if (!clean) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7500);

  try {
    const res = await fetch(
      `https://www.youtube.com/results?search_query=${encodeURIComponent(
        clean
      )}&sp=EgIQAg%253D%253D`,
      {
        signal: controller.signal,
        headers: {
          'User-Agent': USER_AGENT,
          'Accept-Language': 'ar,en-US;q=0.9,en;q=0.8',
        },
      }
    );
    if (!res.ok) return null;
    const html = await res.text();
    const data = extractYtInitialData(html);
    if (!data) return null;

    const sections =
      (
        data as {
          contents?: {
            twoColumnSearchResultsRenderer?: {
              primaryContents?: {
                sectionListRenderer?: {
                  contents?: Array<{
                    itemSectionRenderer?: {
                      contents?: Array<{
                        channelRenderer?: {
                          channelId?: string;
                          title?: { simpleText?: string };
                          subscriberCountText?: { simpleText?: string };
                          videoCountText?: {
                            simpleText?: string;
                            runs?: Array<{ text?: string }>;
                          };
                          thumbnail?: { thumbnails?: Array<{ url?: string }> };
                          ownerBadges?: Array<{
                            metadataBadgeRenderer?: { style?: string };
                          }>;
                        };
                      }>;
                    };
                  }>;
                };
              };
            };
          };
        }
      )?.contents?.twoColumnSearchResultsRenderer?.primaryContents
        ?.sectionListRenderer?.contents || [];

    for (const sec of sections) {
      for (const item of sec.itemSectionRenderer?.contents || []) {
        const ch = item.channelRenderer;
        if (ch?.channelId) {
          const thumbs = ch.thumbnail?.thumbnails || [];
          const subOrHandle = ch.subscriberCountText?.simpleText;
          const vidOrSub =
            ch.videoCountText?.simpleText ||
            ch.videoCountText?.runs?.map((r) => r.text || '').join('');
          const isHandle = subOrHandle?.startsWith('@');
          return {
            channelId: ch.channelId,
            title: ch.title?.simpleText?.trim(),
            handle: isHandle ? subOrHandle : undefined,
            subscriberCountText: isHandle ? vidOrSub : subOrHandle,
            avatarUrl: sanitizeImageHost(thumbs[thumbs.length - 1]?.url),
            isVerified: Boolean(
              ch.ownerBadges?.some(
                (b) =>
                  b.metadataBadgeRenderer?.style ===
                    'BADGE_STYLE_TYPE_VERIFIED_ARTIST' ||
                  b.metadataBadgeRenderer?.style === 'BADGE_STYLE_TYPE_VERIFIED'
              )
            ),
          };
        }
      }
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function mapLockupToTrack(
  lockup: Record<string, unknown>,
  channelName: string
): Track | null {
  const videoId =
    typeof lockup.contentId === 'string' ? lockup.contentId : '';
  if (!isValidYouTubeId(videoId)) return null;

  const contentImage = lockup.contentImage as
    | {
        thumbnailViewModel?: {
          overlays?: Array<{
            thumbnailBottomOverlayViewModel?: {
              badges?: Array<{
                thumbnailBadgeViewModel?: { text?: string };
              }>;
            };
          }>;
        };
      }
    | undefined;

  const durText =
    contentImage?.thumbnailViewModel?.overlays?.[0]
      ?.thumbnailBottomOverlayViewModel?.badges?.[0]?.thumbnailBadgeViewModel
      ?.text;

  const duration = durText ? parseDurationText(durText) : 210;
  if (duration <= 15) return null;

  const metaVm = (
    lockup.metadata as {
      lockupMetadataViewModel?: {
        title?: { content?: string };
        metadata?: {
          contentMetadataViewModel?: {
            metadataRows?: Array<{
              metadataParts?: Array<{ text?: { content?: string } }>;
            }>;
          };
        };
      };
    }
  )?.lockupMetadataViewModel;

  const title = metaVm?.title?.content?.trim();
  if (!title) return null;

  const firstPart =
    metaVm?.metadata?.contentMetadataViewModel?.metadataRows?.[0]
      ?.metadataParts?.[0]?.text?.content;

  return {
    id: `yt-${videoId}`,
    youtubeId: videoId,
    source: 'youtube',
    platform: 'youtube',
    title,
    artist: channelName,
    album: channelName,
    duration,
    plays: firstPart || 'يوتيوب',
    mood: 'energy',
    genre: 'قناة المغني',
    accentColor: pickAccent(videoId),
    coverImage: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
  };
}

export async function inspectArtistChannel(params: {
  videoId?: string;
  artist?: string;
  channelId?: string;
}): Promise<ArtistChannelInspection | null> {
  const cleanChannelId =
    params.channelId && CHANNEL_ID_REGEX.test(params.channelId)
      ? params.channelId
      : undefined;
  const cleanVideoId =
    params.videoId && isValidYouTubeId(params.videoId)
      ? params.videoId
      : undefined;
  const cleanArtist = params.artist
    ?.replace(/\s*-\s*Topic$/i, '')
    .trim()
    .slice(0, 120);

  const cacheKey = `channel:${cleanChannelId || ''}:${cleanVideoId || ''}:${cleanArtist || ''}`;
  const cached = getCached<ArtistChannelInspection>(cacheKey);
  if (cached) return cached;

  let resolvedId = cleanChannelId;
  let hintTitle = cleanArtist || '';
  let hintAvatar: string | undefined;
  let hintSubscribers: string | undefined;
  let hintHandle: string | undefined;
  let hintVerified = false;

  if (!resolvedId && cleanVideoId) {
    const fromWatch = await resolveChannelFromWatch(cleanVideoId);
    if (fromWatch?.channelId) {
      resolvedId = fromWatch.channelId;
      hintTitle = fromWatch.title || hintTitle;
      hintAvatar = fromWatch.avatarUrl;
      hintSubscribers = fromWatch.subscriberCountText;
      hintVerified = Boolean(fromWatch.isVerified);
    }
  }

  if (!resolvedId && cleanArtist) {
    const fromSearch = await searchChannelByQuery(cleanArtist);
    if (fromSearch?.channelId) {
      resolvedId = fromSearch.channelId;
      hintTitle = fromSearch.title || hintTitle;
      hintAvatar = fromSearch.avatarUrl || hintAvatar;
      hintSubscribers = fromSearch.subscriberCountText || hintSubscribers;
      hintHandle = fromSearch.handle;
      hintVerified = Boolean(fromSearch.isVerified);
    }
  }

  if (!resolvedId) {
    if (!cleanArtist) return null;
    const [officialMusicTracks, tracks] = await Promise.all([
      searchYouTubeMusicTracks(cleanArtist, 14),
      searchYouTubeTracks(`${cleanArtist} official audio`, {
        limit: 14,
        mood: 'energy',
        genre: 'قناة المغني',
      }),
    ]);
    if (officialMusicTracks.length === 0 && tracks.length === 0) return null;
    const fallbackResult: ArtistChannelInspection = {
      channel: {
        channelId: 'search-fallback',
        title: cleanArtist,
        description: '',
        avatarUrl: officialMusicTracks[0]?.coverImage || tracks[0]?.coverImage,
        isVerified: false,
        youtubeUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(cleanArtist)}`,
      },
      tracks,
      officialMusicTracks,
    };
    setCached(cacheKey, fallbackResult);
    return fallbackResult;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  let channelTitle = hintTitle || 'YouTube';
  let handle = hintHandle;
  let description = '';
  let avatarUrl = hintAvatar;
  let bannerUrl: string | undefined;
  let subscriberCountText = hintSubscribers;
  let videoCountText: string | undefined;
  let isVerified = hintVerified;
  const channelTracks: Track[] = [];
  const seen = new Set<string>();

  try {
    const res = await fetch(
      `https://www.youtube.com/channel/${encodeURIComponent(resolvedId)}/videos`,
      {
        signal: controller.signal,
        headers: {
          'User-Agent': USER_AGENT,
          'Accept-Language': 'ar,en-US;q=0.9,en;q=0.8',
        },
      }
    );

    if (res.ok) {
      const html = await res.text();
      const data = extractYtInitialData(html);
      if (data) {
        const header = data.header as
          | {
              pageHeaderRenderer?: {
                content?: {
                  pageHeaderViewModel?: {
                    title?: {
                      dynamicTextViewModel?: {
                        text?: { content?: string };
                        rendererContext?: {
                          accessibilityContext?: { label?: string };
                        };
                      };
                    };
                    metadata?: {
                      contentMetadataViewModel?: {
                        metadataRows?: Array<{
                          metadataParts?: Array<{
                            text?: { content?: string };
                          }>;
                        }>;
                      };
                    };
                    description?: {
                      descriptionPreviewViewModel?: {
                        description?: { content?: string };
                      };
                    };
                    image?: {
                      decoratedAvatarViewModel?: {
                        avatar?: {
                          avatarViewModel?: {
                            image?: { sources?: Array<{ url?: string }> };
                          };
                        };
                      };
                    };
                    banner?: {
                      imageBannerViewModel?: {
                        image?: { sources?: Array<{ url?: string }> };
                      };
                    };
                  };
                };
              };
              c4TabbedHeaderRenderer?: {
                title?: string;
                subscriberCountText?: { simpleText?: string };
                avatar?: { thumbnails?: Array<{ url?: string }> };
                banner?: { thumbnails?: Array<{ url?: string }> };
              };
            }
          | undefined;

        const vm = header?.pageHeaderRenderer?.content?.pageHeaderViewModel;
        const c4 = header?.c4TabbedHeaderRenderer;

        if (vm) {
          channelTitle =
            vm.title?.dynamicTextViewModel?.text?.content?.trim() ||
            channelTitle;
          const accessLabel =
            vm.title?.dynamicTextViewModel?.rendererContext
              ?.accessibilityContext?.label || '';
          if (
            accessLabel.includes('الفنّان') ||
            accessLabel.includes('Artist') ||
            accessLabel.includes('موثّق') ||
            accessLabel.includes('Verified')
          ) {
            isVerified = true;
          }

          const rows =
            vm.metadata?.contentMetadataViewModel?.metadataRows || [];
          for (const row of rows) {
            for (const part of row.metadataParts || []) {
              const txt = part.text?.content?.trim();
              if (!txt) continue;
              if (txt.startsWith('@')) {
                handle = txt;
              } else if (
                txt.includes('مشترك') ||
                txt.includes('subscriber') ||
                txt.includes('abonné')
              ) {
                subscriberCountText = txt;
              } else if (
                txt.includes('فيديو') ||
                txt.includes('video') ||
                txt.includes('vidéo')
              ) {
                videoCountText = txt;
              }
            }
          }

          description =
            vm.description?.descriptionPreviewViewModel?.description?.content?.trim() ||
            '';

          const avatarSources =
            vm.image?.decoratedAvatarViewModel?.avatar?.avatarViewModel?.image
              ?.sources || [];
          const latestAvatar = sanitizeImageHost(
            avatarSources[avatarSources.length - 1]?.url
          );
          if (latestAvatar) avatarUrl = latestAvatar;

          const bannerSources =
            vm.banner?.imageBannerViewModel?.image?.sources || [];
          const latestBanner = sanitizeImageHost(
            bannerSources[bannerSources.length - 1]?.url
          );
          if (latestBanner) bannerUrl = latestBanner;
        } else if (c4) {
          channelTitle = c4.title?.trim() || channelTitle;
          subscriberCountText =
            c4.subscriberCountText?.simpleText || subscriberCountText;
          const av = c4.avatar?.thumbnails || [];
          avatarUrl = sanitizeImageHost(av[av.length - 1]?.url) || avatarUrl;
          const bn = c4.banner?.thumbnails || [];
          bannerUrl = sanitizeImageHost(bn[bn.length - 1]?.url);
        }

        // Parse videos grid (supports both lockupViewModel and videoRenderer)
        const tabs =
          (
            data.contents as {
              twoColumnBrowseResultsRenderer?: {
                tabs?: Array<{
                  tabRenderer?: {
                    selected?: boolean;
                    content?: {
                      richGridRenderer?: {
                        contents?: Array<{
                          richItemRenderer?: {
                            content?: {
                              lockupViewModel?: Record<string, unknown>;
                              videoRenderer?: Record<string, unknown>;
                            };
                          };
                        }>;
                      };
                    };
                  };
                }>;
              };
            }
          )?.twoColumnBrowseResultsRenderer?.tabs || [];

        const selectedTab = tabs.find((t) => t.tabRenderer?.selected);
        const gridItems =
          selectedTab?.tabRenderer?.content?.richGridRenderer?.contents || [];

        for (const entry of gridItems) {
          const itemContent = entry.richItemRenderer?.content;
          if (!itemContent) continue;

          let tr: Track | null = null;
          if (itemContent.lockupViewModel) {
            tr = mapLockupToTrack(itemContent.lockupViewModel, channelTitle);
          } else if (itemContent.videoRenderer) {
            tr = mapVideoRendererToTrack(
              itemContent.videoRenderer,
              'energy',
              'قناة المغني'
            );
            if (tr) tr.artist = channelTitle;
          }

          if (tr && !seen.has(tr.id)) {
            seen.add(tr.id);
            channelTracks.push(tr);
          }
          if (channelTracks.length >= 24) break;
        }
      }
    }
  } catch {
    // Keep partial resolved metadata and supplement with music search below
  } finally {
    clearTimeout(timer);
  }

  const officialMusicTracks = await searchYouTubeMusicTracks(
    channelTitle.replace(/\s*-\s*Topic$/i, ''),
    12
  );

  // If channel videos grid was empty (e.g. Topic channel), supplement with YouTube tracks
  const finalTracks =
    channelTracks.length > 0
      ? channelTracks
      : await searchYouTubeTracks(`${channelTitle} songs`, {
          limit: 16,
          mood: 'energy',
          genre: 'قناة المغني',
        });

  const inspection: ArtistChannelInspection = {
    channel: {
      channelId: resolvedId,
      title: channelTitle,
      handle,
      description,
      avatarUrl,
      bannerUrl,
      subscriberCountText,
      videoCountText,
      isVerified,
      youtubeUrl: `https://www.youtube.com/channel/${resolvedId}`,
    },
    tracks: finalTracks,
    officialMusicTracks,
  };

  setCached(cacheKey, inspection);
  return inspection;
}
