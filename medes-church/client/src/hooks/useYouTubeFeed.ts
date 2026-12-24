/*
 * Shared, self-refreshing YouTube data for the whole page.
 *
 * Each endpoint is polled once no matter how many components use it, only
 * while the tab is visible, and again as soon as the visitor comes back to
 * the tab — so the live badge, the video list and the hero banner all stay
 * current without a reload.
 */

import { useSyncExternalStore } from "react";

export interface LiveStatus {
  isLive: boolean;
  videoId?: string;
  title?: string;
}

export interface FeedVideo {
  id: string;
  title: string;
  thumbnail: string;
  published: string;
  link: string;
}

export interface WorshipSession {
  id: string;
  title: string;
}

function createPolledStore<T>(url: string, intervalMs: number, initial: T, accept: (data: T) => boolean) {
  let value = initial;
  let timer: number | undefined;
  let lastFetch = 0;
  const listeners = new Set<() => void>();

  const refresh = async () => {
    lastFetch = Date.now();
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
      if (!res.ok) return;
      const data = (await res.json()) as T;
      if (!accept(data) || JSON.stringify(data) === JSON.stringify(value)) return;
      value = data;
      listeners.forEach((listener) => listener());
    } catch {
      // Keep the last good value; the next poll will try again.
    }
  };

  const tick = () => {
    if (document.visibilityState === "visible") refresh();
  };
  const onVisible = () => {
    if (document.visibilityState === "visible" && Date.now() - lastFetch > intervalMs / 2) refresh();
  };

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    if (listeners.size === 1) {
      refresh();
      timer = window.setInterval(tick, intervalMs);
      document.addEventListener("visibilitychange", onVisible);
    }
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) {
        window.clearInterval(timer);
        document.removeEventListener("visibilitychange", onVisible);
      }
    };
  };

  return () => useSyncExternalStore(subscribe, () => value, () => initial);
}

const NOT_LIVE: LiveStatus = { isLive: false };
export interface VideoLists {
  /** Latest uploads. */
  videos: FeedVideo[];
  /** Latest finished live streams. */
  streams: FeedVideo[];
  /** Sermons and services titled with Pastor David Eghelshi. */
  pastor: FeedVideo[];
}
const NO_VIDEOS: VideoLists = { videos: [], streams: [], pastor: [] };
const NO_SESSIONS: { sessions: WorshipSession[] } = { sessions: [] };

/** Whether the channel is live right now. Checked every minute. */
export const useYouTubeLive = createPolledStore<LiveStatus>(
  "/api/youtube-live", 60 * 1000, NOT_LIVE,
  (data) => typeof data?.isLive === "boolean",
);

/** The player's video lists. Checked every 3 minutes; empty until the first answer. */
export const useRecentVideos = createPolledStore<VideoLists>(
  "/api/youtube-recent", 3 * 60 * 1000, NO_VIDEOS,
  (data) => [data?.videos, data?.streams, data?.pastor].some((list) => Array.isArray(list) && list.length > 0),
);

/** Worship sessions for the hero banner, featured one first. */
export const useWorshipSessions = createPolledStore(
  "/api/youtube-worship", 30 * 60 * 1000, NO_SESSIONS,
  (data) => Array.isArray(data?.sessions) && data.sessions.length > 0,
);
