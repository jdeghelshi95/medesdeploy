// Vercel serverless function — returns the most recent videos from the MEDES
// Church YouTube channel's "Videos" tab. The site polls this, so new uploads
// show up on their own.

import { fetchChannelTab, fetchRssFeed } from "./_lib/youtube-channel.js";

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

export default async function handler(req, res) {
  // Skip clips under a minute and streams that haven't finished.
  let source = (await fetchChannelTab("videos")).filter((video) => video.durationSeconds >= 60);
  if (source.length === 0) source = await fetchRssFeed();

  // Don't let an empty answer (YouTube refusing the request) sit in the cache.
  res.setHeader(
    "Cache-Control",
    source.length > 0 ? "public, s-maxage=120, stale-while-revalidate=600" : "public, s-maxage=30",
  );
  res.status(200).json({
    videos: source.slice(0, 10).map((video) => ({
      id: video.id,
      title: video.title,
      thumbnail: `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`,
      published: timeAgo(video.ageDays),
      link: `https://www.youtube.com/watch?v=${video.id}`,
    })),
  });
}
