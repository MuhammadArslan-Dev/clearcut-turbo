"use client";

import React, { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useMainVideoProgressTrackerStore } from "../../store/useMainVideoProgressTracker";
import { useVideoPlayerStore } from "../../store/useVideoPlayerStore";

/* ----------------------------------
   Load YouTube IFrame API
----------------------------------- */
export function loadYouTubeAPI(): Promise<void> {
  return new Promise((resolve) => {
    if ((window as any).YT && (window as any).YT.Player) {
      resolve();
      return;
    }

    const existingScript = document.getElementById("youtube-iframe-api");

    if (!existingScript) {
      const tag = document.createElement("script");
      tag.id = "youtube-iframe-api";
      tag.src = "https://www.youtube.com/iframe_api";
      document.body.appendChild(tag);
    }

    (window as any).onYouTubeIframeAPIReady = () => resolve();
  });
}

/* ----------------------------------
   Extract Video ID
----------------------------------- */
function getVideoId(input: string): string | null {
  if (/^[\w-]{11}$/.test(input)) return input;

  try {
    const url = new URL(input);

    if (url.hostname.includes("youtube.com")) {
      if (url.pathname === "/watch") return url.searchParams.get("v");
      if (url.pathname.startsWith("/embed/"))
        return url.pathname.split("/embed/")[1];
    }

    if (url.hostname === "youtu.be") {
      return url.pathname.slice(1);
    }
  } catch {}

  return null;
}

interface VideoCardProps {
  url: string;
  showPlayButton?: boolean;
  onClick?: () => void;
  /** Sampled with the existing 500 ms tick while playing (seconds). Optional. */
  onProgress?: (position: number, duration: number) => void;
  /** Player reached the end. Optional. */
  onEnded?: (duration: number) => void;
}

