"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, Volume2, VolumeX } from "lucide-react";
import {
  computeCircularOffset,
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

export interface StudioPreviewSlide {
  id: string;
  image: string;
  videoUrl?: string;
  hasAudio?: boolean;
  alt: string;
  title?: string;
  caption?: string;
  orientation?: "portrait" | "landscape";
  fit?: "cover" | "contain";
  bgColor?: string;
}

export interface StudioPreviewStageProps {
  slides: StudioPreviewSlide[];
  paused?: boolean;
  reducedMotion?: boolean;
}

export default function StudioPreviewStage({
  slides,
  paused = false,
  reducedMotion = false,
}: StudioPreviewStageProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const lastWheelAtRef = React.useRef(0);
  const dragStartXRef = React.useRef<number | null>(null);
  const dragMovedRef = React.useRef(false);

  const [activeIndex, setActiveIndex] = React.useState(0);
  const [videoReady, setVideoReady] = React.useState(false);
  const [isBuffering, setIsBuffering] = React.useState(false);
  const [userMuted, setUserMuted] = React.useState(false);
  const [autoplayBlockedAudio, setAutoplayBlockedAudio] = React.useState(false);
  const [failedImages, setFailedImages] = React.useState<Record<string, boolean>>({});
  const [failedVideos, setFailedVideos] = React.useState<Record<string, boolean>>({});

  const total = slides.length;
  const tabHidden = useIsTabHidden();
  const effectivePaused = paused || tabHidden;
  const activeSlide = slides[activeIndex] ?? slides[0];
  const rawPlayableUrl = normalizeMediaVideoUrl(activeSlide?.videoUrl);
  const playableUrl = activeSlide && failedVideos[activeSlide.id] ? "" : rawPlayableUrl;
  const hasAudioVideo = Boolean(playableUrl && activeSlide?.hasAudio !== false);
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

  React.useLayoutEffect(() => {
    const vid = videoRef.current;
    const ready = Boolean(vid && vid.readyState >= 2);
    setVideoReady(ready);
    setIsBuffering(Boolean(playableUrl) && !ready);
  }, [activeIndex, playableUrl]);

  React.useEffect(() => {
    const vid = videoRef.current;
    if (!vid || !playableUrl) return;
    vid.muted = isMuted;
    if (effectivePaused) {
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
  }, [effectivePaused, isMuted, playableUrl, activeIndex]);

  React.useEffect(() => {
    if (effectivePaused || total <= 1) return;
    const prevSlide = slides[wrapSlideIndex(activeIndex - 1, total)];
    const nextSlide = slides[wrapSlideIndex(activeIndex + 1, total)];
    preloadMediaImages([prevSlide?.image, nextSlide?.image]);
  }, [activeIndex, effectivePaused, slides, total]);

  React.useEffect(() => {
    return () => {
      releaseVideoElement(videoRef.current);
    };
  }, []);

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

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      e.stopPropagation();
      stepBy(1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      e.stopPropagation();
      stepBy(-1);
    }
  };

  return (
    <div
      ref={containerRef}
      role="region"
      aria-roledescription="carousel"
      aria-label="Motion graphics and explainer animations showcase"
      data-testid="studio-preview-stage"
      data-slide-index={activeIndex}
      data-slide-total={total}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement | null)?.closest('[data-sp-control="true"]')) return;
        dragStartXRef.current = e.clientX;
        dragMovedRef.current = false;
      }}
      onPointerMove={(e) => {
        if (dragStartXRef.current !== null && Math.abs(e.clientX - dragStartXRef.current) > 10) {
          dragMovedRef.current = true;
        }
      }}
      onPointerUp={(e) => {
        if (dragStartXRef.current === null) return;
        const dx = e.clientX - dragStartXRef.current;
        dragStartXRef.current = null;
        if (dx < -40) stepBy(1);
        else if (dx > 40) stepBy(-1);
      }}
      onPointerCancel={() => {
        dragStartXRef.current = null;
      }}
      className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#0b1824] px-5 pt-3 pb-3.5 text-white select-none outline-none"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_78%_70%_at_50%_46%,rgba(45,102,140,0.34)_0%,rgba(8,19,30,0.96)_100%)]"
      />

      {/* 3D Vertical 9:16 Explainer Coverflow Stage */}
      <div
        className="relative z-10 flex flex-1 min-h-0 w-full items-center justify-center"
        style={{ perspective: 1200, transformStyle: "preserve-3d" }}
      >
        {slides.map((slide, idx) => {
          const offset = computeCircularOffset(idx, activeIndex, total, true);
          const abs = Math.abs(offset);
          if (abs > 2) return null;

          const isCenter = offset === 0;
          const isLandscape = slide.orientation === "landscape";
          const cardWidth = isLandscape ? 580 : 254;
          const cardHeight = isLandscape ? 350 : 450;
          const sign = offset > 0 ? 1 : -1;
          const translateX = isCenter ? 0 : sign * (216 + (abs - 1) * 144);
          const translateZ = isCenter || reducedMotion ? 0 : -abs * 120;
          const rotateY = isCenter || reducedMotion ? 0 : -offset * 20;
          const scale = isCenter ? 1 : Math.max(0.7, 0.84 - (abs - 1) * 0.11);
          const dimOpacity = isCenter ? 0 : Math.min(0.48, abs * 0.22);
          const fitClass = slide.fit === "contain" ? "object-contain" : "object-cover";
          const slidePlayableUrl = failedVideos[slide.id]
            ? ""
            : normalizeMediaVideoUrl(slide.videoUrl);
          const showImage = Boolean(slide.image) && !failedImages[slide.id];

          return (
            <button
              key={slide.id}
              type="button"
              aria-label={
                isCenter
                  ? `${slide.title || slide.alt} — ${isMuted ? "unmute" : "mute"} audio`
                  : `View animation ${idx + 1}: ${slide.title || slide.alt}`
              }
              aria-current={isCenter ? "true" : undefined}
              onClick={() => {
                if (dragMovedRef.current) return;
                if (autoplayBlockedAudio) {
                  setAutoplayBlockedAudio(false);
                }
                if (isCenter) {
                  if (hasAudioVideo) {
                    setUserMuted((prev) => !prev);
                  } else {
                    stepBy(1);
                  }
                } else {
                  setActiveIndex(idx);
                }
              }}
              style={{
                width: cardWidth,
                height: cardHeight,
                maxHeight: "94%",
                backgroundColor: slide.bgColor ?? "#071019",
                transform: `translate3d(${translateX}px, 0px, ${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`,
                zIndex: 20 - abs,
                opacity: isCenter ? 1 : Math.max(0.55, 1 - abs * 0.2),
                transition: reducedMotion
                  ? "none"
                  : "transform 480ms cubic-bezier(0.22, 1, 0.36, 1), opacity 320ms ease",
              }}
              className={`absolute overflow-hidden rounded-2xl border p-0 text-left cursor-pointer will-change-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8cd0fa] ${
                isCenter
                  ? "border-[#8cd0fa]/45 shadow-[0_26px_64px_rgba(2,10,20,0.72)]"
                  : "border-white/15 shadow-[0_18px_40px_rgba(2,8,16,0.55)]"
              }`}
            >
              {showImage ? (
                <img
                  src={slide.image}
                  alt={slide.alt}
                  decoding="async"
                  draggable={false}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setFailedImages((prev) =>
                      prev[slide.id] ? prev : { ...prev, [slide.id]: true }
                    )
                  }
                  className={`h-full w-full ${fitClass}`}
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center bg-[#0d2233] p-5 text-center text-white/80">
                  <span className="text-sm font-semibold tracking-wide text-white">
                    {slide.title || slide.alt}
                  </span>
                  {slide.caption && (
                    <span className="mt-1.5 text-xs text-[#a5cbe3]">{slide.caption}</span>
                  )}
                </div>
              )}

              {dimOpacity > 0 && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-10 bg-[#040a11] transition-opacity duration-300"
                  style={{ opacity: dimOpacity }}
                />
              )}

              {isCenter && slidePlayableUrl && (
                <video
                  key={`${slide.id}-vid`}
                  ref={videoRef}
                  src={slidePlayableUrl}
                  poster={showImage ? slide.image : undefined}
                  autoPlay={!effectivePaused}
                  muted={isMuted}
                  loop
                  playsInline
                  preload="auto"
                  onError={() => {
                    setVideoReady(false);
                    setIsBuffering(false);
                    setFailedVideos((prev) =>
                      prev[slide.id] ? prev : { ...prev, [slide.id]: true }
                    );
                  }}
                  onLoadedData={(e) => {
                    setVideoReady(true);
                    setIsBuffering(false);
                    const vid = e.currentTarget;
                    if (!effectivePaused && vid.paused) {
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
                  onCanPlay={(e) => {
                    setVideoReady(true);
                    setIsBuffering(false);
                    const vid = e.currentTarget;
                    if (!effectivePaused && vid.paused) {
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
                    if (!effectivePaused && vid.paused) {
                      vid.muted = isMuted;
                      vid.play().catch(() => {});
                    }
                  }}
                  onPlaying={() => {
                    setVideoReady(true);
                    setIsBuffering(false);
                  }}
                  onWaiting={(e) => {
                    if (e.currentTarget.readyState < 3 && !effectivePaused) setIsBuffering(true);
                  }}
                  onStalled={(e) => {
                    if (e.currentTarget.readyState < 3 && !effectivePaused) setIsBuffering(true);
                  }}
                  onTimeUpdate={() => {
                    if (!videoReady) setVideoReady(true);
                    setIsBuffering(false);
                  }}
                  style={{ opacity: videoReady ? 1 : 0 }}
                  className={`absolute inset-0 h-full w-full ${fitClass} pointer-events-none transition-opacity duration-250`}
                />
              )}

              {isCenter && slidePlayableUrl && isBuffering && !effectivePaused && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-3 right-3 z-20 inline-flex items-center gap-1.5 rounded-full bg-black/65 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/90 backdrop-blur-sm border border-white/15"
                >
                  <span className="h-2 w-2 rounded-full border border-[#8cd0fa] border-t-transparent animate-spin" />
                  Buffering
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Footer: controls + active explainer metadata */}
      <div className="relative z-20 flex items-center justify-between gap-4 pt-2">
        <button
          type="button"
          data-sp-control="true"
          aria-label="Previous animation"
          onClick={() => {
            if (autoplayBlockedAudio) setAutoplayBlockedAudio(false);
            stepBy(-1);
          }}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur-sm transition-colors hover:bg-white hover:text-[#0b1824] cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="flex min-w-0 flex-1 items-center justify-center gap-4">
          <div className="min-w-0 text-center">
            {activeSlide?.title && (
              <div className="truncate text-[13px] font-bold tracking-[0.06em] text-white">
                {activeSlide.title}
              </div>
            )}
            {activeSlide?.caption && (
              <div className="truncate text-[11px] font-medium tracking-[0.02em] text-[#a5cbe3]">
                {activeSlide.caption}
              </div>
            )}
          </div>

          <div
            className="shrink-0 text-[12px] font-bold tracking-[0.14em] text-white/90 tabular-nums"
            data-testid="studio-preview-counter"
          >
            {String(activeIndex + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
          </div>

          {hasAudioVideo && (
            <button
              type="button"
              data-sp-control="true"
              aria-label={isMuted ? "Unmute animation audio" : "Mute animation audio"}
              onClick={() => {
                setAutoplayBlockedAudio(false);
                setUserMuted((prev) => !prev);
              }}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur-sm transition-colors hover:bg-white hover:text-[#0b1824] cursor-pointer"
            >
              {isMuted ? (
                <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          )}
        </div>

        <button
          type="button"
          data-sp-control="true"
          aria-label="Next animation"
          onClick={() => {
            if (autoplayBlockedAudio) setAutoplayBlockedAudio(false);
            stepBy(1);
          }}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur-sm transition-colors hover:bg-white hover:text-[#0b1824] cursor-pointer"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
