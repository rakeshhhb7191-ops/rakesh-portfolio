"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import SmoothButton from "@/src/components/ui/smooth-button";
import { cn } from "@/src/lib/utils";
import { computeCircularOffset, shouldPlayCarouselVideo } from "@/src/utils/portfolioMath";
import {
  preloadMediaImages,
  releaseVideoElement,
  useIsTabHidden,
} from "@/src/utils/useViewportActive";
import { useReducedMotion } from "motion/react";
import type { KeyboardEvent, PointerEvent as ReactPointerEvent, ReactNode } from "react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

export interface CoverflowCarouselItem {
  alt?: string;
  content?: ReactNode;
  fit?: "cover" | "contain";
  id: string;
  image?: string;
  title?: string;
  subtitle?: string;
  videoUrl?: string;
}

export interface CoverflowCarouselProps {
  autoplay?: boolean;
  autoplayDelay?: number;
  className?: string;
  depth?: number;
  index?: number;
  inverted?: boolean;
  items: CoverflowCarouselItem[];
  loop?: boolean;
  onIndexChange?: (index: number) => void;
  paused?: boolean;
  rotation?: number;
  scaleStep?: number;
  spacing?: number;
}

const DEFAULT_DEPTH = 230;
const DEFAULT_ROTATION = 34;
const DEFAULT_SPACING = 330;
const DEFAULT_SCALE_STEP = 0.22;
const DEFAULT_AUTOPLAY_DELAY = 5500;
const SWIPE_DISTANCE_THRESHOLD = 44;
const MAX_VISIBLE_OFFSET = 2;
const MIN_SCALE = 0.45;

