// Vercel serverless function — reports whether the MEDES Church YouTube channel
// is live right now, and on which video.
//
// Two independent checks, so one being refused doesn't hide a live stream:
//   1. The channel's "Streams" tab, where a running stream carries a LIVE
//      badge. This is the same page the banner's worship sessions come from.
//   2. The channel's /live page plus YouTube's player endpoint (the original
//      method). YouTube often bot-walls this one from Vercel's servers
//      ("Sign in to confirm you're not a bot"), which is why live detection
//      had stopped working when it was the only check.
// If both are refused this degrades to isLive:false rather than erroring.

import { fetchChannelTab } from "./_lib/youtube-channel.js";

const LIVE_PAGE_URL = "https://www.youtube.com/@medeschurch/live";
const INNERTUBE_KEY = "AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8";
const INNERTUBE_PLAYER_URL = `https://www.youtube.com/youtubei/v1/player?key=${INNERTUBE_KEY}`;

async function getCandidateVideoId() {
  const res = await fetch(LIVE_PAGE_URL, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
      "Accept-Language": "en-US,en;q=0.9",
    },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) return null;

  const html = await res.text();
  const canonicalMatch = html.match(
    /<link rel="canonical" href="https:\/\/www\.youtube\.com\/watch\?v=([a-zA-Z0-9_-]{11})"/
  );
  return canonicalMatch ? canonicalMatch[1] : null;
}

async function getVideoLiveStatus(videoId) {
  const res = await fetch(INNERTUBE_PLAYER_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      context: {
        client: {
          clientName: "WEB",
          clientVersion: "2.20240101.00.00",
          hl: "en",
          gl: "US",
        },
      },
      videoId,
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) return null;
  return res.json();
}

async function checkStreamsTab() {
  const live = (await fetchChannelTab("streams")).find((video) => video.isLive);
  return live ? { isLive: true, videoId: live.id, title: live.title } : null;
}

async function checkLivePage() {
  const videoId = await getCandidateVideoId();
  if (!videoId) return null;
  const details = (await getVideoLiveStatus(videoId))?.videoDetails;
  if (details?.isLive !== true) return null;
  return { isLive: true, videoId, title: details.title || "MEDES Church — En Vivo" };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "public, s-maxage=45, stale-while-revalidate=30");

  const [fromStreams, fromLivePage] = await Promise.all([
    checkStreamsTab().catch(() => null),
    checkLivePage().catch(() => null),
  ]);
  res.status(200).json(fromStreams || fromLivePage || { isLive: false });
}
