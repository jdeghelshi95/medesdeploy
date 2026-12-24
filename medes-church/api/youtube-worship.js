// Vercel serverless function — picks the worship session shown in the hero
// banner, so it changes on its own every ROTATION_DAYS.
//
// It reads the channel's "Streams" tab, keeps the full family/general
// services, and features the newest one that had already been streamed when
// the current rotation period began. That keeps the pick steady for the whole
// period and moves it to a newer service at the start of the next one.
//
// `sessions` is ordered: featured first, then the alternates the banner falls
// back to if a session can't be played. An empty list (YouTube refused the
// request) makes the banner use its built-in fallback clip.

import { fetchChannelTab } from "./_lib/youtube-channel.js";

const ROTATION_DAYS = 14;
const MIN_SERVICE_SECONDS = 45 * 60;
const MAIN_SERVICE = /servicio\s+(familiar|general)|(family|general)\s+service/i;
const NOT_WORSHIP = /oraci[oó]n|prayer/i;

export function pickSessions(streams, now = Date.now()) {
  const full = streams.filter((video) => video.durationSeconds >= MIN_SERVICE_SECONDS);
  const main = full.filter((video) => MAIN_SERVICE.test(video.title));
  const candidates = main.length > 0 ? main : full.filter((video) => !NOT_WORSHIP.test(video.title));

  // Periods start every ROTATION_DAYS, counted from the Unix epoch.
  const daysIntoPeriod = (now / 86400000) % ROTATION_DAYS;
  const featured = candidates.findIndex((video) => video.ageDays !== null && video.ageDays > daysIntoPeriod);
  const start = Math.max(featured, 0);

  return {
    sessions: [...candidates.slice(start), ...candidates.slice(0, start)]
      .slice(0, 8)
      .map(({ id, title }) => ({ id, title })),
    rotatesAt: new Date((Math.floor(now / 86400000 / ROTATION_DAYS) + 1) * ROTATION_DAYS * 86400000).toISOString(),
  };
}

export default async function handler(req, res) {
  const result = pickSessions(await fetchChannelTab("streams"));
  res.setHeader(
    "Cache-Control",
    result.sessions.length > 0 ? "public, s-maxage=1800, stale-while-revalidate=3600" : "public, s-maxage=60",
  );
  res.status(200).json(result);
}
