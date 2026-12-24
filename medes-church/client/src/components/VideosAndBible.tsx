/*
 * VideosAndBible — Urban Revival Design
 * YouTube video player (55%) + RVR1960 Bible reader (45%) side-by-side
 * Tabs: "Más Recientes" (uploads) | "En Vivo" (only when live) |
 *       "Servicios" (past live streams) | "Pastor David" (his sermons)
 * Bible: Spanish book names mapped over English dataset
 *
 * The player keeps itself current: the recent list and the live status come
 * from self-refreshing hooks (see hooks/useYouTubeFeed), so new uploads and
 * live streams appear without a reload.
 *   - The "En Vivo" tab only exists while a stream is active, and the player
 *     switches to it once when the stream starts.
 *   - Videos show a poster first; the YouTube embed only loads on play.
 */

import { useState, useEffect, useRef } from "react";
import {
  Play, ChevronLeft, ChevronRight, BookOpen, SkipBack, SkipForward,
  ExternalLink, Youtube, ChevronDown, User, Clock, Radio
} from "lucide-react";
import { useRecentVideos, useYouTubeLive, type FeedVideo } from "@/hooks/useYouTubeFeed";

const CHANNEL_URL = "https://www.youtube.com/@medeschurch";
const BIBLE_API = "https://raw.githubusercontent.com/thiagobodruk/bible/master/json/es_rvr.json";

type Video = FeedVideo;

interface BibleBook {
  abbrev: string;
  name: string;
  spanishName: string;
  chapters: string[][];
}

// Spanish book name mapping (the JSON has English names but Spanish verse text)
const SPANISH_BOOK_NAMES: Record<string, string> = {
  "Genesis": "Génesis", "Exodus": "Éxodo", "Leviticus": "Levítico",
  "Numbers": "Números", "Deuteronomy": "Deuteronomio", "Joshua": "Josué",
  "Judges": "Jueces", "Ruth": "Rut", "1 Samuel": "1 Samuel",
  "2 Samuel": "2 Samuel", "1 Kings": "1 Reyes", "2 Kings": "2 Reyes",
  "1 Chronicles": "1 Crónicas", "2 Chronicles": "2 Crónicas", "Ezra": "Esdras",
  "Nehemiah": "Nehemías", "Esther": "Ester", "Job": "Job",
  "Psalms": "Salmos", "Proverbs": "Proverbios", "Ecclesiastes": "Eclesiastés",
  "Song of Solomon": "Cantares", "Isaiah": "Isaías", "Jeremiah": "Jeremías",
  "Lamentations": "Lamentaciones", "Ezekiel": "Ezequiel", "Daniel": "Daniel",
  "Hosea": "Oseas", "Joel": "Joel", "Amos": "Amós",
  "Obadiah": "Abdías", "Jonah": "Jonás", "Micah": "Miqueas",
  "Nahum": "Nahúm", "Habakkuk": "Habacuc", "Zephaniah": "Sofonías",
  "Haggai": "Hageo", "Zechariah": "Zacarías", "Malachi": "Malaquías",
  "Matthew": "Mateo", "Mark": "Marcos", "Luke": "Lucas",
  "John": "Juan", "Acts": "Hechos", "Romans": "Romanos",
  "1 Corinthians": "1 Corintios", "2 Corinthians": "2 Corintios",
  "Galatians": "Gálatas", "Ephesians": "Efesios", "Philippians": "Filipenses",
  "Colossians": "Colosenses", "1 Thessalonians": "1 Tesalonicenses",
  "2 Thessalonians": "2 Tesalonicenses", "1 Timothy": "1 Timoteo",
  "2 Timothy": "2 Timoteo", "Titus": "Tito", "Philemon": "Filemón",
  "Hebrews": "Hebreos", "James": "Santiago", "1 Peter": "1 Pedro",
  "2 Peter": "2 Pedro", "1 John": "1 Juan", "2 John": "2 Juan",
  "3 John": "3 Juan", "Jude": "Judas", "Revelation": "Apocalipsis",
};

