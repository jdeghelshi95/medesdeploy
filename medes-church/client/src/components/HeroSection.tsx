/*
 * HeroSection — Urban Revival Design
 * Full-bleed cinematic hero with left-aligned typography
 * Dark overlay on worship image, flame gradient CTA
 */

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Play, Pause, MapPin, Volume2, VolumeX } from "lucide-react";
import { loadYouTubeAPI, WORSHIP_VIDEO_ID, WORSHIP_START, WORSHIP_END, type WorshipPlayer } from "@/lib/worship-video";

import HERO_BG from "../assets/gallery/hero-vigil.jpg";
const CHURCH_CENTER_URL = "https://medes.churchcenter.com";

export default function HeroSection() {
  const videoContainer = useRef<HTMLDivElement>(null);
  const player = useRef<WorshipPlayer | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(true);
  const pausedRef = useRef(false);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setEnabled(!motion.matches);
    update();
    motion.addEventListener("change", update);
    return () => motion.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!enabled || !videoContainer.current) return;
    let disposed = false;
    let instance: WorshipPlayer | undefined;
    const container = videoContainer.current;
    const mount = document.createElement("div");
    container.appendChild(mount);
    setReady(false);
    setPaused(false);
    setMuted(true);
    pausedRef.current = false;
    loadYouTubeAPI().then((api) => {
      if (disposed) return;
      instance = new api.Player(mount, {
        videoId: WORSHIP_VIDEO_ID,
        playerVars: { autoplay: 1, mute: 1, playsinline: 1, controls: 0,
          start: WORSHIP_START, end: WORSHIP_END, rel: 0, disablekb: 1,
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
              setReady(true);
              if (pausedRef.current) target.pauseVideo();
            }
            if (data === 0 && !pausedRef.current) {
              target.seekTo(WORSHIP_START, true);
              target.playVideo();
            }
          },
          onError: () => { if (!disposed) { setFailed(true); setReady(false); } },
        },
      });
      player.current = instance;
    }).catch(() => { if (!disposed) setFailed(true); });
    return () => {
      disposed = true;
      instance?.destroy();
      player.current = null;
      container.replaceChildren();
    };
  }, [enabled]);

  const togglePlayback = () => {
    if (!enabled) { setEnabled(true); return; }
    const nextPaused = !paused;
    pausedRef.current = nextPaused;
    setPaused(nextPaused);
    if (nextPaused) player.current?.pauseVideo();
    else player.current?.playVideo();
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

          {/* CTA Buttons */}
          <p className="font-['Nunito_Sans'] text-white/80 text-xs uppercase tracking-widest mb-4 flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[#FF6B35]" />
            Adora con nosotros
          </p>
          <div className="flex flex-wrap gap-4">
            <a
              href={`https://www.youtube.com/watch?v=${WORSHIP_VIDEO_ID}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 text-white font-['Nunito_Sans'] font-700 text-base px-7 py-3.5 rounded flame-gradient hover:opacity-90 transition-opacity shadow-xl shadow-orange-900/40 group"
            >
              <Play className="w-4 h-4 fill-white group-hover:scale-110 transition-transform" />
              Ver servicio completo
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

      {!failed && (
        <div className="absolute bottom-6 right-4 sm:right-8 z-10 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={togglePlayback}
            aria-label={!enabled || paused ? "Reproducir video de fondo" : "Pausar video de fondo"}
            className="flex items-center gap-2 min-h-11 px-3 rounded border border-white/25 bg-black/50 backdrop-blur-sm text-white text-xs hover:bg-black/70"
          >
            {!enabled || paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            {!enabled || paused ? "Reproducir" : "Pausar"}
          </button>
          {enabled && ready && (
            <button
              type="button"
              onClick={toggleSound}
              aria-label={muted ? "Activar sonido" : "Desactivar sonido"}
              className="flex items-center gap-2 min-h-11 px-3 rounded border border-white/25 bg-black/50 backdrop-blur-sm text-white text-xs hover:bg-black/70"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              {muted ? "Sin sonido" : "Con sonido"}
            </button>
          )}
        </div>
      )}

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
