import React, { useEffect, useRef, useState } from 'react';
import {
  AERIAL_CINEMATOGRAPHY_SLIDES,
  GRAPHIC_DESIGN_SLIDES,
  INFINITE_WALL_SLIDES,
  PHOTOGRAPHY_SLIDES,
  PortfolioCase,
  SOCIAL_MEDIA_FOLDERS,
  SOCIAL_MEDIA_SLIDES,
  STUDIO_PREVIEW_SLIDES,
  VIDEOGRAPHY_EDITING_SLIDES,
  WEB_MOTION_SLIDES,
} from '../data/cases';
import { formatCaseCounter } from '../utils/portfolioMath';
import { SkillDock } from './SkillDock';
import ArcFlowCarousel from './ui/arc-flow-carousel';
import { CoverFlow } from './ui/cover-flow';
import CoverflowCarousel from './ui/coverflow-carousel';
import InfiniteVideoWall from './ui/infinite-video-wall';
import SocialReelStage from './ui/social-reel-stage';
import StudioPreviewStage from './ui/studio-preview-stage';
import TumbleDeckShowcase from './ui/tumble-deck-showcase';
import VideoEditShowcase from './ui/video-edit-showcase';

interface LaptopStageProps {
  laptopRef: React.RefObject<HTMLDivElement | null>;
  flashRef: React.RefObject<HTMLDivElement | null>;
  cases: PortfolioCase[];
  activeIndex: number;
  isCaseActive: boolean;
  reducedMotion: boolean;
  paused?: boolean;
  onAdvanceCase: () => void;
  onSelectCase?: (index: number) => void;
  onVideoLoadingChange?: (loading: boolean) => void;
}