// 5 most recent videos from MEDES Church (fallback)
const RECENT_VIDEOS: Video[] = [
  { id: "atlMWeepWus", title: "Principios Biblicos Para Salir De La Deuda | David Eghelshi", thumbnail: "https://i.ytimg.com/vi/atlMWeepWus/hqdefault.jpg", published: "Sep 2025", link: "https://www.youtube.com/watch?v=atlMWeepWus" },
  { id: "1ahxA_8Dwww", title: "Se cumplirá en tí | Profeta Ronny Oliveira", thumbnail: "https://i.ytimg.com/vi/1ahxA_8Dwww/hqdefault.jpg", published: "Hace 1 mes", link: "https://www.youtube.com/watch?v=1ahxA_8Dwww" },
  { id: "LrxAvPKaK3E", title: "Noche de Adoracion - Coalo Zamorano", thumbnail: "https://i.ytimg.com/vi/LrxAvPKaK3E/hqdefault.jpg", published: "Hace 2 meses", link: "https://www.youtube.com/watch?v=LrxAvPKaK3E" },
  { id: "Fb338Rpmtfk", title: "Fe Inquebrantable | Pastor David Eghelshi", thumbnail: "https://i.ytimg.com/vi/Fb338Rpmtfk/hqdefault.jpg", published: "Hace 3 meses", link: "https://www.youtube.com/watch?v=Fb338Rpmtfk" },
  { id: "GfhCErhzXb4", title: "El Siempre Estuvo Alli | Profeta Ronny Oliveira", thumbnail: "https://i.ytimg.com/vi/GfhCErhzXb4/hqdefault.jpg", published: "Hace 4 meses", link: "https://www.youtube.com/watch?v=GfhCErhzXb4" },
];

// Pastor David's sermons (fallback until the channel list loads)
const PASTOR_DAVID_VIDEOS: Video[] = [
  { id: "I9qLO60CZzc", title: "Dios Quiere Lo Primero | Pastor David Eghelshi", thumbnail: "https://i.ytimg.com/vi/I9qLO60CZzc/hqdefault.jpg", published: "Popular", link: "https://www.youtube.com/watch?v=I9qLO60CZzc" },
  { id: "AiiGZzUk-RY", title: "La Oración Funciona | Pastor David Eghelshi", thumbnail: "https://i.ytimg.com/vi/AiiGZzUk-RY/hqdefault.jpg", published: "Popular", link: "https://www.youtube.com/watch?v=AiiGZzUk-RY" },
  { id: "aVzJWq43rSQ", title: "El Poder de las Primicias | Pastor David Eghelshi", thumbnail: "https://i.ytimg.com/vi/aVzJWq43rSQ/hqdefault.jpg", published: "Popular", link: "https://www.youtube.com/watch?v=aVzJWq43rSQ" },
  { id: "OyuLFBGBLhs", title: "Dios Desea Bendecirte | Pastor David Eghelshi", thumbnail: "https://i.ytimg.com/vi/OyuLFBGBLhs/hqdefault.jpg", published: "Popular", link: "https://www.youtube.com/watch?v=OyuLFBGBLhs" },
  { id: "2geOJx-1ndY", title: "Renovando Nuestro Servicio | Pastor David Eghelshi", thumbnail: "https://i.ytimg.com/vi/2geOJx-1ndY/hqdefault.jpg", published: "Popular", link: "https://www.youtube.com/watch?v=2geOJx-1ndY" },
];

type VideoTab = "recent" | "live" | "streams" | "pastor";

const TAB_LABEL: Record<Exclude<VideoTab, "live">, string> = {
  recent: "Más reciente",
  streams: "Servicio transmitido",
  pastor: "Pastor David",
};

