// Shared helper — reads the MEDES Church channel's public pages.
//
// The channel's RSS feed is not a usable source on its own: it lists only a
// few old uploads and none of the live-streamed services. The channel's
// "Videos" and "Streams" tabs list everything, with durations, so those are
// read first; the RSS feed is only a fallback for when YouTube refuses the
// page request (it intermittently bot-walls server IPs).
//
// Files under api/_lib are not exposed as serverless functions.

const CHANNEL_ID = "UCbKclBCuOtMyYl7W853ZcuA";
const CHANNEL_URL = "https://www.youtube.com/@medeschurch";
const RSS_URL = `https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_ID}`;
const VIDEO_ID = /^[a-zA-Z0-9_-]{11}$/;

// "1:43:36" -> 6216. Live and upcoming streams carry no duration -> 0.
function parseDuration(text) {
  if (!/^\d+(:\d{2}){1,2}$/.test(text || "")) return 0;
  return text.split(":").reduce((total, part) => total * 60 + Number(part), 0);
}

// "Transmitido hace 2 sem." / "hace 8 m" / "Streamed 3d ago" -> age in days,
// rounded down the way YouTube rounds it. Unknown text -> null.
const AGE_UNITS = [
  [/^(seg|sec|s\b)/, 1 / 86400],
  [/^min/, 1 / 1440],
  [/^h/, 1 / 24],
  [/^d/, 1],
  [/^(sem|w)/, 7],
  [/^(mo|m)/, 30],
  [/^(a|y)/, 365],
];
function parseAgeDays(text) {
  const match = (text || "").toLowerCase().match(/(\d+)\s*([a-zñ]+)/);
  if (!match) return null;
  const unit = AGE_UNITS.find(([pattern]) => pattern.test(match[2]));
  return unit ? Number(match[1]) * unit[1] : null;
}

function fromLockup(lockup) {
  const metadata = lockup.metadata?.lockupMetadataViewModel;
  const badges = (lockup.contentImage?.thumbnailViewModel?.overlays || [])
    .flatMap((overlay) => overlay.thumbnailBottomOverlayViewModel?.badges || [])
    .map((badge) => badge.thumbnailBadgeViewModel || {});
  const parts = (metadata?.metadata?.contentMetadataViewModel?.metadataRows || [])
    .flatMap((row) => row.metadataParts || [])
    .map((part) => part.text?.content || "");
  return {
    id: lockup.contentId,
    title: metadata?.title?.content || "",
    durationSeconds: badges.map((badge) => parseDuration(badge.text)).find(Boolean) || 0,
    isLive: badges.some((badge) => badge.badgeStyle === "THUMBNAIL_OVERLAY_BADGE_STYLE_LIVE"),
    ageDays: parts.map(parseAgeDays).findLast((age) => age !== null) ?? null,
  };
}

// Older page layout, still served to some clients.
function fromVideoRenderer(renderer) {
  return {
    id: renderer.videoId,
    title: renderer.title?.runs?.[0]?.text || renderer.title?.simpleText || "",
    durationSeconds: parseDuration(renderer.lengthText?.simpleText),
    isLive: (renderer.thumbnailOverlays || []).some(
      (overlay) => overlay.thumbnailOverlayTimeStatusRenderer?.style === "LIVE",
    ),
    ageDays: parseAgeDays(renderer.publishedTimeText?.simpleText),
  };
}

export function parseChannelPage(html) {
  const json = html.match(/var ytInitialData = (\{.*?\});<\/script>/s)?.[1];
  if (!json) return [];

  const videos = [];
  const walk = (node) => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!node || typeof node !== "object") return;
    for (const [key, value] of Object.entries(node)) {
      if (key === "lockupViewModel") videos.push(fromLockup(value));
      else if (key === "videoRenderer") videos.push(fromVideoRenderer(value));
      else walk(value);
    }
  };
  walk(JSON.parse(json));

  const seen = new Set();
  return videos.filter((video) => {
    if (!VIDEO_ID.test(video.id || "") || !video.title || seen.has(video.id)) return false;
    seen.add(video.id);
    return true;
  });
}

/**
 * Videos on one of the channel's pages, in the order YouTube lists them:
 * "videos" and "streams" are newest first, "search?query=..." is by relevance.
 * [] if YouTube refuses the request.
 */
export async function fetchChannelTab(path) {
  try {
    const url = new URL(`${CHANNEL_URL}/${path}`);
    url.searchParams.set("hl", "es");
    url.searchParams.set("gl", "US");
    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
        "Accept-Language": "es-US,es;q=0.9",
      },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return [];
    return parseChannelPage(await res.text());
  } catch {
    return [];
  }
}

function decodeXmlEntities(str) {
  return str
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

/** Fallback source: the channel's RSS feed, in the same shape. */
export async function fetchRssFeed() {
  try {
    const res = await fetch(RSS_URL, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) return [];
    const entries = (await res.text()).match(/<entry>[\s\S]*?<\/entry>/g) || [];
    return entries
      .map((entry) => {
        const published = Date.parse(entry.match(/<published>(.*?)<\/published>/)?.[1] || "");
        return {
          id: entry.match(/<yt:videoId>(.*?)<\/yt:videoId>/)?.[1] || "",
          title: decodeXmlEntities(entry.match(/<title>(.*?)<\/title>/)?.[1] || ""),
          durationSeconds: null, // the feed doesn't say
          isLive: false,
          ageDays: Number.isNaN(published) ? null : (Date.now() - published) / 86400000,
        };
      })
      .filter((video) => VIDEO_ID.test(video.id));
  } catch {
    return [];
  }
}