const CoverflowCarousel = ({
  items,
  index: indexProp,
  onIndexChange,
  inverted = false,
  depth = DEFAULT_DEPTH,
  rotation = DEFAULT_ROTATION,
  spacing = DEFAULT_SPACING,
  scaleStep = DEFAULT_SCALE_STEP,
  loop = false,
  autoplay = false,
  autoplayDelay = DEFAULT_AUTOPLAY_DELAY,
  paused = false,
  className,
}: CoverflowCarouselProps) => {
  const shouldReduceMotion = useReducedMotion();
  const [internalIndex, setInternalIndex] = useState(0);
  const isControlled = indexProp !== undefined;
  const activeIndex = isControlled ? indexProp : internalIndex;
  const isTabHidden = useIsTabHidden();
  const [isDragging, setIsDragging] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [failedVideos, setFailedVideos] = useState<Record<string, boolean>>({});

  const containerRef = useRef<HTMLDivElement | null>(null);
  const activeVideoRef = useRef<HTMLVideoElement | null>(null);
  const lastWheelAtRef = useRef(0);
  const dragStateRef = useRef<{
    id: number;
    startX: number;
    lastX: number;
    didDrag: boolean;
  } | null>(null);
  const total = items.length;

  const goTo = useCallback(
    (next: number) => {
      if (total <= 0) return;
      const clampVal = (val: number) =>
        loop ? ((val % total) + total) % total : Math.min(Math.max(val, 0), total - 1);
      const clamped = clampVal(next);

      if (!isControlled) {
        setInternalIndex(clamped);
      }
      onIndexChange?.(clamped);
    },
    [isControlled, loop, onIndexChange, total]
  );

  const stepBy = useCallback(
    (delta: number) => {
      if (total <= 0) return;
      const clampVal = (val: number) =>
        loop ? ((val % total) + total) % total : Math.min(Math.max(val, 0), total - 1);
      if (!isControlled) {
        setInternalIndex((prev) => {
          const next = clampVal(prev + delta);
          onIndexChange?.(next);
          return next;
        });
      } else {
        onIndexChange?.(clampVal(activeIndex + delta));
      }
    },
    [activeIndex, isControlled, loop, onIndexChange, total]
  );

  // Smoothly cycle slides unless externally paused, hidden, or actively dragging; reset timer on manual change
  useEffect(() => {
    if (!autoplay || paused || shouldReduceMotion || isTabHidden || isDragging || total <= 1) {
      return;
    }

    const timer = window.setTimeout(() => {
      stepBy(1);
    }, autoplayDelay);

    return () => window.clearTimeout(timer);
  }, [
    activeIndex,
    autoplay,
    paused,
    shouldReduceMotion,
    isTabHidden,
    isDragging,
    autoplayDelay,
    stepBy,
    total,
  ]);

  useEffect(() => {
    if (paused || isTabHidden || total <= 1) return;
    const prevIdx = (activeIndex - 1 + total) % total;
    const nextIdx = (activeIndex + 1) % total;
    preloadMediaImages([items[prevIdx]?.image, items[nextIdx]?.image]);
  }, [activeIndex, isTabHidden, items, paused, total]);

  useEffect(() => {
    return () => {
      releaseVideoElement(activeVideoRef.current);
    };
  }, []);

  useLayoutEffect(() => {
    const vid = activeVideoRef.current;
    const item = items[activeIndex];
    const hasActiveVideo = Boolean(item?.videoUrl && !failedVideos[item.id]);
    const ready = Boolean(vid && vid.readyState >= 2);
    setVideoReady(ready);
    setIsBuffering(hasActiveVideo && !ready);
  }, [activeIndex, failedVideos, items]);

  // Ensure the active slide's single <video> plays muted cleanly without competing decoders
  useEffect(() => {
    const vid = activeVideoRef.current;
    const item = items[activeIndex];
    const hasActiveVideo = Boolean(item?.videoUrl && !failedVideos[item.id]);
    if (!vid || !hasActiveVideo) return;

    const shouldPlay = shouldPlayCarouselVideo(0, paused || isTabHidden, true);
    if (shouldPlay) {
      vid.muted = true;
      const p = vid.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {});
      }
    } else if (!vid.paused) {
      vid.pause();
    }
  }, [activeIndex, failedVideos, isTabHidden, items, paused]);

  // Intercept wheel/trackpad scroll cleanly without passive-listener errors
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(delta) < 16) return;
      const now = performance.now();
      if (now - lastWheelAtRef.current < 220) return;
      lastWheelAtRef.current = now;
      stepBy(delta > 0 ? 1 : -1);
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, [stepBy]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      event.stopPropagation();
      stepBy(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      event.stopPropagation();
      stepBy(-1);
    }
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    if ((e.target as HTMLElement | null)?.closest('[data-wm-control="true"]')) return;
    dragStateRef.current = {
      id: e.pointerId,
      startX: e.clientX,
      lastX: e.clientX,
      didDrag: false,
    };
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.id !== e.pointerId) return;
    drag.lastX = e.clientX;
    if (!drag.didDrag && Math.abs(e.clientX - drag.startX) > 10) {
      drag.didDrag = true;
      setIsDragging(true);
    }
  };

  const finishDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const wasDragging = drag.didDrag;
    dragStateRef.current = null;
    if (wasDragging) {
      setIsDragging(false);
      if (dx < -SWIPE_DISTANCE_THRESHOLD) {
        stepBy(1);
      } else if (dx > SWIPE_DISTANCE_THRESHOLD) {
        stepBy(-1);
      }
    }
  };

  return (
    <div
      ref={containerRef}
      aria-label="Web and motion design coverflow carousel"
      aria-roledescription="carousel"
      data-testid="web-motion-coverflow"
      data-slide-index={activeIndex}
      data-slide-total={total}
      className={cn(
        "relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#f4f7fa] px-3 pt-2.5 pb-2 text-[#0f1c29] select-none outline-none",
        className
      )}
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      role="region"
      style={{ perspective: shouldReduceMotion ? undefined : 1400 }}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: WAI-ARIA APG carousel accepts focus for ArrowLeft/ArrowRight keyboard navigation.
      tabIndex={0}
    >
      <div
        className={cn(
          "relative mx-auto flex h-full w-full flex-1 items-center justify-center transition-transform duration-200",
          isDragging && "scale-[1.015]"
        )}
        style={{ transformStyle: "preserve-3d" }}
      >
        {items.map((item, i) => {
          const offset = computeCircularOffset(i, activeIndex, total, loop);
          const isVisible = Math.abs(offset) <= MAX_VISIBLE_OFFSET;
          const isActive = offset === 0;

          if (!isVisible) {
            return null;
          }

          const direction = inverted ? -1 : 1;
          const rotateY = shouldReduceMotion ? 0 : direction * -offset * rotation;
          const translateX = offset * spacing;
          const translateZ = shouldReduceMotion ? 0 : -Math.abs(offset) * depth;
          const scale = Math.max(1 - Math.abs(offset) * scaleStep, MIN_SCALE);
          const opacity = shouldReduceMotion
            ? isActive
              ? 1
              : 0
            : Math.max(0.6, 1 - Math.abs(offset) * 0.2);
          const showImage = Boolean(item.image) && !failedImages[item.id];
          const activeVideoUrl = item.videoUrl && !failedVideos[item.id] ? item.videoUrl : "";
          const shouldPlay = shouldPlayCarouselVideo(offset, paused || isTabHidden, Boolean(activeVideoUrl));
          const fitClass = item.fit === "contain" ? "object-contain bg-[#191b1d]" : "object-cover";

          return (
            <div
              aria-hidden={!isActive}
              className="absolute h-[488px] w-[864px] max-h-[96%] max-w-[95%] overflow-hidden rounded-xl border border-[#1b435e]/15 bg-[#0e2233] shadow-[0_24px_50px_rgba(14,34,51,0.28)] cursor-pointer will-change-transform"
              data-slide-active={isActive ? "true" : "false"}
              key={item.id}
              onClick={() => {
                if (!isActive) {
                  goTo(i);
                }
              }}
              style={{
                transformStyle: "preserve-3d",
                zIndex: total - Math.abs(offset),
                opacity,
                transform: `translate3d(${translateX}px, 0px, ${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`,
                transition: shouldReduceMotion
                  ? "none"
                  : "transform 380ms cubic-bezier(0.22, 1, 0.36, 1), opacity 240ms ease",
              }}
            >
              {/* Instant crisp poster underneath active video + smooth video fade */}
              {showImage && (
                <img
                  alt={item.alt ?? ""}
                  className={cn("h-full w-full pointer-events-none", fitClass)}
                  draggable={false}
                  decoding="async"
                  referrerPolicy="no-referrer"
                  src={item.image}
                  onError={() =>
                    setFailedImages((prev) =>
                      prev[item.id] ? prev : { ...prev, [item.id]: true }
                    )
                  }
                />
              )}
              {isActive && activeVideoUrl && (
                <video
                  key={`${item.id}-active-video`}
                  ref={(el) => {
                    activeVideoRef.current = el;
                  }}
                  aria-label={item.alt ?? item.title ?? `Web and motion reel ${i + 1}`}
                  src={activeVideoUrl}
                  poster={showImage ? item.image : undefined}
                  autoPlay={shouldPlay}
                  muted
                  loop
                  playsInline
                  preload="auto"
                  onError={() => {
                    setVideoReady(false);
                    setIsBuffering(false);
                    setFailedVideos((prev) =>
                      prev[item.id] ? prev : { ...prev, [item.id]: true }
                    );
                  }}
                  onLoadedData={(e) => {
                    setVideoReady(true);
                    setIsBuffering(false);
                    const vid = e.currentTarget;
                    if (shouldPlay && vid.paused) {
                      vid.muted = true;
                      vid.play().catch(() => {});
                    }
                  }}
                  onCanPlay={(e) => {
                    setVideoReady(true);
                    setIsBuffering(false);
                    const vid = e.currentTarget;
                    if (shouldPlay && vid.paused) {
                      vid.muted = true;
                      vid.play().catch(() => {});
                    }
                  }}
                  onCanPlayThrough={(e) => {
                    setVideoReady(true);
                    setIsBuffering(false);
                    const vid = e.currentTarget;
                    if (shouldPlay && vid.paused) {
                      vid.muted = true;
                      vid.play().catch(() => {});
                    }
                  }}
                  onPlaying={() => {
                    setVideoReady(true);
                    setIsBuffering(false);
                  }}
                  onWaiting={(e) => {
                    if (e.currentTarget.readyState < 3 && shouldPlay) setIsBuffering(true);
                  }}
                  onStalled={(e) => {
                    if (e.currentTarget.readyState < 3 && shouldPlay) setIsBuffering(true);
                  }}
                  onTimeUpdate={() => {
                    if (!videoReady) setVideoReady(true);
                    setIsBuffering(false);
                  }}
                  style={{ opacity: videoReady ? 1 : 0 }}
                  className={cn(
                    "absolute inset-0 h-full w-full pointer-events-none transition-opacity duration-200",
                    fitClass
                  )}
                />
              )}
              {isActive && activeVideoUrl && isBuffering && shouldPlay && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-3 right-3 z-20 inline-flex items-center gap-1.5 rounded-full bg-black/65 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/90 backdrop-blur-sm border border-white/15"
                >
                  <span className="h-2 w-2 rounded-full border border-[#8cd0fa] border-t-transparent animate-spin" />
                  Buffering
                </div>
              )}
              {!showImage && !(isActive && activeVideoUrl) && (
                <div className="flex h-full w-full flex-col items-center justify-center p-4 text-center text-sm text-white/85">
                  {item.content ?? item.title ?? "Preview unavailable"}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-4 pt-1.5">
        <SmoothButton
          aria-label="Previous slide"
          data-wm-control="true"
          disabled={!loop && activeIndex === 0}
          onClick={() => stepBy(-1)}
          shape="pill"
          size="icon"
          variant="outline"
          className="border-[#1b435e]/20 bg-white text-[#13344d] hover:bg-[#1b435e] hover:text-white"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </SmoothButton>

        <div
          className="text-center text-[13px] font-bold tracking-[0.14em] text-[#0f1c29] tabular-nums"
          data-testid="web-motion-counter"
        >
          {String(activeIndex + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
        </div>

        <SmoothButton
          aria-label="Next slide"
          data-wm-control="true"
          disabled={!loop && activeIndex === total - 1}
          onClick={() => stepBy(1)}
          shape="pill"
          size="icon"
          variant="outline"
          className="border-[#1b435e]/20 bg-white text-[#13344d] hover:bg-[#1b435e] hover:text-white"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </SmoothButton>
      </div>

      <div aria-live="polite" className="sr-only">
        {`Slide ${activeIndex + 1} of ${total}`}
      </div>
    </div>
  );
};

export default CoverflowCarousel;