export default function VideosAndBible() {
  // Default to Pastor David (most popular); switches to live if stream is detected
  const [activeTab, setActiveTab] = useState<VideoTab>("pastor");
  const [selectedVideo, setSelectedVideo] = useState<Video>(PASTOR_DAVID_VIDEOS[0]);
  // The embed is only mounted once the visitor presses play.
  const [playing, setPlaying] = useState(false);
  const [hasNewUpload, setHasNewUpload] = useState(false);

  // Self-refreshing channel data
  const lists = useRecentVideos();
  const fetchedVideos = lists.videos;
  const recentVideos = fetchedVideos.length > 0 ? fetchedVideos : RECENT_VIDEOS;
  const streamVideos = lists.streams ?? [];
  const pastorVideos = lists.pastor?.length > 0 ? lists.pastor : PASTOR_DAVID_VIDEOS;
  const live = useYouTubeLive();
  const liveData = live.isLive && live.videoId
    ? { videoId: live.videoId, title: live.title || "MEDES Church — En Vivo" }
    : null;
  const isLive = liveData !== null;

  // Bible state
  const [bibleData, setBibleData] = useState<BibleBook[]>([]);
  const [loadingBible, setBibleLoading] = useState(true);
  const [selectedBookIdx, setSelectedBookIdx] = useState(42); // Juan = index 42
  const [selectedChapter, setSelectedChapter] = useState(0);
  const [selectedVerse, setSelectedVerse] = useState(0); // 0 = show all
  const [bookSearch, setBookSearch] = useState("");
  const [showBookDropdown, setShowBookDropdown] = useState(false);
  const verseListRef = useRef<HTMLDivElement>(null);
  const verseRefs = useRef<Record<number, HTMLDivElement | null>>({});

  // Jump to the live tab once when a stream starts; leave it when it ends.
  useEffect(() => {
    setActiveTab((tab) => (isLive ? "live" : tab === "live" ? "recent" : tab));
  }, [isLive]);

  // Flag the "recent" tab when a new upload arrives while the page is open.
  const newestId = fetchedVideos[0]?.id;
  const knownNewestId = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!newestId) return;
    if (knownNewestId.current && knownNewestId.current !== newestId) setHasNewUpload(true);
    knownNewestId.current = newestId;
  }, [newestId]);

  // Fetch Bible data
  useEffect(() => {
    const fetchBible = async () => {
      try {
        const res = await fetch(BIBLE_API);
        const buffer = await res.arrayBuffer();
        const text = new TextDecoder("utf-8").decode(buffer).replace(/^\uFEFF/, "");
        const raw = JSON.parse(text);
        const enriched: BibleBook[] = raw.map((b: any) => ({
          ...b,
          spanishName: SPANISH_BOOK_NAMES[b.name] || b.name,
        }));
        setBibleData(enriched);
      } catch (err) {
        console.error("Bible fetch failed:", err);
      } finally {
        setBibleLoading(false);
      }
    };
    fetchBible();
  }, []);

  const currentBook = bibleData[selectedBookIdx];
  const currentChapterVerses = currentBook?.chapters[selectedChapter] || [];
  const totalChapters = currentBook?.chapters.length || 0;

  const filteredBooks = bibleData.filter((b) =>
    b.spanishName.toLowerCase().includes(bookSearch.toLowerCase()) ||
    b.name.toLowerCase().includes(bookSearch.toLowerCase())
  );

  const handleBookSelect = (idx: number) => {
    setSelectedBookIdx(idx);
    setSelectedChapter(0);
    setSelectedVerse(0);
    setBookSearch("");
    setShowBookDropdown(false);
  };

  const handleChapterChange = (chapterIdx: number) => {
    setSelectedChapter(chapterIdx);
    setSelectedVerse(0);
  };

  const handleVerseChange = (verseNum: number) => {
    setSelectedVerse(verseNum);
  };

  const handleTabChange = (tab: VideoTab) => {
    setActiveTab(tab);
    setPlaying(false);
    if (tab === "recent") { setSelectedVideo(recentVideos[0]); setHasNewUpload(false); }
    if (tab === "streams" && streamVideos[0]) setSelectedVideo(streamVideos[0]);
    if (tab === "pastor") setSelectedVideo(pastorVideos[0]);
    // "live" tab uses the iframe directly — no selectedVideo needed
  };

  // Picking a video is a tap, so it can start playing right away.
  const handleVideoSelect = (video: Video) => {
    setSelectedVideo(video);
    setPlaying(true);
  };

  const prevChapter = () => {
    if (selectedChapter > 0) handleChapterChange(selectedChapter - 1);
  };

  const nextChapter = () => {
    if (selectedChapter < totalChapters - 1) handleChapterChange(selectedChapter + 1);
  };

  const allVerses = currentChapterVerses.map((v, i) => ({ verse: v, num: i + 1 }));

  // Scroll to selected verse when it changes
  useEffect(() => {
    if (selectedVerse > 0 && verseRefs.current[selectedVerse]) {
      verseRefs.current[selectedVerse]?.scrollIntoView({ behavior: "smooth", block: "center" });
    } else if (verseListRef.current) {
      verseListRef.current.scrollTop = 0;
    }
  }, [selectedVerse, selectedChapter, selectedBookIdx]);

  // Playlist for the non-live tabs
  const currentTabVideos =
    activeTab === "recent" ? recentVideos : activeTab === "streams" ? streamVideos : pastorVideos;
  const selectedIndex = currentTabVideos.findIndex((video) => video.id === selectedVideo.id);
  const stepVideo = (step: number) => {
    const next = currentTabVideos[selectedIndex + step];
    if (next) handleVideoSelect(next);
  };
  const onLiveTab = activeTab === "live" && liveData !== null;
  const posterUrl = `https://i.ytimg.com/vi/${onLiveTab ? liveData.videoId : selectedVideo.id}/hqdefault.jpg`;

  return (
    <section id="predicas" className="bg-[#0F0F0F] py-16 lg:py-24">
      <div className="container">
        {/* Section Header */}
        <div className="flex items-end justify-between mb-10">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-0.5 flame-gradient" />
              <span className="text-[#FF6B35] font-['Nunito_Sans'] text-sm font-600 tracking-widest uppercase">
                Predicas & Biblia
              </span>
            </div>
            <h2 className="font-['Oswald'] font-700 text-4xl lg:text-5xl text-white uppercase tracking-tight">
              La Palabra
            </h2>
          </div>
          <a
            href={CHANNEL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:flex items-center gap-2 text-white/60 hover:text-white font-['Nunito_Sans'] text-sm font-600 transition-colors group"
          >
            <Youtube className="w-4 h-4 text-red-500" />
            Ver Canal
            <ExternalLink className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
          </a>
        </div>

        {/* Main Layout: Video + Bible */}
        <div className="flex flex-col xl:flex-row gap-6">
          {/* LEFT: Video Player + Tabs + Playlist (55%) */}
          <div className="xl:w-[55%] min-w-0 flex flex-col gap-5">

            {/* Main Player */}
            <div className="relative">
              {/* Ambient glow picked up from the current video */}
              <img
                src={posterUrl}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 w-full h-full object-cover scale-95 blur-3xl opacity-40 pointer-events-none"
              />
              <div className="relative bg-black rounded-2xl overflow-hidden aspect-video ring-1 ring-white/10 shadow-2xl shadow-black/60">
                {onLiveTab ? (
                  <iframe
                    key={`live-${liveData.videoId}`}
                    src={`https://www.youtube.com/embed/${liveData.videoId}?autoplay=1&rel=0&playsinline=1`}
                    title={liveData.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                    className="w-full h-full"
                  />
                ) : playing ? (
                  <iframe
                    key={selectedVideo.id}
                    src={`https://www.youtube.com/embed/${selectedVideo.id}?autoplay=1&rel=0&playsinline=1`}
                    title={selectedVideo.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                    className="w-full h-full"
                  />
                ) : (
                  /* Poster — the embed loads when the visitor presses play */
                  <button
                    type="button"
                    onClick={() => setPlaying(true)}
                    aria-label={`Reproducir: ${selectedVideo.title}`}
                    className="group absolute inset-0 w-full h-full text-left"
                  >
                    <img
                      key={selectedVideo.id}
                      src={`https://i.ytimg.com/vi/${selectedVideo.id}/hq720.jpg`}
                      onError={(e) => {
                        // Older uploads have no HD thumbnail.
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = posterUrl;
                      }}
                      alt=""
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                    />
                    <span className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-black/30" />
                    <span className="absolute top-3 left-3 sm:top-4 sm:left-4 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/50 backdrop-blur-md border border-white/10 text-white/80 font-['Nunito_Sans'] font-600 text-[11px] uppercase tracking-widest">
                      {TAB_LABEL[activeTab === "live" ? "recent" : activeTab]}
                    </span>
                    <span className="absolute inset-0 flex items-center justify-center">
                      <span className="relative flex items-center justify-center w-16 h-16 sm:w-20 sm:h-20 rounded-full flame-gradient shadow-2xl shadow-orange-900/60 transition-transform duration-300 group-hover:scale-110 group-active:scale-95">
                        <span className="absolute inset-0 rounded-full border border-white/40 motion-safe:animate-ping opacity-40" />
                        <Play className="w-6 h-6 sm:w-8 sm:h-8 fill-white text-white ml-1" />
                      </span>
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* Now playing bar */}
            <div className="flex items-center gap-3 px-1">
              <div className="flex-1 min-w-0">
                {onLiveTab ? (
                  <>
                    <p className="flex items-center gap-2 text-red-400 font-['Nunito_Sans'] font-700 text-xs uppercase tracking-widest mb-1">
                      <span className="relative flex w-2 h-2">
                        <span className="absolute inset-0 bg-red-500 rounded-full animate-ping opacity-75" />
                        <span className="relative w-2 h-2 bg-red-500 rounded-full" />
                      </span>
                      En vivo ahora
                    </p>
                    <h3 className="font-['Oswald'] font-600 text-white text-xl leading-tight line-clamp-2">
                      {liveData.title}
                    </h3>
                  </>
                ) : (
                  <>
                    <h3 className="font-['Oswald'] font-600 text-white text-xl leading-tight line-clamp-2">
                      {selectedVideo.title}
                    </h3>
                    {selectedVideo.published && (
                      <p className="flex items-center gap-1.5 text-white/40 font-['Nunito_Sans'] text-sm mt-1">
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        {selectedVideo.published}
                      </p>
                    )}
                  </>
                )}
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                {!onLiveTab && (
                  <>
                    <button
                      type="button"
                      onClick={() => stepVideo(-1)}
                      disabled={selectedIndex <= 0}
                      aria-label="Video anterior"
                      className="flex items-center justify-center w-11 h-11 rounded-full bg-white/5 border border-white/10 text-white/70 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                    >
                      <SkipBack className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => stepVideo(1)}
                      disabled={selectedIndex >= currentTabVideos.length - 1}
                      aria-label="Video siguiente"
                      className="flex items-center justify-center w-11 h-11 rounded-full bg-white/5 border border-white/10 text-white/70 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                    >
                      <SkipForward className="w-4 h-4" />
                    </button>
                  </>
                )}
                <a
                  href={`https://www.youtube.com/watch?v=${onLiveTab ? liveData.videoId : selectedVideo.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Abrir en YouTube"
                  className="flex items-center justify-center gap-2 h-11 px-4 rounded-full bg-white/5 border border-white/10 text-white/70 hover:text-white hover:bg-white/10 font-['Nunito_Sans'] font-600 text-sm transition-all"
                >
                  <Youtube className="w-4 h-4 text-red-500" />
                  <span className="hidden sm:inline">YouTube</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex gap-1 bg-white/5 rounded-full p-1 border border-white/10 overflow-x-auto">
              {/* Más Recientes */}
              <button
                onClick={() => handleTabChange("recent")}
                className={`relative flex-1 flex items-center justify-center gap-1.5 sm:gap-2 min-h-11 px-3 whitespace-nowrap rounded-full font-['Nunito_Sans'] font-600 text-xs sm:text-sm transition-all ${
                  activeTab === "recent"
                    ? "flame-gradient text-white shadow-md"
                    : "text-white/50 hover:text-white"
                }`}
              >
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Más Recientes</span>
                <span className="sm:hidden">Recientes</span>
                {hasNewUpload && activeTab !== "recent" && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#FF6B35] text-white text-[10px] font-700 uppercase leading-none">
                    Nuevo
                  </span>
                )}
              </button>

              {/* En Vivo — only rendered when the channel is live */}
              {isLive && (
                <button
                  onClick={() => handleTabChange("live")}
                  className={`flex-1 flex items-center justify-center gap-1.5 sm:gap-2 min-h-11 px-3 whitespace-nowrap rounded-full font-['Nunito_Sans'] font-600 text-xs sm:text-sm transition-all ${
                    activeTab === "live"
                      ? "bg-red-600 text-white shadow-md"
                      : "text-red-400 hover:text-red-300 hover:bg-red-500/10"
                  }`}
                >
                  <span className="relative flex-shrink-0 w-2 h-2">
                    <span className="absolute inset-0 bg-red-500 rounded-full animate-ping opacity-75" />
                    <span className={`relative block w-2 h-2 rounded-full ${activeTab === "live" ? "bg-white" : "bg-red-500"}`} />
                  </span>
                  <span className="hidden sm:inline">En Vivo Ahora</span>
                  <span className="sm:hidden">En Vivo</span>
                </button>
              )}

              {/* Servicios — past live streams, listed separately like on YouTube */}
              {streamVideos.length > 0 && (
                <button
                  onClick={() => handleTabChange("streams")}
                  className={`flex-1 flex items-center justify-center gap-1.5 sm:gap-2 min-h-11 px-3 whitespace-nowrap rounded-full font-['Nunito_Sans'] font-600 text-xs sm:text-sm transition-all ${
                    activeTab === "streams"
                      ? "flame-gradient text-white shadow-md"
                      : "text-white/50 hover:text-white"
                  }`}
                >
                  <Radio className="w-3.5 h-3.5 shrink-0" />
                  Servicios
                </button>
              )}

              {/* Pastor David */}
              <button
                onClick={() => handleTabChange("pastor")}
                className={`flex-1 flex items-center justify-center gap-1.5 sm:gap-2 min-h-11 px-3 whitespace-nowrap rounded-full font-['Nunito_Sans'] font-600 text-xs sm:text-sm transition-all ${
                  activeTab === "pastor"
                    ? "flame-gradient text-white shadow-md"
                    : "text-white/50 hover:text-white"
                }`}
              >
                <User className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Pastor David</span>
                <span className="sm:hidden">P. David</span>
              </button>
            </div>

            {/* Playlist — swipeable row, hidden on the live tab */}
            {!onLiveTab && (
              <div className="flex gap-3 overflow-x-auto snap-x pb-3 -mx-1 px-1">
                {currentTabVideos.map((video) => {
                  const selected = selectedVideo.id === video.id;
                  return (
                    <button
                      key={video.id}
                      type="button"
                      onClick={() => handleVideoSelect(video)}
                      aria-current={selected}
                      className="group snap-start flex-shrink-0 w-40 sm:w-48 text-left"
                    >
                      <div className={`relative rounded-xl overflow-hidden aspect-video bg-[#1A1A1A] transition-all ${
                        selected ? "ring-2 ring-[#FF6B35]" : "ring-1 ring-white/10 group-hover:ring-white/30"
                      }`}>
                        <img
                          src={video.thumbnail}
                          alt=""
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                          loading="lazy"
                        />
                        <div className={`absolute inset-0 transition-colors ${selected ? "bg-black/50" : "bg-black/20 group-hover:bg-black/0"}`} />
                        {selected ? (
                          <span className="absolute inset-0 flex items-center justify-center text-white font-['Nunito_Sans'] font-700 text-[11px] uppercase tracking-widest">
                            {playing ? "Reproduciendo" : "Seleccionado"}
                          </span>
                        ) : (
                          <span className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                            <span className="w-9 h-9 rounded-full flame-gradient flex items-center justify-center shadow-lg">
                              <Play className="w-4 h-4 fill-white text-white ml-0.5" />
                            </span>
                          </span>
                        )}
                      </div>
                      <p className={`mt-2 font-['Nunito_Sans'] font-600 text-xs leading-snug line-clamp-2 transition-colors ${
                        selected ? "text-white" : "text-white/70 group-hover:text-white"
                      }`}>
                        {video.title}
                      </p>
                      {video.published && (
                        <p className="mt-0.5 text-white/35 font-['Nunito_Sans'] text-[11px]">{video.published}</p>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Channel CTA */}
            <a
              href={CHANNEL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 py-3 rounded-full border border-white/10 hover:border-[#FF6B35]/50 text-white/60 hover:text-white font-['Nunito_Sans'] text-sm font-600 transition-all group"
            >
              <Youtube className="w-4 h-4 text-red-500" />
              Ver todos los videos en YouTube
              <ExternalLink className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </a>
          </div>

          {/* RIGHT: Bible Reader (45%) */}
          <div
            id="biblia"
            className="xl:w-[45%] bg-[#141414] rounded-xl border border-white/8 flex flex-col overflow-hidden"
            style={{ minHeight: "600px", maxHeight: "780px" }}
          >
            {/* Bible Header */}
            <div className="px-5 pt-5 pb-4 border-b border-white/8">
              <div className="flex items-center gap-2 mb-4">
                <BookOpen className="w-4 h-4 text-[#FF6B35]" />
                <span className="font-['Oswald'] font-600 text-white text-lg uppercase tracking-wide">
                  Biblia RVR 1960
                </span>
              </div>

              {/* Book Selector */}
              <div className="relative mb-3">
                <button
                  onClick={() => setShowBookDropdown(!showBookDropdown)}
                  className="w-full flex items-center justify-between px-3 py-2.5 bg-[#1A1A1A] border border-white/10 rounded-lg text-white font-['Nunito_Sans'] text-sm hover:border-white/20 transition-colors"
                >
                  <span className="font-600">{currentBook?.spanishName || "Seleccionar libro"}</span>
                  <ChevronDown className={`w-4 h-4 text-white/50 transition-transform ${showBookDropdown ? "rotate-180" : ""}`} />
                </button>

                {showBookDropdown && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-[#1E1E1E] border border-white/10 rounded-lg shadow-2xl z-20 overflow-hidden">
                    <div className="p-2 border-b border-white/8">
                      <input
                        type="text"
                        placeholder="Buscar libro..."
                        value={bookSearch}
                        onChange={(e) => setBookSearch(e.target.value)}
                        className="w-full bg-[#141414] border border-white/10 rounded px-3 py-2 text-white text-sm font-['Nunito_Sans'] placeholder-white/30 focus:outline-none focus:border-[#FF6B35]/50"
                        autoFocus
                      />
                    </div>
                    <div className="max-h-48 overflow-y-auto">
                      {filteredBooks.map((book) => {
                        const realIdx = bibleData.findIndex((b) => b.abbrev === book.abbrev);
                        return (
                          <button
                            key={book.abbrev}
                            onClick={() => handleBookSelect(realIdx)}
                            className={`w-full text-left px-4 py-2 text-sm font-['Nunito_Sans'] transition-colors ${
                              realIdx === selectedBookIdx
                                ? "bg-[#FF6B35]/20 text-[#FF6B35]"
                                : "text-white/70 hover:bg-white/5 hover:text-white"
                            }`}
                          >
                            {book.spanishName}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Chapter + Verse Dropdowns */}
              <div className="flex items-center gap-2">
                {/* Prev chapter */}
                <button
                  onClick={prevChapter}
                  disabled={selectedChapter === 0}
                  className="p-2 rounded bg-[#1A1A1A] border border-white/10 text-white/60 hover:text-white hover:border-white/20 disabled:opacity-30 disabled:cursor-not-allowed transition-all flex-shrink-0"
                  title="Capítulo anterior"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                {/* Chapter dropdown */}
                <div className="flex-1">
                  <label className="block text-white/30 font-['Nunito_Sans'] text-[10px] uppercase tracking-widest mb-1">Capítulo</label>
                  <select
                    value={selectedChapter}
                    onChange={(e) => handleChapterChange(Number(e.target.value))}
                    className="w-full bg-[#1A1A1A] border border-white/10 rounded-lg px-3 py-2 text-white font-['Nunito_Sans'] font-600 text-sm focus:outline-none focus:border-[#FF6B35]/50 transition-colors appearance-none cursor-pointer"
                  >
                    {Array.from({ length: totalChapters }, (_, i) => (
                      <option key={i} value={i} className="bg-[#1A1A1A]">
                        {i + 1}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Verse dropdown */}
                <div className="flex-1">
                  <label className="block text-white/30 font-['Nunito_Sans'] text-[10px] uppercase tracking-widest mb-1">Versículo</label>
                  <select
                    value={selectedVerse}
                    onChange={(e) => handleVerseChange(Number(e.target.value))}
                    className="w-full bg-[#1A1A1A] border border-white/10 rounded-lg px-3 py-2 text-white font-['Nunito_Sans'] font-600 text-sm focus:outline-none focus:border-[#FF6B35]/50 transition-colors appearance-none cursor-pointer"
                  >
                    <option value={0} className="bg-[#1A1A1A]">Todos</option>
                    {allVerses.map(({ num }) => (
                      <option key={num} value={num} className="bg-[#1A1A1A]">
                       {num}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Next chapter */}
                <button
                  onClick={nextChapter}
                  disabled={selectedChapter >= totalChapters - 1}
                  className="p-2 rounded bg-[#1A1A1A] border border-white/10 text-white/60 hover:text-white hover:border-white/20 disabled:opacity-30 disabled:cursor-not-allowed transition-all flex-shrink-0 mt-5"
                  title="Siguiente capítulo"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Reference bar */}
            <div className="px-5 py-2.5 border-b border-white/5 flex items-center justify-between">
              <span className="text-[#FF6B35] font-['Oswald'] font-500 text-sm uppercase tracking-widest">
                {currentBook?.spanishName} {selectedChapter + 1}{selectedVerse > 0 ? `:${selectedVerse}` : ""}
              </span>
              {selectedVerse > 0 && (
                <button
                  onClick={() => setSelectedVerse(0)}
                  className="text-white/30 hover:text-white/60 font-['Nunito_Sans'] text-xs transition-colors"
                >
                  Ver todo el capítulo
                </button>
              )}
            </div>

            {/* Verses */}
            <div ref={verseListRef} className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
              {loadingBible ? (
                <div className="space-y-3">
                  {[...Array(8)].map((_, i) => (
                    <div key={i} className="flex gap-3">
                      <div className="w-6 h-4 bg-white/10 rounded animate-pulse flex-shrink-0 mt-1" />
                      <div className="flex-1 space-y-1.5">
                        <div className="h-3.5 bg-white/10 rounded animate-pulse" />
                        <div className="h-3.5 bg-white/10 rounded animate-pulse w-4/5" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                allVerses.map(({ verse, num }) => (
                  <div
                    key={num}
                    ref={(el) => { verseRefs.current[num] = el; }}
                    className={`flex gap-3 group rounded-lg px-2 py-1.5 -mx-2 transition-all ${
                      selectedVerse === num
                        ? "bg-[#FF6B35]/10 ring-1 ring-[#FF6B35]/30"
                        : "hover:bg-white/3"
                    } ${
                      selectedVerse > 0 && selectedVerse !== num
                        ? "opacity-30"
                        : "opacity-100"
                    }`}
                    onClick={() => handleVerseChange(selectedVerse === num ? 0 : num)}
                    style={{ cursor: "pointer" }}
                  >
                    <span className={`font-['Oswald'] font-500 text-xs mt-1.5 flex-shrink-0 w-5 text-right transition-colors ${
                      selectedVerse === num ? "text-[#FF6B35]" : "text-[#FF6B35]/70"
                    }`}>
                      {num}
                    </span>
                    <p className="bible-text text-sm leading-relaxed">{verse}</p>
                  </div>
                ))
              )}
              {!loadingBible && allVerses.length === 0 && (
                <p className="text-white/30 font-['Nunito_Sans'] text-sm text-center py-8">
                  No hay versículos disponibles
                </p>
              )}
            </div>

            {/* Bible Footer */}
            <div className="px-5 py-3 border-t border-white/8 flex items-center justify-between">
              <span className="text-white/30 font-['Nunito_Sans'] text-xs">Reina-Valera 1960</span>
              <span className="text-white/30 font-['Nunito_Sans'] text-xs">
                {currentChapterVerses.length} versículos
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
