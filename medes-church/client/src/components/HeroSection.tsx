/*
 * HeroSection — Urban Revival Design
 * Full-bleed cinematic hero with left-aligned typography
 * Dark overlay on worship image, flame gradient CTA
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Play, Pause, MapPin, Volume2, VolumeX } from "lucide-react";
import {
  loadYouTubeAPI, FALLBACK_WORSHIP_SESSION, WORSHIP_START, WORSHIP_CLIP_SECONDS,
  MIN_SESSION_SECONDS, type WorshipPlayer,
} from "@/lib/worship-video";
import { useWorshipSessions, useYouTubeLive } from "@/hooks/useYouTubeFeed";

import HERO_BG from "../assets/gallery/hero-vigil.jpg";
const CHURCH_CENTER_URL = "https://medes.churchcenter.com";

// How long a session gets to start playing before the next one is tried.
const START_TIMEOUT_MS = 15000;

export default function HeroSection() {
  const section = useRef<HTMLElement>(null);
  const videoContainer = useRef<HTMLDivElement>(null);
  const player = useRef<WorshipPlayer | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(true);
  const [skipped, setSkipped] = useState<string[]>([]);
  const pausedRef = useRef(false);
  const visibleRef = useRef(true);

  const live = useYouTubeLive();
  const { sessions } = useWorshipSessions();

  // What the banner plays: the live stream while the church is live, otherwise
  // the featured worship session — falling through to the next one whenever a
  // candidate turns out not to be playable, and finally to the approved clip.
  const source = useMemo(() => {
    if (live.isLive && live.videoId && !skipped.includes(live.videoId)) {
      return { id: live.videoId, title: live.title || "MEDES Church — En Vivo", live: true };
    }
    const session =
      sessions.find((s) => s.id !== live.videoId && !skipped.includes(s.id)) ?? FALLBACK_WORSHIP_SESSION;
    return { id: session.id, title: session.title, live: false };
  }, [live.isLive, live.videoId, live.title, sessions, skipped]);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setEnabled(!motion.matches);
    update();
    motion.addEventListener("change", update);
    return () => motion.removeEventListener("change", update);
  }, []);

  // Stop the video (and its sound) once the banner is scrolled out of view,
  // and pick it back up when the visitor returns.
  useEffect(() => {
    if (!section.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      visibleRef.current = entry.isIntersecting;
      try {
        if (!entry.isIntersecting) player.current?.pauseVideo();
        else if (!pausedRef.current) player.current?.playVideo();
      } catch { /* player not ready yet */ }
    }, { threshold: 0.15 });
    observer.observe(section.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!enabled || !videoContainer.current) return;
    let disposed = false;
    let started = false;
    let instance: WorshipPlayer | undefined;
    const container = videoContainer.current;
    const mount = document.createElement("div");
    container.appendChild(mount);
    setReady(false);
    setMuted(true);

    const isFallback = source.id === FALLBACK_WORSHIP_SESSION.id;
    const giveUp = () => {
      if (disposed) return;
      setReady(false);
      if (isFallback) setFailed(true);
      else setSkipped((ids) => (ids.includes(source.id) ? ids : [...ids, source.id]));
    };

    // Scheduled-but-not-started streams and the like never begin playing.
    const startTimer = window.setTimeout(() => {
      if (!started && !isFallback && !pausedRef.current && visibleRef.current) giveUp();
    }, START_TIMEOUT_MS);

    // Keep recorded sessions looping inside the worship excerpt.
    const loopTimer = window.setInterval(() => {
      if (!started || source.live || pausedRef.current || !instance) return;
      try {
        const time = instance.getCurrentTime();
        if (time >= WORSHIP_START + WORSHIP_CLIP_SECONDS || time < WORSHIP_START - 2) {
          instance.seekTo(WORSHIP_START, true);
        }
      } catch { /* player is being torn down */ }
    }, 500);

    loadYouTubeAPI().then((api) => {
      if (disposed) return;
      instance = new api.Player(mount, {
        videoId: source.id,
        playerVars: { autoplay: 1, mute: 1, playsinline: 1, controls: 0, rel: 0, disablekb: 1,
          ...(source.live ? {} : { start: WORSHIP_START }),
          origin: window.location.origin },
        events: {
          onReady: ({ target }) => {
            if (disposed) return;
            target.mute();
            target.playVideo();
            const iframe = container.querySelector("iframe");
            if (iframe) { iframe.tabIndex = -1; iframe.title = "Adoración en MEDES Church"; }
          },
          onStateChange: ({ target, data }) => {
            if (disposed) return;
            if (data === 1) {
              const duration = target.getDuration();
              if (!source.live && duration > 0 && duration < MIN_SESSION_SECONDS) { giveUp(); return; }
              started = true;
              setReady(true);
              if (pausedRef.current || !visibleRef.current) target.pauseVideo();
            }
            if (data === 0) {
              if (source.live) giveUp();
              else if (!pausedRef.current) { target.seekTo(WORSHIP_START, true); target.playVideo(); }
            }
          },
          onError: giveUp,
        },
      });
      player.current = instance;
    }).catch(() => { if (!disposed) setFailed(true); });
    return () => {
      disposed = true;
      window.clearTimeout(startTimer);
      window.clearInterval(loopTimer);
      instance?.destroy();
      player.current = null;
      container.replaceChildren();
    };
  }, [enabled, source.id, source.live]);

  const togglePlayback = () => {
    if (!enabled) { setEnabled(true); return; }
    const nextPaused = !paused;
    pausedRef.current = nextPaused;
    setPaused(nextPaused);
    try {
      if (nextPaused) player.current?.pauseVideo();
      else player.current?.playVideo();
    } catch { /* player not ready yet; onStateChange applies the choice */ }
  };

  const toggleSound = () => {
    if (muted) player.current?.unMute();
    else player.current?.mute();
    setMuted(!muted);
  };

  const scrollToVideos = () => {
    const el = document.querySelector("#predicas");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <section
      ref={section}
      id="inicio"
      className="relative min-h-screen min-h-svh flex flex-col justify-end overflow-hidden"
    >
      {/* Background Image */}
      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: `url(${HERO_BG})` }}
      />

      {/* Keep the photo visible until playback actually starts. */}
      <div
        ref={videoContainer}
        aria-hidden="true"
        className={`hero-worship-video absolute inset-0 pointer-events-none transition-opacity duration-700 ${enabled && ready && !failed ? "opacity-100" : "opacity-0"}`}
      />

      {/* Gradient overlays */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#0F0F0F] via-[#0F0F0F]/60 to-[#0F0F0F]/20" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#0F0F0F]/80 via-transparent to-transparent" />
      <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#0F0F0F]/90 to-transparent" />

      {/* Content */}
      <div className="relative z-10 container pb-28 pt-32">
        <div className="max-w-3xl">
          {/* Location tag */}
          <div className="flex items-center gap-2 mb-6">
            <div className="w-8 h-px flame-gradient" />
            <span className="flex items-center gap-1.5 text-white/60 font-['Nunito_Sans'] text-sm tracking-widest uppercase">
              <MapPin className="w-3.5 h-3.5" />
              Plainfield, NJ
            </span>
          </div>

          {/* Main heading */}
          <h1 className="font-['Oswald'] font-700 text-6xl sm:text-7xl lg:text-8xl xl:text-9xl text-white uppercase leading-none tracking-tight mb-2">
            MEDES
          </h1>
          <h2 className="font-['Oswald'] font-400 text-3xl sm:text-4xl lg:text-5xl text-white/80 uppercase tracking-widest mb-6">
            Church
          </h2>

          {/* Tagline */}
          <p className="font-['Nunito_Sans'] text-white/70 text-lg sm:text-xl max-w-lg mb-10 leading-relaxed">
            Misión Evangélica Del Espíritu Santo — Ganando Plainfield, NJ y el mundo para Cristo.
          </p>

          {/* Now playing */}
          <p className="font-['Nunito_Sans'] text-white/80 text-xs uppercase tracking-widest mb-4 flex items-center gap-2 min-w-0">
            {source.live ? (
              <span className="relative flex h-2 w-2 flex-shrink-0">
                <span className="absolute inset-0 rounded-full bg-red-500 animate-ping opacity-75" />
                <span className="relative h-2 w-2 rounded-full bg-red-500" />
              </span>
            ) : (
              <span className="h-1.5 w-1.5 flex-shrink-0 rounded-full bg-[#FF6B35]" />
            )}
            <span className="flex-shrink-0">{source.live ? "En vivo ahora" : "Adora con nosotros"}</span>
            {ready && (
              <span className="truncate normal-case tracking-normal text-white/50">· {source.title}</span>
            )}
          </p>

          {/* CTA Buttons */}
          <div className="flex flex-wrap gap-4">
            <a
              href={`https://www.youtube.com/watch?v=${source.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className={`flex items-center gap-3 text-white font-['Nunito_Sans'] font-700 text-base px-7 py-3.5 rounded hover:opacity-90 transition-opacity shadow-xl group ${
                source.live ? "bg-red-600 shadow-red-900/40" : "flame-gradient shadow-orange-900/40"
              }`}
            >
              <Play className="w-4 h-4 fill-white group-hover:scale-110 transition-transform" />
              {source.live ? "Ver en vivo" : "Ver servicio completo"}
            </a>
            <a
              href={`${CHURCH_CENTER_URL}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-white font-['Nunito_Sans'] font-600 text-base px-7 py-3.5 rounded border border-white/25 hover:border-white/50 hover:bg-white/5 transition-all"
            >
              Planifica tu Visita
            </a>
          </div>

          {/* Banner video controls — kept beside the main buttons, within thumb reach */}
          {!failed && (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={togglePlayback}
                aria-label={!enabled || paused ? "Reproducir video de fondo" : "Pausar video de fondo"}
                className="flex items-center gap-2.5 h-12 pl-4 pr-5 rounded-full border border-white/20 bg-white/10 backdrop-blur-md text-white font-['Nunito_Sans'] font-600 text-sm hover:bg-white/20 active:scale-95 transition-all"
              >
                {!enabled || paused ? <Play className="w-5 h-5 fill-white" /> : <Pause className="w-5 h-5 fill-white" />}
                {!enabled || paused ? "Reproducir" : "Pausar"}
              </button>
              {enabled && ready && (
                <button
                  type="button"
                  onClick={toggleSound}
                  aria-pressed={!muted}
                  className={`flex items-center gap-2.5 h-12 pl-4 pr-5 rounded-full border backdrop-blur-md text-white font-['Nunito_Sans'] font-600 text-sm active:scale-95 transition-all ${
                    muted
                      ? "border-white/20 bg-white/10 hover:bg-white/20"
                      : "border-[#FF6B35]/60 bg-[#FF6B35]/25 hover:bg-[#FF6B35]/35"
                  }`}
                >
                  {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                  {muted ? "Activar sonido" : "Silenciar"}
                </button>
              )}
            </div>
          )}

          {/* Service times quick bar */}
          <div className="mt-12 flex flex-wrap gap-3">
            {[
              { day: "Dom", time: "8:00 AM · 11:00 AM · 2:00 PM" },
              { day: "Sáb", time: "7:00 PM" },
              { day: "Vie", time: "7:30 PM Jóvenes" },
            ].map((s) => (
              <div
                key={s.day}
                className="flex items-center gap-2 bg-white/5 backdrop-blur-sm border border-white/10 rounded px-3 py-2"
              >
                <span className="text-[#FF6B35] font-['Oswald'] font-600 text-sm uppercase tracking-wide">{s.day}</span>
                <span className="text-white/60 font-['Nunito_Sans'] text-xs">{s.time}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Scroll indicator */}
      <button
        onClick={scrollToVideos}
        className="absolute bottom-8 left-6 sm:left-1/2 sm:-translate-x-1/2 text-white/40 hover:text-white/70 transition-colors motion-safe:animate-bounce"
        aria-label="Scroll down"
      >
        <ChevronDown className="w-6 h-6" />
      </button>
    </section>
  );
}
