// The hero banner loops a short worship excerpt. Which service it comes from
// is chosen by /api/youtube-worship and changes every couple of weeks; this
// approved excerpt (Servicio Familiar 11AM, November 22, 2026) is the fallback
// when the channel feed can't be reached or no recent upload is playable.
export const FALLBACK_WORSHIP_SESSION = { id: "GmCbYT81kjY", title: "Servicio Familiar 11AM" };
// Worship is under way ten minutes into a service.
export const WORSHIP_START = 600;
export const WORSHIP_CLIP_SECONDS = 45;
// Anything shorter than this isn't a full service (a clip, a short, a promo).
export const MIN_SESSION_SECONDS = 20 * 60;

export interface WorshipPlayer {
  mute(): void;
  unMute(): void;
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
  destroy(): void;
}

interface PlayerEvent { target: WorshipPlayer; data: number }
interface YouTubeAPI {
  Player: new (element: HTMLElement, options: {
    videoId: string;
    playerVars: Record<string, string | number>;
    events: {
      onReady(event: PlayerEvent): void;
      onStateChange(event: PlayerEvent): void;
      onError(): void;
    };
  }) => WorshipPlayer;
}

type YouTubeWindow = Window & {
  YT?: YouTubeAPI;
  onYouTubeIframeAPIReady?: () => void;
};

let apiPromise: Promise<YouTubeAPI> | undefined;

export function loadYouTubeAPI(): Promise<YouTubeAPI> {
  const host = window as YouTubeWindow;
  if (host.YT?.Player) return Promise.resolve(host.YT);
  if (apiPromise) return apiPromise;

  apiPromise = new Promise((resolve, reject) => {
    const previousReady = host.onYouTubeIframeAPIReady;
    host.onYouTubeIframeAPIReady = () => {
      try { previousReady?.(); } finally {
        if (host.YT?.Player) resolve(host.YT);
        else reject(new Error("YouTube player unavailable"));
      }
    };
    let script = document.querySelector<HTMLScriptElement>('script[src="https://www.youtube.com/iframe_api"]');
    if (!script) {
      script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      document.head.appendChild(script);
    }
    script.addEventListener("error", () => reject(new Error("YouTube could not load")), { once: true });
  });
  return apiPromise;
}
