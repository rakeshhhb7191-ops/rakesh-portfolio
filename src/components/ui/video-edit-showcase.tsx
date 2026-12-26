"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, Pause, Play, Volume2, VolumeX } from "lucide-react";
import {
  clampSeekProgress,
  formatTimecode,
  isAutoplayNotAllowedError,
  normalizeMediaVideoUrl,
  resolveTumbleVideoMuted,
  wrapSlideIndex,
} from "@/src/utils/portfolioMath";
import {
  preloadMediaImages,
  releaseVideoElement,
  useIsTabHidden,
} from "@/src/utils/useViewportActive";

export interface VideoEditSlide {
  id: string;
  poster: string;
  videoUrl?: string;
  hasAudio?: boolean;
  alt: string;
  objectPosition?: string;
  fit?: "cover" | "contain";
}

export interface VideoEditShowcaseProps {
  slides: VideoEditSlide[];
  paused?: boolean;
  reducedMotion?: boolean;
}

export default function VideoEditShowcase({
  slides,
  paused = false,
  reducedMotion = false,
}: VideoEditShowcaseProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const trackRef = React.useRef<HTMLDivElement | null>(null);
  const lastWheelAtRef = React.useRef(0);
  const dragStartXRef = React.useRef<number | null>(null);

  const [activeIndex, setActiveIndex] = React.useState(0);
  const [isUserPaused, setIsUserPaused] = React.useState(false);
  const [userMuted, setUserMuted] = React.useState(false);
  const [autoplayBlockedAudio, setAutoplayBlockedAudio] = React.useState(false);
  const [videoReady, setVideoReady] = React.useState(false);
  const [isBuffering, setIsBuffering] = React.useState(false);
  const [currentTime, setCurrentTime] = React.useState(0);
  const [duration, setDuration] = React.useState(0);
  const [isScrubbing, setIsScrubbing] = React.useState(false);

  const total = slides.length;
  const tabHidden = useIsTabHidden();
  const activeSlide = slides[activeIndex] ?? slides[0];
  const playableUrl = normalizeMediaVideoUrl(activeSlide?.videoUrl);
  const hasVideo = Boolean(playableUrl);
  const isEffectivePaused = paused || tabHidden || isUserPaused;

  const isMuted = resolveTumbleVideoMuted(
    activeSlide?.hasAudio,
    userMuted,
    autoplayBlockedAudio
  );

  const stepBy = React.useCallback(
    (delta: number) => {
      if (total <= 1) return;
      setActiveIndex((prev) => wrapSlideIndex(prev + delta, total));
    },
    [total]
  );

  // Reset timeline counters when changing reel and avoid buffering flash on cached videos
  React.useLayoutEffect(() => {
    const vid = videoRef.current;
    const ready = Boolean(vid && vid.readyState >= 2);
    setVideoReady(ready);
    setIsBuffering(Boolean(playableUrl) && !ready);
    setCurrentTime(0);
    setDuration(vid && Number.isFinite(vid.duration) ? vid.duration : 0);
    setIsUserPaused(false);
  }, [activeIndex, playableUrl]);

  React.useEffect(() => {
    if (paused || tabHidden || total <= 1) return;
    const prevSlide = slides[wrapSlideIndex(activeIndex - 1, total)];
    const nextSlide = slides[wrapSlideIndex(activeIndex + 1, total)];
    preloadMediaImages([prevSlide?.poster, nextSlide?.poster]);
  }, [activeIndex, paused, slides, tabHidden, total]);

  React.useEffect(() => {
    return () => {
      releaseVideoElement(videoRef.current);
    };
  }, []);

  // Manage single active <video> playback cleanly
  React.useEffect(() => {
    const vid = videoRef.current;
    if (!vid || !playableUrl) return;

    vid.muted = isMuted;

    if (isEffectivePaused) {
      if (!vid.paused) vid.pause();
      return;
    }

    const p = vid.play();
    if (p && typeof p.catch === "function") {
      p.catch((err: unknown) => {
        if (!vid.muted && isAutoplayNotAllowedError(err)) {
          setAutoplayBlockedAudio(true);
          vid.muted = true;
          vid.play().catch(() => {});
        }
      });
    }
  }, [isEffectivePaused, isMuted, playableUrl]);

  // Native non-passive wheel listener to step reels cleanly
  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(delta) < 16) return;
      const now = performance.now();
      if (now - lastWheelAtRef.current < 260) return;
      lastWheelAtRef.current = now;
      stepBy(delta > 0 ? 1 : -1);
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, [stepBy]);

  const seekToClientX = (clientX: number) => {
    const track = trackRef.current;
    const vid = videoRef.current;
    if (!track || !vid || !duration) return;
    const rect = track.getBoundingClientRect();
    const ratio = clampSeekProgress((clientX - rect.left) / Math.max(1, rect.width));
    const targetSec = ratio * duration;
    vid.currentTime = targetSec;
    setCurrentTime(targetSec);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      e.stopPropagation();
      stepBy(1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      e.stopPropagation();
      stepBy(-1);
    } else if (e.key === " " && hasVideo) {
      e.preventDefault();
      e.stopPropagation();
      setIsUserPaused((p) => !p);
    }
  };

  const progressRatio = duration > 0 ? clampSeekProgress(currentTime / duration) : 0;

  return (
    <div
      ref={containerRef}
      role="region"
      aria-roledescription="carousel"
      aria-label="Videography and video editing reel showcase"
      data-testid="video-edit-showcase"
      data-slide-index={activeIndex}
      data-slide-total={total}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement | null)?.closest('[data-ve-control="true"]')) return;
        dragStartXRef.current = e.clientX;
      }}
      onPointerUp={(e) => {
        if (dragStartXRef.current === null) return;
        const dx = e.clientX - dragStartXRef.current;
        dragStartXRef.current = null;
        if (dx < -44) stepBy(1);
        else if (dx > 44) stepBy(-1);
      }}
      className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#0a0e14] text-white select-none outline-none px-5 pt-4 pb-3"
    >
      {/* Subtle studio slate vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_75%_65%_at_50%_46%,rgba(34,76,108,0.28)_0%,rgba(8,12,17,0.96)_100%)]"
      />

      {/* Center screening monitor */}
      <div className="relative z-10 flex flex-1 min-h-0 w-full items-center justify-center py-1">
        <div
          className="relative w-full max-w-[780px] aspect-[16/9] max-h-full overflow-hidden rounded-lg border border-white/15 bg-[#05070a] shadow-[0_24px_60px_rgba(0,0,0,0.65)]"
          onClick={() => {
            if (autoplayBlockedAudio) setAutoplayBlockedAudio(false);
            if (hasVideo) setIsUserPaused((p) => !p);
          }}
        >
          {/* Instant crisp poster frame underneath video */}
          {activeSlide?.poster && (
            <img
              key={activeSlide.id}
              src={activeSlide.poster}
              alt={activeSlide.alt}
              decoding="async"
              referrerPolicy="no-referrer"
              draggable={false}
              onError={(e) => {
                e.currentTarget.style.opacity = "0";
              }}
              style={{ objectPosition: activeSlide.objectPosition ?? "50% 50%" }}
              className={`h-full w-full ${
                activeSlide.fit === "contain" ? "object-contain" : "object-cover"
              }`}
            />
          )}

          {/* Single active video decoder */}
          {hasVideo && playableUrl && (
            <video
              key={activeSlide.id}
              ref={videoRef}
              src={playableUrl}
              poster={activeSlide.poster}
              muted={isMuted}
              loop
              playsInline
              preload="auto"
              onError={() => {
                setVideoReady(false);
                setIsBuffering(false);
              }}
              onLoadedMetadata={(e) => {
                const vid = e.currentTarget;
                if (Number.isFinite(vid.duration)) setDuration(vid.duration);
              }}
              onCanPlay={(e) => {
                setVideoReady(true);
                setIsBuffering(false);
                const vid = e.currentTarget;
                if (!isEffectivePaused && vid.paused) {
                  vid.muted = isMuted;
                  vid.play().catch((err: unknown) => {
                    if (!vid.muted && isAutoplayNotAllowedError(err)) {
                      setAutoplayBlockedAudio(true);
                      vid.muted = true;
                      vid.play().catch(() => {});
                    }
                  });
                }
              }}
              onCanPlayThrough={(e) => {
                setVideoReady(true);
                setIsBuffering(false);
                const vid = e.currentTarget;
                if (!isEffectivePaused && vid.paused) {
                  vid.muted = isMuted;
                  vid.play().catch(() => {});
                }
              }}
              onPlaying={() => {
                setVideoReady(true);
                setIsBuffering(false);
              }}
              onWaiting={(e) => {
                if (e.currentTarget.readyState < 3 && !isEffectivePaused) {
                  setIsBuffering(true);
                }
              }}
              onStalled={(e) => {
                if (e.currentTarget.readyState < 3 && !isEffectivePaused) {
                  setIsBuffering(true);
                }
              }}
              onTimeUpdate={(e) => {
                setIsBuffering(false);
                if (!isScrubbing) {
                  setCurrentTime(e.currentTarget.currentTime);
                }
              }}
              style={{
                opacity: videoReady ? 1 : 0,
                objectPosition: activeSlide.objectPosition ?? "50% 50%",
              }}
              className={`absolute inset-0 h-full w-full ${
                activeSlide.fit === "contain" ? "object-contain" : "object-cover"
              } ${reducedMotion ? "" : "transition-opacity duration-300"}`}
            />
          )}

          {hasVideo && isBuffering && !isEffectivePaused && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-3 right-3 z-20 inline-flex items-center gap-1.5 rounded-full bg-black/65 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/90 backdrop-blur-sm border border-white/15"
            >
              <span className="h-2 w-2 rounded-full border border-[#8cd0fa] border-t-transparent animate-spin" />
              Buffering
            </div>
          )}

          {/* Tactile bottom timeline scrubber strip when reel is a video */}
          {hasVideo && (
            <div
              data-ve-control="true"
              onClick={(e) => e.stopPropagation()}
              className="absolute inset-x-0 bottom-0 z-20 flex items-center gap-3 px-4 py-2.5 bg-gradient-to-t from-black/85 via-black/45 to-transparent"
            >
              <button
                type="button"
                data-ve-control="true"
                aria-label={isEffectivePaused ? "Play video reel" : "Pause video reel"}
                onClick={() => {
                  if (autoplayBlockedAudio) setAutoplayBlockedAudio(false);
                  setIsUserPaused((p) => !p);
                }}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white hover:text-[#0a0e14] transition-colors cursor-pointer"
              >
                {isEffectivePaused ? (
                  <Play className="h-3.5 w-3.5 translate-x-[0.5px]" aria-hidden="true" />
                ) : (
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>

              {/* Scrubbable NLE timeline bar */}
              <div
                ref={trackRef}
                role="slider"
                tabIndex={0}
                aria-label="Video timeline scrubber"
                aria-valuemin={0}
                aria-valuemax={Math.round(duration || 100)}
                aria-valuenow={Math.round(currentTime)}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setIsScrubbing(true);
                  seekToClientX(e.clientX);
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // Ignore capture errors
                  }
                }}
                onPointerMove={(e) => {
                  if (!isScrubbing) return;
                  seekToClientX(e.clientX);
                }}
                onPointerUp={(e) => {
                  if (!isScrubbing) return;
                  setIsScrubbing(false);
                  try {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  } catch {
                    // ignore
                  }
                }}
                className="relative flex-1 h-5 flex items-center cursor-pointer group"
              >
                <div className="relative h-1 w-full rounded-full bg-white/25 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#8cd0fa]"
                    style={{ width: `${(progressRatio * 100).toFixed(2)}%` }}
                  />
                </div>
                <span
                  aria-hidden="true"
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-2.5 w-2.5 rounded-full bg-white shadow transition-transform group-hover:scale-125"
                  style={{ left: `${(progressRatio * 100).toFixed(2)}%` }}
                />
              </div>

              <span className="text-[11px] font-mono tabular-nums text-white/85 shrink-0">
                {formatTimecode(currentTime)} / {formatTimecode(duration)}
              </span>

              {activeSlide?.hasAudio !== false && (
                <button
                  type="button"
                  data-ve-control="true"
                  aria-label={isMuted ? "Unmute video reel" : "Mute video reel"}
                  onClick={() => {
                    setAutoplayBlockedAudio(false);
                    setUserMuted((prev) => !prev);
                  }}
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white hover:text-[#0a0e14] transition-colors cursor-pointer"
                >
                  {isMuted ? (
                    <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Minimalist footer: counting number and arrows only */}
      <div className="relative z-10 flex items-center justify-between gap-4 pt-2">
        <button
          type="button"
          data-ve-control="true"
          aria-label="Previous video edit"
          onClick={() => {
            if (autoplayBlockedAudio) setAutoplayBlockedAudio(false);
            stepBy(-1);
          }}
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur-sm transition-colors hover:bg-white hover:text-[#0a0e14] cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>

        <div
          className="text-center text-[13px] font-bold tracking-[0.14em] text-white/95 tabular-nums"
          data-testid="video-edit-counter"
        >
          {String(activeIndex + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
        </div>

        <button
          type="button"
          data-ve-control="true"
          aria-label="Next video edit"
          onClick={() => {
            if (autoplayBlockedAudio) setAutoplayBlockedAudio(false);
            stepBy(1);
          }}
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur-sm transition-colors hover:bg-white hover:text-[#0a0e14] cursor-pointer"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
