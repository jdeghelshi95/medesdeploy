// Vercel serverless function — the video lists for the sermon player, read
// from the MEDES Church YouTube channel. The site polls this, so new uploads
// show up on their own.
//
//   videos  — latest uploads (the channel's "Videos" tab)
//   streams — latest finished live streams (the "Streams" tab, which YouTube
//             keeps separate from uploads)
//   pastor  — every sermon or service titled with Pastor David Eghelshi,
//             newest first, found through the channel's own search

import { fetchChannelTab, fetchRssFeed } from "./_lib/youtube-channel.js";

const PASTOR_TITLE = /eghelshi/i;
const MIN_SERMON_SECONDS = 5 * 60;

function timeAgo(ageDays) {
  if (ageDays === null) return "";
  const days = Math.floor(ageDays);
  if (days < 1) return "Hoy";
  if (days < 2) return "Ayer";
  if (days < 7) return `Hace ${days} días`;
  if (days < 14) return "Hace 1 semana";
  if (days < 30) return `Hace ${Math.floor(days / 7)} semanas`;
  if (days < 60) return "Hace 1 mes";
  if (days < 365) return `Hace ${Math.floor(days / 30)} meses`;
  return days < 730 ? "Hace 1 año" : `Hace ${Math.floor(days / 365)} años`;
}

const present = (video) => ({
  id: video.id,
  title: video.title.trim(),
  thumbnail: `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`,
  published: timeAgo(video.ageDays),
  link: `https://www.youtube.com/watch?v=${video.id}`,
});

const MIN_STREAM_SECONDS = 20 * 60;
const byAge = (a, b) => (a.ageDays ?? Infinity) - (b.ageDays ?? Infinity);

function unique(videos) {
  const seen = new Set();
  return videos.filter((video) => !seen.has(video.id) && seen.add(video.id));
}

// `rss` entries have no known duration (null); everything else does.
export function buildLists(uploads, streams, searchResults, rss) {
  const atLeast = (seconds) => (video) =>
    !video.isLive && (video.durationSeconds === null || video.durationSeconds >= seconds);

  // The Videos tab occasionally omits an upload that the RSS feed still lists.
  const streamIds = new Set(streams.map((video) => video.id));
  const allUploads = unique([...uploads, ...rss.filter((video) => !streamIds.has(video.id))]).sort(byAge);

  return {
    // Skip clips under a minute.
    videos: allUploads.filter(atLeast(60)).slice(0, 10).map(present),
    // Skip streams that are live, haven't started, or were cut off early.
    streams: streams.filter(atLeast(MIN_STREAM_SECONDS)).slice(0, 12).map(present),
    pastor: unique([...searchResults, ...allUploads, ...streams])
      .filter((video) => PASTOR_TITLE.test(video.title))
      .filter(atLeast(MIN_SERMON_SECONDS))
      .sort(byAge)
      .slice(0, 15)
      .map(present),
  };
}

export default async function handler(req, res) {
  const [uploads, streams, searchResults, rss] = await Promise.all([
    fetchChannelTab("videos"),
    fetchChannelTab("streams"),
    fetchChannelTab("search?query=David+Eghelshi"),
    fetchRssFeed(),
  ]);
  const lists = buildLists(uploads, streams, searchResults, rss);

  // Don't let an incomplete answer (YouTube refusing a request) sit in the cache.
  const complete = uploads.length > 0 && streams.length > 0 && searchResults.length > 0;
  res.setHeader(
    "Cache-Control",
    complete ? "public, s-maxage=120, stale-while-revalidate=600" : "public, s-maxage=30",
  );
  res.status(200).json(lists);
}
