"use client";

import * as React from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, FolderOpen, Volume2, VolumeX } from "lucide-react";
import {
  computeCircularOffset,
  computeSocialSlideTransform,
  isAutoplayNotAllowedError,
  normalizeMediaVideoUrl,
  resolveSocialFolderIndex,
  resolveTumbleVideoMuted,
  SocialSlideOrientation,
  wrapSlideIndex,
} from "@/src/utils/portfolioMath";
import {
  preloadMediaImages,
  releaseVideoElement,
  useIsTabHidden,
} from "@/src/utils/useViewportActive";

export interface SocialReelSlide {
  id: string;
  image: string;
  videoUrl?: string;
  hasAudio?: boolean;
  alt: string;
  bgColor?: string;
  fit?: "cover" | "contain";
  orientation?: SocialSlideOrientation;
  stepLabel?: string;
  title?: string;
  caption?: string;
  pad?: string;
}

export interface SocialMediaFolder {
  id: string;
  indexLabel: string;
  name: string;
  subtitle: string;
  accentHex: string;
  jacketHex: string;
  logoImage?: string;
  handle?: string;
  metricsSummary?: string;
  slides: SocialReelSlide[];
}

export interface SocialReelStageProps {
  folders?: SocialMediaFolder[];
  items?: SocialReelSlide[];
  paused?: boolean;
  reducedMotion?: boolean;
}

