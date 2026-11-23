// Approved worship excerpt from Servicio Familiar 11AM, November 22, 2026.
export const WORSHIP_VIDEO_ID = "GmCbYT81kjY";
export const WORSHIP_START = 600;
export const WORSHIP_END = 645;

export interface WorshipPlayer {
  mute(): void;
  unMute(): void;
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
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