function drawProceduralReel(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  item: PortfolioCase,
  index: number,
  total: number
) {
  // Rich slate-cerulean studio canvas backdrop
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#1e4e70');
  bg.addColorStop(0.55, item.secondaryHex);
  bg.addColorStop(1, '#0f2a3d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural grid
  ctx.strokeStyle = 'rgba(211, 236, 252, 0.1)';
  ctx.lineWidth = 1;
  const step = 64;
  const driftX = (t * 18) % step;
  for (let x = -step + driftX; x < w; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  const cx = w / 2;
  const cy = h / 2;

  if (item.reelVariant === 'aerial-cinema') {
    // Deep aerial twilight canvas with sweeping topographic ridge contours & cinema viewfinder
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#0a1926');
    sky.addColorStop(0.52, '#163c59');
    sky.addColorStop(1, '#08131d');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Drifting topographic elevation contours
    for (let layer = 0; layer < 8; layer++) {
      const baseY = h * 0.34 + layer * 28;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 12) {
        const wave =
          Math.sin(x * 0.011 + t * 0.65 + layer * 0.7) * 16 +
          Math.cos(x * 0.023 - t * 0.4 + layer * 1.1) * 8;
        const y = baseY + wave;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle =
        layer === 3 ? 'rgba(140, 208, 250, 0.55)' : `rgba(211, 236, 252, ${0.12 + layer * 0.025})`;
      ctx.lineWidth = layer === 3 ? 1.8 : 1;
      ctx.stroke();
    }

    // Subtle radar horizon arc & center gimbal reticle
    ctx.save();
    ctx.translate(cx, cy - 8);
    ctx.strokeStyle = 'rgba(211, 236, 252, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([6, 8]);
    ctx.rotate(t * 0.18);
    ctx.beginPath();
    ctx.arc(0, 0, 108, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Precision crosshair ticks
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(cx - 18, cy - 8);
    ctx.lineTo(cx - 6, cy - 8);
    ctx.moveTo(cx + 6, cy - 8);
    ctx.lineTo(cx + 18, cy - 8);
    ctx.moveTo(cx, cy - 26);
    ctx.lineTo(cx, cy - 14);
    ctx.moveTo(cx, cy - 2);
    ctx.lineTo(cx, cy + 10);
    ctx.stroke();

    // Cinema corner framing brackets (2.39:1 safe area)
    const padX = 44;
    const padY = 44;
    const arm = 18;
    ctx.strokeStyle = 'rgba(211, 236, 252, 0.5)';
    ctx.lineWidth = 1.5;
    const corners: [number, number, number, number][] = [
      [padX, padY, 1, 1],
      [w - padX, padY, -1, 1],
      [padX, h - padY, 1, -1],
      [w - padX, h - padY, -1, -1],
    ];
    corners.forEach(([x0, y0, sx, sy]) => {
      ctx.beginPath();
      ctx.moveTo(x0, y0 + sy * arm);
      ctx.lineTo(x0, y0);
      ctx.lineTo(x0 + sx * arm, y0);
      ctx.stroke();
    });
  } else if (item.reelVariant === 'editorial-runway') {
    // Stepped kinetic runway cards advancing toward viewer
    for (let i = 4; i >= 0; i--) {
      const phase = ((t * 0.45 + i * 0.2) % 1);
      const scale = 0.42 + phase * 0.72;
      const alpha = Math.sin(phase * Math.PI) * 0.85;
      const cardW = 240 * scale;
      const cardH = 320 * scale;
      const x = cx + (i - 2) * 125 * (1 - phase * 0.4) - cardW / 2;
      const y = cy - cardH / 2 + Math.sin(t * 1.6 + i) * 14;

      ctx.save();
      ctx.globalAlpha = Math.max(0.08, alpha);
      ctx.fillStyle = i % 2 === 0 ? '#2b6b94' : '#4186b3';
      ctx.strokeStyle = item.accentHex;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x, y, cardW, cardH, 10);
      ctx.fill();
      ctx.stroke();

      // Silhouette graphic inside lookbook frame
      ctx.fillStyle = item.accentHex;
      ctx.globalAlpha = Math.max(0.12, alpha * 0.65);
      ctx.beginPath();
      ctx.arc(x + cardW * 0.5, y + cardH * 0.34, cardW * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x + cardW * 0.28, y + cardH * 0.52, cardW * 0.44, cardH * 0.32);
      ctx.restore();
    }
  } else if (item.reelVariant === 'vhs-archive') {
    // Shelf of floating archive tapes pulling forward
    const cols = 6;
    const tapeW = 92;
    const tapeH = 260;
    const startX = cx - ((cols - 1) * 116) / 2;
    const activeTape = Math.floor(t * 0.65) % cols;
    for (let i = 0; i < cols; i++) {
      const isSelected = i === activeTape;
      const pull = isSelected ? Math.sin(((t * 0.65) % 1) * Math.PI) * 56 : 0;
      const x = startX + i * 116 - tapeW / 2;
      const y = cy - tapeH / 2 - pull;

      ctx.save();
      ctx.fillStyle = isSelected ? item.accentHex : '#23567a';
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x, y, tapeW, tapeH, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isSelected ? '#133247' : 'rgba(255,255,255,0.78)';
      ctx.fillRect(x + 16, y + 54, tapeW - 32, 3);
      ctx.fillRect(x + 16, y + tapeH - 42, tapeW - 32, 16);
      ctx.restore();
    }
  } else {
    // Living 3D kinetic rings & reactive focal portrait sphere
    for (let r = 0; r < 5; r++) {
      const radius = 85 + r * 42 + Math.sin(t * 2 + r) * 10;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * (r % 2 === 0 ? 0.35 : -0.28) + r);
      ctx.strokeStyle = r === 0 ? item.accentHex : 'rgba(140, 208, 250, 0.42)';
      ctx.lineWidth = r === 0 ? 3 : 1.5;
      ctx.setLineDash(r % 2 === 0 ? [28, 14] : [8, 12]);
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * 1.18, radius * 0.78, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    const orb = ctx.createRadialGradient(cx - 24, cy - 28, 12, cx, cy, 92);
    orb.addColorStop(0, item.accentHex);
    orb.addColorStop(0.55, '#4a93c2');
    orb.addColorStop(1, '#163d59');
    ctx.fillStyle = orb;
    ctx.beginPath();
    ctx.arc(cx, cy, 86, 0, Math.PI * 2);
    ctx.fill();
  }

  // Minimal centered counting number only inside procedural laptop screen
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.font = '700 13px "Inter Tight", sans-serif';
  const counterText = formatCaseCounter(index, total);
  const counterW = ctx.measureText(counterText).width;
  ctx.fillText(counterText, cx - counterW / 2, h - 26);
  ctx.restore();
}

export const LaptopStage: React.FC<LaptopStageProps> = ({
  laptopRef,
  flashRef,
  cases,
  activeIndex,
  isCaseActive,
  reducedMotion,
  paused = false,
  onAdvanceCase,
  onSelectCase,
  onVideoLoadingChange,
}) => {
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [videoReadyMap, setVideoReadyMap] = useState<Record<string, boolean>>({});
  const [videoSettledMap, setVideoSettledMap] = useState<Record<string, boolean>>({});
  const [videoBufferingMap, setVideoBufferingMap] = useState<Record<string, boolean>>({});

  const currentCase = cases[activeIndex];
  const isCoverFlow = currentCase?.reelVariant === 'cover-flow';
  const isWebMotionCarousel = currentCase?.reelVariant === 'web-motion-carousel';
  const isArcFlowCarousel = currentCase?.reelVariant === 'arc-flow-carousel';
  const isTumbleDeck = currentCase?.reelVariant === 'tumble-deck';
  const isVideoEditDeck = currentCase?.reelVariant === 'video-edit-deck';
  const isSocialReelStage = currentCase?.reelVariant === 'social-reel-stage';
  const isStudioPreviewStage = currentCase?.reelVariant === 'studio-preview-stage';
  const isInfiniteDragWall = currentCase?.reelVariant === 'infinite-drag-wall';
  const isInteractiveGallery =
    isCoverFlow ||
    isWebMotionCarousel ||
    isArcFlowCarousel ||
    isTumbleDeck ||
    isVideoEditDeck ||
    isSocialReelStage ||
    isStudioPreviewStage ||
    isInfiniteDragWall;

  // Report whether the active case video is still loading or buffering
  useEffect(() => {
    const activeCase = cases[activeIndex];
    if (!isCaseActive || isInteractiveGallery || !activeCase?.videoUrl) {
      onVideoLoadingChange?.(false);
      return;
    }
    const vid = videoRefs.current[activeIndex];
    const hasNativeData = Boolean(vid && vid.readyState >= 2);
    const isSettled = Boolean(videoSettledMap[activeCase.id] || videoReadyMap[activeCase.id] || hasNativeData);
    const isBuffering = Boolean(videoBufferingMap[activeCase.id]);
    onVideoLoadingChange?.(!isSettled || isBuffering);
  }, [activeIndex, cases, isCaseActive, isInteractiveGallery, onVideoLoadingChange, videoBufferingMap, videoReadyMap, videoSettledMap]);

  // Safety timeout: settle loading indicator if external video host is slow or blocked
  useEffect(() => {
    const activeCase = cases[activeIndex];
    if (!isCaseActive || isInteractiveGallery || !activeCase?.videoUrl) return;
    if (videoSettledMap[activeCase.id] || videoReadyMap[activeCase.id]) return;

    const timer = window.setTimeout(() => {
      setVideoSettledMap((prev) => (prev[activeCase.id] ? prev : { ...prev, [activeCase.id]: true }));
      setVideoBufferingMap((prev) => (prev[activeCase.id] ? { ...prev, [activeCase.id]: false } : prev));
    }, 3200);

    return () => window.clearTimeout(timer);
  }, [activeIndex, cases, isCaseActive, isInteractiveGallery, videoReadyMap, videoSettledMap]);

  // Play only the active case video when in case mode (skip interactive carousel cases)
  useEffect(() => {
    videoRefs.current.forEach((vid, idx) => {
      if (!vid) return;
      const item = cases[idx];
      const isGallery =
        item?.reelVariant === 'cover-flow' ||
        item?.reelVariant === 'web-motion-carousel' ||
        item?.reelVariant === 'arc-flow-carousel' ||
        item?.reelVariant === 'tumble-deck' ||
        item?.reelVariant === 'video-edit-deck' ||
        item?.reelVariant === 'social-reel-stage' ||
        item?.reelVariant === 'studio-preview-stage' ||
        item?.reelVariant === 'infinite-drag-wall';
      if (isCaseActive && idx === activeIndex && !paused && !isGallery && item?.videoUrl) {
        try {
          vid.currentTime = 0;
          const p = vid.play();
          if (p && typeof p.catch === 'function') {
            p.catch(() => {
              // Autoplay blocked or network unavailable — procedural reel canvas renders seamlessly
            });
          }
        } catch {
          // Ignore playback exceptions
        }
      } else {
        vid.pause();
      }
    });
  }, [activeIndex, cases, isCaseActive, paused]);

  // Procedural 30fps canvas reel running when active case video isn't ready yet
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !isCaseActive || isInteractiveGallery) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const activeCase = cases[activeIndex];
    if (!activeCase) return;

    let rafId = 0;
    let lastDraw = 0;
    const start = performance.now();

    const tick = (now: number) => {
      if (now - lastDraw >= 33) {
        lastDraw = now;
        const elapsed = (now - start) / 1000;
        drawProceduralReel(ctx, canvas.width, canvas.height, elapsed, activeCase, activeIndex, cases.length);
      }
      if (!reducedMotion && !paused && !videoReadyMap[activeCase.id]) {
        rafId = requestAnimationFrame(tick);
      }
    };

    drawProceduralReel(ctx, canvas.width, canvas.height, 0.5, activeCase, activeIndex, cases.length);
    if (!reducedMotion && !paused && !videoReadyMap[activeCase.id]) {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [activeIndex, cases, isCaseActive, isInteractiveGallery, paused, reducedMotion, videoReadyMap]);

  return (
    <div
      ref={laptopRef}
      className="laptop-wrap"
      style={{ opacity: 0 }}
      data-testid="laptop-stage"
    >
      <div className="laptop-chassis">
        <div
          className="laptop-lid"
          data-cursor={isCaseActive ? (isInteractiveGallery ? 'coverflow' : 'laptop') : undefined}
          style={{ pointerEvents: isCaseActive ? 'auto' : 'none' }}
        >
          {/* Top camera notch bar */}
          <div className="laptop-camera-bar" aria-hidden="true">
            <span className="w-1.5 h-1.5 rounded-full bg-neutral-700" />
            <span className="w-2 h-2 rounded-full bg-neutral-800 ring-1 ring-neutral-600" />
            <span className="w-1.5 h-1.5 rounded-full bg-neutral-700" />
          </div>

          <div className="laptop-screen-bezel">
            <div className="relative flex-1 min-h-0 w-full overflow-hidden">
              {/* Procedural fallback motion canvas for video cases */}
              {isCaseActive && !isInteractiveGallery && (
                <canvas
                  ref={canvasRef}
                  width={640}
                  height={416}
                  className="absolute inset-0 w-full h-full object-cover"
                  aria-hidden="true"
                />
              )}

              {/* Interactive 20-slide CoverFlow inside the laptop for Photography */}
              {isCaseActive && isCoverFlow && (
                <div className="absolute inset-0 z-[2]">
                  <CoverFlow
                    items={PHOTOGRAPHY_SLIDES}
                    autoplay
                    paused={!isCaseActive || paused}
                    reducedMotion={reducedMotion}
                    style={{ width: '100%', height: '100%' }}
                  />
                </div>
              )}

              {/* Interactive CoverflowCarousel inside the laptop for Web & Motion Design */}
              {isCaseActive && isWebMotionCarousel && (
                <div className="absolute inset-0 z-[2]">
                  <CoverflowCarousel
                    items={WEB_MOTION_SLIDES}
                    loop
                    autoplay
                    paused={!isCaseActive || paused}
                  />
                </div>
              )}

              {/* Interactive GSAP ArcFlowCarousel inside the laptop for Graphic Design */}
              {isCaseActive && isArcFlowCarousel && (
                <div className="absolute inset-0 z-[2]">
                  <ArcFlowCarousel
                    items={GRAPHIC_DESIGN_SLIDES}
                    radiusRatio={0.92}
                    cardRatio={0.29}
                    minCardWidth={185}
                    maxCardWidth={290}
                    cardAspect={0.72}
                    overlap={-0.05}
                    arcOffset={0.46}
                    smoothing={5.5}
                    dragSensitivity={1.2}
                    momentum={1}
                    snap={false}
                    wheelControl="both"
                    autoRotateSpeed={0.05}
                    pauseOnHover
                    paused={!isCaseActive || paused}
                    surfaceColor="#000000"
                    headerLabel="Graphic Design · Posters & Logos"
                  />
                </div>
              )}

              {/* Interactive GSAP TumbleDeckShowcase inside the laptop for Aerial Cinematography */}
              {isCaseActive && isTumbleDeck && (
                <div className="absolute inset-0 z-[2]">
                  <TumbleDeckShowcase
                    cards={AERIAL_CINEMATOGRAPHY_SLIDES}
                    height="100%"
                    aspect={1.78}
                    scrollPerCard={220}
                    depth={5}
                    background="#091724"
                    paused={!isCaseActive || paused}
                  />
                </div>
              )}

              {/* Interactive VideoEditShowcase inside the laptop for Videography & Video Editing */}
              {isCaseActive && isVideoEditDeck && (
                <div className="absolute inset-0 z-[2]">
                  <VideoEditShowcase
                    slides={VIDEOGRAPHY_EDITING_SLIDES}
                    paused={!isCaseActive || paused}
                    reducedMotion={reducedMotion}
                  />
                </div>
              )}

              {/* Interactive SocialReelStage inside the laptop for Social Media Managing */}
              {isCaseActive && isSocialReelStage && (
                <div className="absolute inset-0 z-[2]">
                  <SocialReelStage
                    folders={SOCIAL_MEDIA_FOLDERS}
                    items={SOCIAL_MEDIA_SLIDES}
                    paused={!isCaseActive || paused}
                    reducedMotion={reducedMotion}
                  />
                </div>
              )}

              {/* Interactive StudioPreviewStage inside the laptop */}
              {isCaseActive && isStudioPreviewStage && (
                <div className="absolute inset-0 z-[2]">
                  <StudioPreviewStage
                    slides={STUDIO_PREVIEW_SLIDES}
                    paused={!isCaseActive || paused}
                    reducedMotion={reducedMotion}
                  />
                </div>
              )}

              {/* Interactive Infinite Drag & Scroll Video/Media Wall inside the laptop */}
              {isCaseActive && isInfiniteDragWall && (
                <div className="absolute inset-0 z-[2]">
                  <InfiniteVideoWall
                    items={INFINITE_WALL_SLIDES}
                    variant="masonry"
                    paused={!isCaseActive || paused}
                  />
                </div>
              )}

              {/* Case study MP4 videos */}
              {isCaseActive && cases.map((item, idx) => {
                const isGallery =
                  item.reelVariant === 'cover-flow' ||
                  item.reelVariant === 'web-motion-carousel' ||
                  item.reelVariant === 'arc-flow-carousel' ||
                  item.reelVariant === 'tumble-deck' ||
                  item.reelVariant === 'video-edit-deck' ||
                  item.reelVariant === 'social-reel-stage' ||
                  item.reelVariant === 'studio-preview-stage' ||
                  item.reelVariant === 'infinite-drag-wall';
                if (isGallery || !item.videoUrl) return null;
                const isCurrent = isCaseActive && idx === activeIndex;
                const isVideoLoaded = Boolean(videoReadyMap[item.id]);
                return (
                  <video
                    key={item.id}
                    ref={(el) => {
                      videoRefs.current[idx] = el;
                    }}
                    src={item.videoUrl}
                    muted
                    loop
                    playsInline
                    preload={idx === 0 ? 'auto' : 'metadata'}
                    onCanPlay={() => {
                      setVideoReadyMap((prev) =>
                        prev[item.id] ? prev : { ...prev, [item.id]: true }
                      );
                      setVideoSettledMap((prev) =>
                        prev[item.id] ? prev : { ...prev, [item.id]: true }
                      );
                      setVideoBufferingMap((prev) =>
                        prev[item.id] ? { ...prev, [item.id]: false } : prev
                      );
                    }}
                    onPlaying={() => {
                      setVideoReadyMap((prev) =>
                        prev[item.id] ? prev : { ...prev, [item.id]: true }
                      );
                      setVideoSettledMap((prev) =>
                        prev[item.id] ? prev : { ...prev, [item.id]: true }
                      );
                      setVideoBufferingMap((prev) =>
                        prev[item.id] ? { ...prev, [item.id]: false } : prev
                      );
                    }}
                    onWaiting={() => {
                      setVideoBufferingMap((prev) =>
                        prev[item.id] ? prev : { ...prev, [item.id]: true }
                      );
                    }}
                    onError={() => {
                      setVideoSettledMap((prev) =>
                        prev[item.id] ? prev : { ...prev, [item.id]: true }
                      );
                      setVideoBufferingMap((prev) =>
                        prev[item.id] ? { ...prev, [item.id]: false } : prev
                      );
                    }}
                    className="absolute inset-0 w-full h-full object-contain bg-black transition-opacity duration-500"
                    style={{
                      opacity: isCurrent && isVideoLoaded ? 1 : 0,
                      pointerEvents: 'none',
                    }}
                  />
                );
              })}

              {/* Power-on / case-switch white flash */}
              <div ref={flashRef} className="laptop-flash" />

              {/* Accessible click target to advance case (disabled on interactive carousels) */}
              {isCaseActive && !isInteractiveGallery && (
                <button
                  type="button"
                  className="laptop-screen-hit"
                  onClick={onAdvanceCase}
                  aria-label={`Advance from ${cases[activeIndex]?.ticketTitle ?? 'current case'} to next case`}
                />
              )}
            </div>

            {/* Embedded macOS Skills Dock inside the laptop screen */}
            {isCaseActive && (
              <div
                className="relative z-20 shrink-0 flex items-center justify-center px-3 py-1.5"
                style={{
                  background:
                    isCoverFlow || isSocialReelStage
                      ? 'linear-gradient(180deg, rgba(245, 246, 248, 0.94) 0%, #eaecef 100%)'
                      : 'linear-gradient(180deg, rgba(8, 15, 22, 0.88) 0%, #05090f 100%)',
                  borderTop:
                    isCoverFlow || isSocialReelStage
                      ? '1px solid rgba(17, 19, 18, 0.08)'
                      : '1px solid rgba(204, 232, 250, 0.1)',
                }}
              >
                <SkillDock
                  cases={cases}
                  activeCaseId={currentCase?.id ?? ''}
                  embedded
                  tone={isCoverFlow || isSocialReelStage ? 'light' : 'dark'}
                  onSelectCase={(idx) => onSelectCase?.(idx)}
                />
              </div>
            )}
          </div>
        </div>

        {/* Lower matte aluminum ThinkPad-style hinge deck */}
        <div className="laptop-base" aria-hidden="true" />
      </div>
    </div>
  );
};