export default function SocialReelStage({
  folders = [],
  items = [],
  paused = false,
  reducedMotion = false,
}: SocialReelStageProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const lastWheelAtRef = React.useRef(0);
  const dragStartXRef = React.useRef<number | null>(null);

  const [selectedFolderId, setSelectedFolderId] = React.useState<string | null>(null);
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [videoReady, setVideoReady] = React.useState(false);
  const [isBuffering, setIsBuffering] = React.useState(false);
  const [userMuted, setUserMuted] = React.useState(false);
  const [autoplayBlockedAudio, setAutoplayBlockedAudio] = React.useState(false);

  const hasFolders = folders.length > 0;
  const activeFolderIndex = resolveSocialFolderIndex(folders, selectedFolderId);
  const activeFolder = activeFolderIndex >= 0 ? folders[activeFolderIndex] : null;
  const currentSlides = hasFolders ? (activeFolder?.slides ?? []) : items;

  const total = currentSlides.length;
  const tabHidden = useIsTabHidden();
  const effectivePaused = paused || tabHidden;
  const activeItem = currentSlides[activeIndex] ?? currentSlides[0];
  const activeOrientation: SocialSlideOrientation =
    activeItem?.orientation === "landscape" ? "landscape" : "portrait";
  const activeVideoUrl = normalizeMediaVideoUrl(activeItem?.videoUrl);
  const hasAudioVideo = Boolean(activeVideoUrl && activeItem?.hasAudio !== false);
  const isMuted = resolveTumbleVideoMuted(
    activeItem?.hasAudio,
    userMuted,
    autoplayBlockedAudio
  );

  const openFolder = React.useCallback((folderId: string) => {
    setSelectedFolderId(folderId);
    setActiveIndex(0);
    setAutoplayBlockedAudio(false);
  }, []);

  const closeFolder = React.useCallback(() => {
    setSelectedFolderId(null);
    setActiveIndex(0);
  }, []);

  const stepBy = React.useCallback(
    (delta: number) => {
      if (total <= 1) return;
      setActiveIndex((prev) => wrapSlideIndex(prev + delta, total));
    },
    [total]
  );

  // Sync single active vertical reel video playback when inside a folder
  React.useEffect(() => {
    const vid = videoRef.current;
    const ready = Boolean(vid && vid.readyState >= 2);
    setVideoReady(ready);
    setIsBuffering(Boolean(activeVideoUrl) && !ready);
  }, [activeIndex, activeVideoUrl, selectedFolderId]);

  React.useEffect(() => {
    const vid = videoRef.current;
    if (!vid || !activeVideoUrl) return;
    vid.muted = isMuted;

    if (effectivePaused || (hasFolders && !activeFolder)) {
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
  }, [activeFolder, activeVideoUrl, effectivePaused, hasFolders, isMuted]);

  React.useEffect(() => {
    if (effectivePaused || total <= 1) return;
    const prevSlide = currentSlides[wrapSlideIndex(activeIndex - 1, total)];
    const nextSlide = currentSlides[wrapSlideIndex(activeIndex + 1, total)];
    preloadMediaImages([prevSlide?.image, nextSlide?.image]);
  }, [activeIndex, currentSlides, effectivePaused, total]);

  React.useEffect(() => {
    return () => {
      releaseVideoElement(videoRef.current);
    };
  }, []);

  // Native non-passive wheel listener for smooth slide stepping when inside a folder
  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      if (hasFolders && !activeFolder) return;
      e.preventDefault();
      e.stopPropagation();
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(delta) < 16) return;
      const now = performance.now();
      if (now - lastWheelAtRef.current < 240) return;
      lastWheelAtRef.current = now;
      stepBy(delta > 0 ? 1 : -1);
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, [activeFolder, hasFolders, stepBy]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (hasFolders && !activeFolder) return;
    if (e.key === "Escape" && hasFolders && activeFolder) {
      e.preventDefault();
      e.stopPropagation();
      closeFolder();
      return;
    }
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
      aria-roledescription={activeFolder || !hasFolders ? "carousel" : "directory"}
      aria-label="Social media managing brand folders and reels"
      data-testid="social-reel-stage"
      data-folder-id={activeFolder?.id ?? "all"}
      data-slide-index={activeIndex}
      data-slide-total={total}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onPointerDown={(e) => {
        if ((hasFolders && !activeFolder) || (e.target as HTMLElement | null)?.closest('[data-sm-control="true"]')) {
          return;
        }
        dragStartXRef.current = e.clientX;
      }}
      onPointerUp={(e) => {
        if (dragStartXRef.current === null) return;
        const dx = e.clientX - dragStartXRef.current;
        dragStartXRef.current = null;
        if (dx < -40) stepBy(1);
        else if (dx > 40) stepBy(-1);
      }}
      className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#f2f6fa] px-5 pt-3.5 pb-3 text-[#0f1c29] select-none outline-none"
      style={{ perspective: reducedMotion ? undefined : 1200 }}
    >
      {/* Top Bar: Folder Directory Title OR Back-to-Folders + Client Brand Lockup + Quick Switch Tabs */}
      {hasFolders && (
        <div
          className="relative z-20 flex items-center justify-between gap-2.5 border-b border-[#1b435e]/12 pb-2.5"
          data-sm-control="true"
        >
          {activeFolder ? (
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                data-testid="social-back-folders"
                onClick={closeFolder}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1 text-[12px] font-semibold text-[#13344d] transition-colors hover:bg-[#13344d]/8 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Folders</span>
              </button>

              {(activeFolder.logoImage || activeFolder.handle || activeFolder.metricsSummary) && (
                <div
                  className="flex min-w-0 items-center gap-2 border-l border-[#1b435e]/15 pl-2.5"
                  data-testid="social-client-header"
                >
                  {activeFolder.logoImage && (
                    <img
                      src={activeFolder.logoImage}
                      alt={`${activeFolder.name} logo`}
                      draggable={false}
                      className="h-7 w-7 shrink-0 rounded-full border border-[#1b435e]/20 object-cover bg-[#f5efe2]"
                    />
                  )}
                  <div className="min-w-0 leading-tight">
                    <div className="flex items-center gap-1.5 text-[11.5px] font-bold tracking-tight text-[#0f1c29]">
                      <span className="truncate">{activeFolder.handle ?? activeFolder.name}</span>
                    </div>
                    {activeFolder.metricsSummary && (
                      <div className="truncate text-[10.5px] font-medium text-[#3b5770]">
                        {activeFolder.metricsSummary}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-baseline gap-2.5">
              <h3 className="text-[15px] font-bold tracking-tight text-[#0f1c29]">
                Client &amp; Creator Folders
              </h3>
              <span className="text-[12px] font-medium text-[#4a657d]">
                {folders.length} folders
              </span>
            </div>
          )}

          {/* Functional Segmented Folder Switcher Tabs */}
          <div
            className="flex shrink-0 items-center gap-0.5 rounded-lg bg-[#e4ecf4] p-0.5"
            role="tablist"
            aria-label="Social media folders"
          >
            {folders.map((folder) => {
              const isSelected = activeFolder?.id === folder.id;
              return (
                <button
                  key={folder.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  data-testid={`social-tab-${folder.id}`}
                  onClick={() => openFolder(folder.id)}
                  className={`whitespace-nowrap rounded-md px-1.5 py-1 text-[10px] font-semibold tracking-tight transition-all cursor-pointer ${
                    isSelected
                      ? "bg-white text-[#0f1c29] shadow-sm"
                      : "text-[#3f5970] hover:text-[#0f1c29]"
                  }`}
                >
                  {folder.indexLabel}. {folder.name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* VIEW 1: Tactile Brand Folders inside Laptop Screen */}
      {hasFolders && !activeFolder ? (
        <div className="flex flex-1 min-h-0 flex-col justify-center py-3">
          <div
            className={`grid ${folders.length >= 4 ? "grid-cols-4 gap-3.5 px-1" : "grid-cols-3 gap-5 px-2"}`}
            data-testid="social-folder-grid"
          >
            {folders.map((folder) => {
              const peekBack = folder.slides[1]?.image ?? folder.slides[0]?.image;
              const peekFront = folder.slides[0]?.image;
              return (
                <button
                  key={folder.id}
                  type="button"
                  data-testid={`social-folder-${folder.id}`}
                  onClick={() => openFolder(folder.id)}
                  className="group relative flex flex-col text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1b435e] focus-visible:outline-offset-4"
                >
                  {/* Folder Tab Ear */}
                  <div className="flex items-end pl-1">
                    <div
                      className="flex h-6 items-center gap-1.5 rounded-t-xl px-3 text-[10.5px] font-bold tracking-[0.1em] uppercase transition-transform duration-300 group-hover:-translate-y-0.5"
                      style={{
                        backgroundColor: folder.jacketHex,
                        color: folder.accentHex,
                      }}
                    >
                      <span>{folder.indexLabel}</span>
                    </div>
                  </div>

                  {/* Folder Shell + Layered Preview Sleeves */}
                  <div
                    className="relative flex h-[242px] flex-col justify-end overflow-hidden rounded-b-2xl rounded-tr-2xl border border-[#13344d]/12 p-3 shadow-[0_14px_30px_rgba(14,34,51,0.12)] transition-all duration-300 group-hover:-translate-y-1.5 group-hover:shadow-[0_24px_44px_rgba(14,34,51,0.2)]"
                    style={{ backgroundColor: folder.jacketHex }}
                  >
                    {/* Layered Media Thumbnails Peeking Above Front Pocket */}
                    <div className="pointer-events-none relative mx-auto mb-2 h-[124px] w-[90%]">
                      {peekBack && (
                        <div className="absolute inset-x-3 top-0 bottom-2 origin-bottom-right rotate-6 overflow-hidden rounded-lg border border-white/25 bg-[#0b0d10] shadow-md transition-transform duration-300 group-hover:translate-x-1.5 group-hover:-translate-y-2 group-hover:rotate-10">
                          <img
                            src={peekBack}
                            alt=""
                            draggable={false}
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              e.currentTarget.style.opacity = "0";
                            }}
                            className="h-full w-full object-cover object-left-top opacity-92"
                          />
                        </div>
                      )}
                      {peekFront && (
                        <div className="absolute inset-x-1 top-2 bottom-0 origin-bottom-left -rotate-3 overflow-hidden rounded-lg border border-white/35 bg-[#0b0d10] shadow-lg transition-transform duration-300 group-hover:-translate-x-1 group-hover:-translate-y-3 group-hover:-rotate-6">
                          <img
                            src={peekFront}
                            alt={`${folder.name} folder preview`}
                            draggable={false}
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              e.currentTarget.style.opacity = "0";
                            }}
                            className="h-full w-full object-cover object-top"
                          />
                        </div>
                      )}
                    </div>

                    {/* Front Folder Pocket Plate */}
                    <div className="relative z-10 -mx-3 -mb-3 border-t border-white/15 bg-black/32 px-3 pt-2.5 pb-3 backdrop-blur-sm">
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex min-w-0 items-center gap-1.5">
                          {folder.logoImage && (
                            <img
                              src={folder.logoImage}
                              alt=""
                              draggable={false}
                              onError={(e) => {
                                e.currentTarget.style.display = "none";
                              }}
                              className="h-5 w-5 shrink-0 rounded-full border border-white/30 object-cover bg-[#f5efe2]"
                            />
                          )}
                          <span className="truncate text-[14px] font-bold tracking-tight text-white">
                            {folder.name}
                          </span>
                        </div>
                        <FolderOpen
                          className="h-3.5 w-3.5 shrink-0 opacity-75 transition-transform duration-300 group-hover:scale-110 group-hover:opacity-100"
                          style={{ color: folder.accentHex }}
                          aria-hidden="true"
                        />
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-1.5 text-[10.5px] text-white/82">
                        <span className="truncate">{folder.subtitle}</span>
                        <span className="shrink-0 font-semibold tabular-nums">
                          {String(folder.slides.length).padStart(2, "0")} items
                        </span>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <p className="mt-5 text-center text-[12px] font-medium text-[#546d84]">
            Select any folder to explore client profiles, insights, brand identity, and reels.
          </p>
        </div>
      ) : (
        /* VIEW 2: Inside Selected Folder — Narrative 3D Case Stage */
        <>
          <div
            className="relative flex flex-1 min-h-0 w-full items-center justify-center"
            style={{ transformStyle: "preserve-3d" }}
          >
            {currentSlides.map((item, idx) => {
              const offset = computeCircularOffset(idx, activeIndex, total, true);
              const abs = Math.abs(offset);
              if (abs > 2) return null;

              const isActive = offset === 0;
              const slideOrientation: SocialSlideOrientation =
                item.orientation === "landscape" ? "landscape" : "portrait";
              const pose = computeSocialSlideTransform(
                offset,
                activeOrientation,
                slideOrientation,
                reducedMotion
              );
              const playable = normalizeMediaVideoUrl(item.videoUrl);
              const fitClass = item.fit === "contain" ? "object-contain" : "object-cover";

              return (
                <div
                  key={item.id}
                  aria-hidden={!isActive}
                  data-testid={`social-slide-${item.id}`}
                  data-orientation={slideOrientation}
                  onClick={() => {
                    if (!isActive) {
                      setActiveIndex(idx);
                    } else if (autoplayBlockedAudio) {
                      setAutoplayBlockedAudio(false);
                    }
                  }}
                  style={{
                    width: pose.width,
                    height: pose.height,
                    maxHeight: "94%",
                    maxWidth: slideOrientation === "landscape" ? "76%" : "52%",
                    padding: item.pad,
                    zIndex: total - abs,
                    opacity: 1,
                    backgroundColor: item.bgColor ?? "#101820",
                    transform: `translate3d(${pose.translateX}px, 0px, ${pose.translateZ}px) rotateY(${pose.rotateY}deg) scale(${pose.scale})`,
                    transition: reducedMotion
                      ? "none"
                      : "transform 380ms cubic-bezier(0.22, 1, 0.36, 1), width 340ms ease",
                  }}
                  className={`absolute overflow-hidden rounded-2xl border cursor-pointer will-change-transform ${
                    isActive
                      ? "border-[#1b435e]/22 shadow-[0_24px_48px_rgba(14,34,51,0.28)]"
                      : "border-[#1b435e]/10 shadow-[0_14px_30px_rgba(14,34,51,0.16)]"
                  }`}
                >
                  <img
                    src={item.image}
                    alt={item.alt}
                    draggable={false}
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      e.currentTarget.style.opacity = "0";
                    }}
                    className={`h-full w-full pointer-events-none ${fitClass}`}
                  />
                  {pose.brightness < 0.99 && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 z-10 bg-[#050a10] transition-opacity duration-240"
                      style={{ opacity: Math.max(0, Math.min(0.55, 1 - pose.brightness)) }}
                    />
                  )}
                  {isActive && playable && (
                    <video
                      key={`${item.id}-active-reel`}
                      ref={(el) => {
                        videoRef.current = el;
                      }}
                      aria-label={item.alt}
                      src={playable}
                      poster={item.image}
                      autoPlay={!effectivePaused}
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
                      className={`absolute inset-0 h-full w-full pointer-events-none transition-opacity duration-200 ${fitClass}`}
                    />
                  )}
                  {isActive && playable && isBuffering && !effectivePaused && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-3 right-3 z-20 inline-flex items-center gap-1.5 rounded-full bg-black/65 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/90 backdrop-blur-sm border border-white/15"
                    >
                      <span className="h-2 w-2 rounded-full border border-[#8cd0fa] border-t-transparent animate-spin" />
                      Buffering
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Editorial Footer: Arrow Controls + Case Presentation Narrative + Clickable Chapters */}
          <div className="relative z-10 flex items-center justify-between gap-3 pt-1">
            <button
              type="button"
              data-sm-control="true"
              aria-label="Previous social campaign"
              onClick={() => {
                if (autoplayBlockedAudio) setAutoplayBlockedAudio(false);
                stepBy(-1);
              }}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#1b435e]/20 bg-white text-[#13344d] shadow-sm transition-colors hover:bg-[#1b435e] hover:text-white cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="flex min-w-0 flex-1 flex-col items-center text-center">
              {(activeItem?.title || activeItem?.caption) && (
                <div className="flex max-w-full items-baseline gap-2 truncate">
                  {activeItem.title && (
                    <span
                      className="shrink-0 text-[12px] font-bold tracking-tight text-[#0f1c29]"
                      data-testid="social-active-title"
                    >
                      {activeItem.title}
                    </span>
                  )}
                  {activeItem.caption && (
                    <span className="truncate text-[11.5px] font-medium text-[#4a657d]">
                      — {activeItem.caption}
                    </span>
                  )}
                </div>
              )}

              <div className="mt-1 flex items-center gap-3" data-sm-control="true">
                {currentSlides.some((s) => Boolean(s.stepLabel)) && (
                  <div className="flex items-center gap-2.5 text-[11px] font-semibold">
                    {currentSlides.map((slide, idx) => {
                      const isCurrent = idx === activeIndex;
                      return (
                        <button
                          key={slide.id}
                          type="button"
                          onClick={() => setActiveIndex(idx)}
                          data-testid={`social-step-${slide.id}`}
                          className={`border-b-2 pb-0.5 transition-colors cursor-pointer ${
                            isCurrent
                              ? "border-[#13344d] text-[#0f1c29]"
                              : "border-transparent text-[#5a738a] hover:text-[#0f1c29]"
                          }`}
                        >
                          {slide.stepLabel ?? String(idx + 1).padStart(2, "0")}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div
                  className="text-center text-[11.5px] font-bold tracking-[0.14em] text-[#35526b] tabular-nums"
                  data-testid="social-reel-counter"
                >
                  {String(activeIndex + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
                </div>

                {hasAudioVideo && (
                  <button
                    type="button"
                    aria-label={isMuted ? "Unmute social reel" : "Mute social reel"}
                    onClick={() => {
                      setAutoplayBlockedAudio(false);
                      setUserMuted((prev) => !prev);
                    }}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#1b435e]/20 bg-white text-[#13344d] shadow-sm transition-colors hover:bg-[#1b435e] hover:text-white cursor-pointer"
                  >
                    {isMuted ? (
                      <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                )}
              </div>
            </div>

            <button
              type="button"
              data-sm-control="true"
              aria-label="Next social campaign"
              onClick={() => {
                if (autoplayBlockedAudio) setAutoplayBlockedAudio(false);
                stepBy(1);
              }}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#1b435e]/20 bg-white text-[#13344d] shadow-sm transition-colors hover:bg-[#1b435e] hover:text-white cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