export default function VideoCard({
  url,
  showPlayButton = true,
  onClick,
  onProgress,
  onEnded,
}: VideoCardProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<any>(null);
  // Mobile: closing the topic view (?topic removed) only slides this pane off
  // screen — it stays mounted, so the YouTube player kept playing behind the
  // chapter list. Pause it whenever the topic view closes (same 899px
  // breakpoint as preparationPage's mobile check).
  const topicParam = useSearchParams().get("topic");
  useEffect(() => {
    if (topicParam !== null || !window.matchMedia("(max-width: 899px)").matches) return;
    try {
      playerRef.current?.pauseVideo?.();
    } catch {
      /* player not ready yet */
    }
  }, [topicParam]);
  const intervalRef = useRef<number | null>(null);
  // Refs, not effect deps: the player must not be rebuilt when a parent
  // re-renders with a new callback identity.
  const onProgressRef = useRef(onProgress);
  const onEndedRef = useRef(onEnded);
  onProgressRef.current = onProgress;
  onEndedRef.current = onEnded;

  const pendingPlayRef = useRef(false);

  const [isReady, setIsReady] = useState(false);
  const [hasClicked, setHasClicked] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { setPlayer } = useVideoPlayerStore();
  const { setProgress, setIsPlaying, reset } =
    useMainVideoProgressTrackerStore();

  /* ---------- Init Player ---------- */
  useEffect(() => {
    setHasClicked(false);
    setIsReady(false);
    setIsLoading(false);

    const videoId = getVideoId(url);
    if (!videoId || !containerRef.current) return;

    let mounted = true;

    loadYouTubeAPI().then(() => {
      if (!mounted) return;

      reset();

      playerRef.current = new (window as any).YT.Player(containerRef.current, {
        videoId,

        playerVars: {
          controls: 1,
          rel: 0,
          playsinline: 1,
          mute: 1,
          modestbranding: 1,
        },

        events: {
          onReady: (event: any) => {
            if (!mounted) return;

            setIsReady(true);
            event.target.mute();
            setPlayer(event.target);
            if (pendingPlayRef.current) {
              event.target.playVideo();
              pendingPlayRef.current = false;
            }
          },

          onStateChange: (event: any) => {
            const state = event.data;

            if (state === (window as any).YT.PlayerState.PLAYING) {
              setIsPlaying(true);
              setIsLoading(false);
              setHasClicked(true);

              event.target.unMute();

              if (!intervalRef.current) {
                intervalRef.current = window.setInterval(() => {
                  const position = playerRef.current?.getCurrentTime() ?? 0;
                  const duration = playerRef.current?.getDuration() ?? 0;
                  setProgress(position, duration);
                  onProgressRef.current?.(position, duration);
                }, 500);
              }
            }

            if (state === (window as any).YT.PlayerState.BUFFERING) {
              setIsLoading(true);
            }

            if (
              state === (window as any).YT.PlayerState.PAUSED ||
              state === (window as any).YT.PlayerState.ENDED
            ) {
              setIsPlaying(false);
            }

            // YT.PlayerState.ENDED === 0 (YouTube IFrame API constant).
            if (state === 0) {
              onEndedRef.current?.(playerRef.current?.getDuration() ?? 0);
            }
          },
        },
      });
    });

    return () => {
      mounted = false;

      if (playerRef.current) {
        playerRef.current.destroy();
      }

      if (intervalRef.current) {
        window.clearInterval(intervalRef.current);
      }
    };
  }, [url, reset, setIsPlaying, setProgress]);

  /* ---------- Play handler ---------- */
  const handlePlay = () => {
    onClick?.();

    setHasClicked(true);
    setIsLoading(true);

    if (isReady) {
      playerRef.current?.playVideo();
    } else {
      pendingPlayRef.current = true;
    }
  };

  /* ---------- Full screen ----------
   * The YouTube control bar has its own full-screen button, but it is missing in
   * phone WebViews and some mobile browsers. This button goes through the
   * browser Fullscreen API on our wrapper; where that is not available (iPhone
   * Safari only allows it on <video>), it falls back to a fixed full-viewport
   * layer so the video can still be enlarged. */
  const t = useTranslations();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [isFull, setIsFull] = useState(false);

  useEffect(() => {
    const onChange = () => {
      const d = document as Document & { webkitFullscreenElement?: Element | null };
      const active = d.fullscreenElement ?? d.webkitFullscreenElement ?? null;
      if (active === wrapRef.current) setIsFull(true);
      else if (!active) setIsFull(false);
    };
    document.addEventListener("fullscreenchange", onChange);
    document.addEventListener("webkitfullscreenchange", onChange);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      document.removeEventListener("webkitfullscreenchange", onChange);
    };
  }, []);

  const toggleFullscreen = async () => {
    const el = wrapRef.current as
      | (HTMLDivElement & { webkitRequestFullscreen?: () => void })
      | null;
    const d = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => void;
    };
    if (!el) return;
    const nativeActive = d.fullscreenElement ?? d.webkitFullscreenElement;
    if (nativeActive) {
      try {
        await (d.exitFullscreen?.() ?? d.webkitExitFullscreen?.());
      } catch {
        /* already left */
      }
      try {
        (screen.orientation as ScreenOrientation & { unlock?: () => void })?.unlock?.();
      } catch {
        /* not supported */
      }
      return;
    }
    if (isFull) {
      setIsFull(false); // leaving the CSS fallback
      return;
    }
    try {
      if (el.requestFullscreen) await el.requestFullscreen();
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
      else throw new Error("no fullscreen api");
      try {
        await (
          screen.orientation as ScreenOrientation & {
            lock?: (o: string) => Promise<void>;
          }
        )?.lock?.("landscape");
      } catch {
        /* orientation lock is optional */
      }
    } catch {
      setIsFull(true); // CSS fallback
    }
  };

  // CSS fallback: stop the page behind from scrolling.
  useEffect(() => {
    if (!isFull) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isFull]);

  return (
    <div
      ref={wrapRef}
      className={
        isFull
          ? "fixed inset-0 z-[1000] bg-black overflow-hidden"
          : "relative aspect-video bg-black overflow-hidden"
      }
    >
      <div ref={containerRef} className="w-full h-full" />

      {/* Full screen button */}
      {hasClicked && (
        <button
          type="button"
          onClick={toggleFullscreen}
          aria-label={t(isFull ? "common.exitFullscreen" : "common.fullscreen")}
          className="absolute top-2 right-2 z-20 w-10 h-10 flex items-center justify-center rounded-full bg-black/50 text-white"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            {isFull ? (
              <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
            ) : (
              <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
            )}
          </svg>
        </button>
      )}

      {/* Loader */}
      {isLoading && hasClicked && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/60 z-20">
          <div className="w-10 h-10 border-4 border-white border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {/* Start Button */}
      {showPlayButton && !hasClicked && (
        <button
          onClick={handlePlay}
          className="absolute inset-0 z-10 flex items-center justify-center bg-black/40 hover:bg-black/50"
        >
          <span className="w-[200px] h-[48px] flex items-center justify-center rounded-full bg-blue-500 text-white font-semibold shadow-lg">
            Start Video
          </span>
        </button>
      )}
    </div>
  );
}
