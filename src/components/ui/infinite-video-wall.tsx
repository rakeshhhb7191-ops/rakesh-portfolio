"use client";

import * as React from "react";
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Pause,
  Play,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  computeInfiniteWallTileMetrics,
  isAutoplayNotAllowedError,
  normalizeMediaVideoUrl,
  resolveTumbleVideoMuted,
  wrapSlideIndex,
  type MediaOrientation,
} from "@/src/utils/portfolioMath";
import {
  preloadMediaImages,
  releaseVideoElement,
  useIsTabHidden,
} from "@/src/utils/useViewportActive";
import {
  DraggableContainer,
  GridBody,
  GridItem,
  type GridVariant,
} from "./infinite-drag-scroll";

export interface InfiniteWallItem {
  id: string;
  src: string;
  videoUrl?: string;
  hasAudio?: boolean;
  alt: string;
  orientation: MediaOrientation;
  aspectRatio?: number;
  bgColor?: string;
}

export interface InfiniteVideoWallProps {
  items: InfiniteWallItem[];
  variant?: GridVariant;
  paused?: boolean;
}

export default function InfiniteVideoWall({
  items,
  variant = "masonry",
  paused = false,
}: InfiniteVideoWallProps) {
  const videoRef = React.useRef<HTMLVideoElement | null>(null);

  const [selectedIndex, setSelectedIndex] = React.useState<number | null>(null);
  const [spotlightIndex, setSpotlightIndex] = React.useState(0);
  const [isUserPaused, setIsUserPaused] = React.useState(false);
  const [userMuted, setUserMuted] = React.useState(false);
  const [autoplayBlockedAudio, setAutoplayBlockedAudio] = React.useState(false);
  const [videoReady, setVideoReady] = React.useState(false);
  const [isBuffering, setIsBuffering] = React.useState(false);

  const total = items.length;
  const tabHidden = useIsTabHidden();
  const activeModalIndex = selectedIndex;
  const activeItem = activeModalIndex !== null ? items[activeModalIndex] : undefined;
  const playableUrl = normalizeMediaVideoUrl(activeItem?.videoUrl);
  const isVideoItem = Boolean(playableUrl);
  const isMuted = resolveTumbleVideoMuted(
    activeItem?.hasAudio,
    userMuted,
    autoplayBlockedAudio
  );
  const effectivePaused = paused || tabHidden || isUserPaused;

  React.useEffect(() => {
    const vid = videoRef.current;
    const ready = Boolean(vid && vid.readyState >= 2);
    setVideoReady(ready);
    setIsBuffering(Boolean(playableUrl) && !ready);
    setIsUserPaused(false);
  }, [activeModalIndex, playableUrl]);

  // Manage theater <video> playback when preview modal is open
  React.useEffect(() => {
    const vid = videoRef.current;
    if (!vid || !playableUrl || activeModalIndex === null) return;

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
  }, [activeModalIndex, effectivePaused, isMuted, playableUrl]);

  React.useEffect(() => {
    if (activeModalIndex === null || total <= 1) return;
    const prevIdx = wrapSlideIndex(activeModalIndex - 1, total);
    const nextIdx = wrapSlideIndex(activeModalIndex + 1, total);
    preloadMediaImages([items[prevIdx]?.src, items[nextIdx]?.src]);
  }, [activeModalIndex, items, total]);

  React.useEffect(() => {
    return () => {
      releaseVideoElement(videoRef.current);
    };
  }, []);

  const openItem = React.useCallback(
    (idx: number) => {
      const wrapped = wrapSlideIndex(idx, total);
      setSpotlightIndex(wrapped);
      setSelectedIndex(wrapped);
      setAutoplayBlockedAudio(false);
    },
    [total]
  );

  const stepModal = React.useCallback(
    (delta: number) => {
      if (!total) return;
      const base = selectedIndex !== null ? selectedIndex : spotlightIndex;
      const next = wrapSlideIndex(base + delta, total);
      setSpotlightIndex(next);
      if (selectedIndex !== null) {
        setSelectedIndex(next);
      }
      setAutoplayBlockedAudio(false);
    },
    [selectedIndex, spotlightIndex, total]
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (selectedIndex === null) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setSelectedIndex(null);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      e.stopPropagation();
      stepModal(1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      e.stopPropagation();
      stepModal(-1);
    } else if (e.key === " " && isVideoItem) {
      e.preventDefault();
      e.stopPropagation();
      setIsUserPaused((p) => !p);
    }
  };

  // Distribute items cleanly across 4 masonry columns:
  // Columns 0, 2, 3 hold vertical reels; Column 1 holds horizontal widescreen reels.
  const masonryColumns = React.useMemo(() => {
    const cols: Array<Array<{ item: InfiniteWallItem; index: number }>> = [[], [], [], []];
    const verticalCols = [0, 2, 3];
    let vCursor = 0;

    items.forEach((item, index) => {
      if (item.orientation === "horizontal") {
        cols[1].push({ item, index });
      } else {
        const targetCol = verticalCols[vCursor % verticalCols.length];
        cols[targetCol].push({ item, index });
        vCursor += 1;
      }
    });

    return cols.filter((col) => col.length > 0);
  }, [items]);

  const colOffsets = ["", "pt-5", "pt-3", ""];

  return (
    <div
      data-testid="infinite-video-wall"
      data-slide-index={selectedIndex ?? spotlightIndex}
      data-slide-total={total}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className="relative h-full w-full overflow-hidden bg-[#141414] text-white outline-none"
    >
      {/* Seamless Infinite Drag & Wheel Masonry Canvas */}
      <DraggableContainer variant={variant} disabled={paused || selectedIndex !== null}>
        <GridBody>
          {masonryColumns.map((col, colIdx) => (
            <div
              key={`col-${colIdx}`}
              className={`flex flex-col gap-5 shrink-0 ${colOffsets[colIdx] ?? ""}`}
            >
              {col.map(({ item, index }) => {
                const { width, height } = computeInfiniteWallTileMetrics(
                  item.orientation,
                  item.aspectRatio
                );
                const hasVideo = Boolean(normalizeMediaVideoUrl(item.videoUrl));
                return (
                  <GridItem
                    key={item.id}
                    index={index}
                    ariaLabel={item.alt}
                    onSelect={() => openItem(index)}
                    style={{
                      width: `${width}px`,
                      height: `${height}px`,
                      backgroundColor: item.bgColor ?? "#1b1e23",
                    }}
                    className="group relative shrink-0 border border-white/10 shadow-[0_12px_28px_rgba(0,0,0,0.45)]"
                  >
                    <img
                      src={item.src}
                      alt={item.alt}
                      draggable={false}
                      decoding="async"
                      loading="eager"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        e.currentTarget.style.opacity = "0";
                      }}
                      className="pointer-events-none absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/10 opacity-75 transition-opacity duration-300 group-hover:opacity-40"
                    />
                    {hasVideo && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/30 bg-black/55 text-white backdrop-blur-sm transition-transform duration-300 group-hover:scale-110"
                      >
                        <Play className="h-3.5 w-3.5 translate-x-[0.5px]" fill="currentColor" />
                      </span>
                    )}
                  </GridItem>
                );
              })}
            </div>
          ))}
        </GridBody>
      </DraggableContainer>

      {/* Subtle Bottom Navigation Strip (accessible both on wall & inside theater) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-40 flex items-center justify-between gap-4 bg-gradient-to-t from-[#0b0c0e]/92 via-[#0b0c0e]/45 to-transparent px-6 pb-3.5 pt-7">
        <button
          type="button"
          aria-label="Previous archive reel"
          onClick={() => stepModal(-1)}
          className="pointer-events-auto inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur-sm transition-colors hover:bg-white hover:text-[#141414] cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="pointer-events-auto flex items-center gap-2.5">
          <div
            className="text-center text-[13px] font-bold tracking-[0.14em] text-white/95 tabular-nums"
            data-testid="infinite-wall-counter"
          >
            {String((selectedIndex ?? spotlightIndex) + 1).padStart(2, "0")} /{" "}
            {String(total).padStart(2, "0")}
          </div>

          <button
            type="button"
            aria-label={selectedIndex === null ? "Inspect selected frame" : "Return to drag wall"}
            onClick={() => {
              if (selectedIndex === null) {
                openItem(spotlightIndex);
              } else {
                setSelectedIndex(null);
              }
            }}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur-sm transition-colors hover:bg-white hover:text-[#141414] cursor-pointer"
          >
            {selectedIndex === null ? (
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>

        <button
          type="button"
          aria-label="Next archive reel"
          onClick={() => stepModal(1)}
          className="pointer-events-auto inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur-sm transition-colors hover:bg-white hover:text-[#141414] cursor-pointer"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Inside-Laptop Theater Preview Overlay adapting automatically to Horizontal OR Vertical videos/photos */}
      {activeItem && (
        <div
          data-testid="infinite-wall-theater"
          data-orientation={activeItem.orientation}
          className="absolute inset-0 z-30 flex items-center justify-center bg-[#0a0c0f]/92 backdrop-blur-md p-6 pb-16"
          onClick={() => setSelectedIndex(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: activeItem.bgColor ?? "#07090b",
              aspectRatio: activeItem.aspectRatio
                ? String(activeItem.aspectRatio)
                : activeItem.orientation === "vertical"
                  ? "9 / 16"
                  : "16 / 9",
            }}
            className={`relative overflow-hidden rounded-xl border border-white/15 shadow-[0_24px_64px_rgba(0,0,0,0.75)] ${
              activeItem.orientation === "vertical"
                ? "h-[92%] max-h-[450px] max-w-[88%]"
                : "w-[88%] max-w-[740px] max-h-[92%]"
            }`}
          >
            <img
              key={`${activeItem.id}-poster`}
              src={activeItem.src}
              alt={activeItem.alt}
              decoding="async"
              draggable={false}
              onError={(e) => {
                e.currentTarget.style.opacity = "0";
              }}
              className="h-full w-full object-contain"
            />

            {isVideoItem && playableUrl && (
              <video
                key={`${activeItem.id}-video`}
                ref={videoRef}
                src={playableUrl}
                poster={activeItem.src}
                muted={isMuted}
                loop
                playsInline
                preload="auto"
                onError={(e) => {
                  setVideoReady(false);
                  setIsBuffering(false);
                  e.currentTarget.style.opacity = "0";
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
                    vid.play().catch(() => {});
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
                className="absolute inset-0 h-full w-full object-contain transition-opacity duration-200"
              />
            )}

            {isVideoItem && isBuffering && !effectivePaused && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-3 left-3 z-20 inline-flex items-center gap-1.5 rounded-full bg-black/65 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/90 backdrop-blur-sm border border-white/15"
              >
                <span className="h-2 w-2 rounded-full border border-[#8cd0fa] border-t-transparent animate-spin" />
                Buffering
              </div>
            )}

            {/* Minimal Top-Right Close + Video Playback Bar */}
            <button
              type="button"
              aria-label="Close media preview"
              onClick={() => setSelectedIndex(null)}
              className="absolute right-2.5 top-2.5 z-20 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-black/60 text-white backdrop-blur-sm transition-colors hover:bg-white hover:text-[#141414] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>

            {isVideoItem && (
              <div className="absolute inset-x-0 bottom-0 z-20 flex items-center justify-between gap-3 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-3.5 py-2.5">
                <button
                  type="button"
                  aria-label={effectivePaused ? "Play archive video" : "Pause archive video"}
                  onClick={() => {
                    setAutoplayBlockedAudio(false);
                    setIsUserPaused((p) => !p);
                  }}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-black/55 text-white transition-colors hover:bg-white hover:text-[#141414] cursor-pointer"
                >
                  {effectivePaused ? (
                    <Play className="h-3.5 w-3.5 translate-x-[0.5px]" aria-hidden="true" />
                  ) : (
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>

                {activeItem.hasAudio !== false && (
                  <button
                    type="button"
                    aria-label={isMuted ? "Unmute archive video" : "Mute archive video"}
                    onClick={() => {
                      setAutoplayBlockedAudio(false);
                      setUserMuted((prev) => !prev);
                    }}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-black/55 text-white transition-colors hover:bg-white hover:text-[#141414] cursor-pointer"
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
      )}
    </div>
  );
}
