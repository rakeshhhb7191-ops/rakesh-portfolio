// Built using Hyperiux Vault: https://vault.hyperiux.com
"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { gsap } from "gsap";
import { VAULT_IMAGES } from "@/src/data/arcFlowVaultImages";
import { computeArcActiveIndex, computeArcMetrics, wrapArcAngle } from "@/src/utils/portfolioMath";
import { preloadMediaImages, useIsTabHidden } from "@/src/utils/useViewportActive";

const DEFAULT_META = [
  { alt: "Editorial portrait", title: "Editorial Portrait", description: "Soft-focus studio portrait with a quiet, print-like color grade." },
  { alt: "Studio still life", title: "Studio Still Life", description: "A minimal composition built around light falloff and glassy texture." },
  { alt: "Type poster", title: "Type Poster", description: "Poster exploration balancing negative space, blur, and sharp letterforms." },
  { alt: "Product campaign", title: "Product Campaign", description: "Commercial visual with polished highlights and a restrained luxury tone." },
  { alt: "Landscape study", title: "Landscape Study", description: "Atmospheric frame capturing motion, depth, and a misty horizon line." },
  { alt: "Motion frame", title: "Motion Frame", description: "A cinematic still chosen for its sweeping blur and directional energy." },
  { alt: "Brand artwork", title: "Brand Artwork", description: "Graphic composition designed to feel tactile, glossy, and dimensional." },
  { alt: "Cover art", title: "Cover Art", description: "A cover-style visual with sculptural forms and a cool editorial palette." },
];

const defaultItems: SmoothSliderItem[] = DEFAULT_META.map((m, i) => ({
  src: VAULT_IMAGES[i % VAULT_IMAGES.length],
  ...m,
}));

function usePrefersReducedMotion() {
  return useSyncExternalStore(
    (callback) => {
      if (typeof window === "undefined") return () => {};

      const mediaQueryList = window.matchMedia("(prefers-reduced-motion: reduce)");
      mediaQueryList.addEventListener("change", callback);

      return () => mediaQueryList.removeEventListener("change", callback);
    },
    () => (typeof window === "undefined" ? false : window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false),
    () => false
  );
}

export interface SmoothSliderItem {
  src: string;
  alt?: string;
  label?: string;
  title?: string;
  description?: string;
  fit?: "cover" | "contain";
  bgColor?: string;
  pad?: string;
}

export interface ArcFlowCarouselCompProps {
  items?: SmoothSliderItem[];
  /** Circle radius as a multiple of the container width. Bigger = flatter arc. */
  radiusRatio?: number;
  /** Card width as a fraction of the container width (clamped by min/max). */
  cardRatio?: number;
  minCardWidth?: number;
  maxCardWidth?: number;
  /** Card width / height. 0.62 ≈ tall editorial poster proportions. */
  cardAspect?: number;
  /** 0 = cards touch edge to edge, 0.3 = overlap by 30%, negative = a gap between them. */
  overlap?: number;
  /** Vertical position of the leading card's centre, as a fraction of height. */
  arcOffset?: number;
  /** Higher = the fan catches up to the pointer faster. 4–9 feels natural. */
  smoothing?: number;
  /** How far the fan travels per pixel dragged. 1 = 1:1 at the centre card, higher = more travel per drag. */
  dragSensitivity?: number;
  /** Flick distance multiplier after release. */
  momentum?: number;
  /** Snap to the nearest card once the flick settles. */
  snap?: boolean;
  /** How wheel / trackpad input is consumed. */
  wheelControl?: "horizontal" | "both" | "off";
  /** Constant idle drift in rad/s. Positive drifts new cards in from the left. */
  autoRotateSpeed?: number;
  /** Pause the idle drift while a pointer hovers the carousel. */
  pauseOnHover?: boolean;
  /** Pause idle drift externally (e.g., when modal is open or case is inactive). */
  paused?: boolean;
  /** Shared hex color used for both the stage background and the wheel surface. */
  surfaceColor?: string;
  /** Optional editorial header caption inside the laptop bezel. */
  headerLabel?: string;
  className?: string;
}

const DRAG_SMOOTHING = 14;
const VELOCITY_WINDOW = 90;
const MAX_FLICK = 9;
/** How much slower a card follows per unit distance from the active one. 0 = no lag, 1 = edge cards barely move. */
const STAGGER_LAG_STRENGTH = 0.85;
/** Floor on a card's follow rate, as a fraction of the base rate, so far cards never stall. */
const MIN_FOLLOW_FRACTION = 0.6;

export default function ArcFlowCarousel({
  items = defaultItems,
  radiusRatio = 0.85,
  cardRatio = 0.21,
  minCardWidth = 150,
  maxCardWidth = 320,
  cardAspect = 0.62,
  overlap = -0.04,
  arcOffset = 0.5,
  smoothing = 5.5,
  dragSensitivity = 1.2,
  momentum = 1,
  snap = false,
  wheelControl = "horizontal",
  autoRotateSpeed = 0,
  pauseOnHover = true,
  paused = false,
  surfaceColor = "#000000",
  headerLabel = "Graphic Design · Posters & Logos",
  className = "",
}: ArcFlowCarouselCompProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const discRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const innerRefs = useRef<(HTMLDivElement | null)[]>([]);

  const reduceMotion = usePrefersReducedMotion();
  const tabHidden = useIsTabHidden();
  const effectivePaused = paused || tabHidden;

  // How many card slots the wheel needs so the wrap point stays off screen.
  const [slotCount, setSlotCount] = useState(() => Math.max(items.length, 12));
  const [activeIndex, setActiveIndex] = useState(0);
  const activeIndexRef = useRef(0);

  // Live geometry, recomputed on resize. Read by the ticker, never by render.
  const layoutRef = useRef({
    radius: 900,
    cardWidth: 220,
    cardHeight: 330,
    step: 0.14,
    centerX: 0,
    centerY: 0,
    maxAngle: 1,
  });

  // Wheel position in radians. `current` chases `target` every frame.
  const currentRef = useRef(0);
  const targetRef = useRef(0);
  // Each card's own eased position — chases `current`, not `target`, so
  // motion ripples outward from the active card instead of moving as one.
  const slotOffsetsRef = useRef<number[]>([]);
  const draggingRef = useRef(false);
  const pointerIdRef = useRef<number | null>(null);
  const lastXRef = useRef(0);
  const samplesRef = useRef<{ t: number; value: number }[]>([]);
  const revealRef = useRef(reduceMotion ? 1 : 0);
  const revealStartRef = useRef(0);
  const wheelSettleRef = useRef(0);
  const hoveredRef = useRef(false);

  const total = items.length;

  const stepByCard = useCallback((delta: number) => {
    const { step } = layoutRef.current;
    if (step <= 0) return;
    const snapped = Math.round(targetRef.current / step);
    targetRef.current = (snapped + delta) * step;
  }, []);

  const measure = useCallback(() => {
    const stage = stageRef.current;
    if (!stage || !total) return;

    const width = stage.offsetWidth;
    const height = stage.offsetHeight;
    if (width <= 0 || height <= 0) return;

    const metrics = computeArcMetrics({
      width,
      height,
      total,
      radiusRatio,
      cardRatio,
      minCardWidth,
      maxCardWidth,
      cardAspect,
      overlap,
      arcOffset,
    });

    layoutRef.current = {
      radius: metrics.radius,
      cardWidth: metrics.cardWidth,
      cardHeight: metrics.cardHeight,
      step: metrics.step,
      centerX: metrics.centerX,
      centerY: metrics.centerY,
      maxAngle: metrics.maxAngle,
    };

    const disc = discRef.current;
    if (disc) {
      disc.style.width = `${metrics.discRadius * 2}px`;
      disc.style.height = `${metrics.discRadius * 2}px`;
      disc.style.left = `${metrics.centerX}px`;
      disc.style.top = `${metrics.centerY - metrics.discRadius}px`;
    }

    setSlotCount((prev) => (metrics.slotCount === prev ? prev : metrics.slotCount));
  }, [arcOffset, cardAspect, cardRatio, maxCardWidth, minCardWidth, overlap, radiusRatio, total]);

  useLayoutEffect(() => {
    measure();

    const stage = stageRef.current;
    if (!stage || typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }

    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [measure]);

  // Render loop: one exponential lerp, then a transform per card.
  useEffect(() => {
    if (!total) return;

    const draw = (dt: number) => {
      const { radius, cardWidth, cardHeight, step, centerX, centerY, maxAngle } = layoutRef.current;
      const span = slotCount * step;
      const half = span / 2;
      const reveal = revealRef.current;
      const rate = draggingRef.current ? DRAG_SMOOTHING : reduceMotion ? DRAG_SMOOTHING : smoothing;
      const useUnifiedOffset = reduceMotion;

      const slotOffsets = slotOffsetsRef.current;
      if (slotOffsets.length !== slotCount) {
        slotOffsets.length = slotCount;
        slotOffsets.fill(currentRef.current);
      }

      for (let i = 0; i < slotCount; i += 1) {
        const card = cardRefs.current[i];
        if (!card) continue;

        if (useUnifiedOffset) {
          slotOffsets[i] = currentRef.current;
        } else {
          // Rank this card's distance from the active one using its own last
          // position — continuous enough to pick a follow rate from.
          const rankAngle = wrapArcAngle(i * step - slotOffsets[i], span);
          const distanceFactor = gsap.utils.clamp(0, 1, Math.abs(rankAngle) / maxAngle);

          // The touched/active card tracks the drag almost immediately; cards
          // further out follow it with more lag, so motion ripples outward
          // instead of the whole fan moving as one rigid piece.
          const followRate = Math.max(
            rate * (1 - distanceFactor * STAGGER_LAG_STRENGTH),
            rate * MIN_FOLLOW_FRACTION,
          );
          const followLerp = 1 - Math.exp(-followRate * dt);
          slotOffsets[i] += (currentRef.current - slotOffsets[i]) * followLerp;
        }

        // Wrap into [-half, half) so the strip of cards is endless.
        const baseAngle = wrapArcAngle(i * step - slotOffsets[i], span);

        if (Math.abs(baseAngle) > maxAngle) {
          if (card.style.visibility !== "hidden") card.style.visibility = "hidden";
          continue;
        }
        if (card.style.visibility === "hidden") card.style.visibility = "visible";

        const x = centerX + radius * Math.sin(baseAngle) - cardWidth / 2;
        const y = centerY - radius * Math.cos(baseAngle) - cardHeight / 2;

        card.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${baseAngle}rad)`;
        card.style.width = `${cardWidth}px`;
        card.style.height = `${cardHeight}px`;
        // Right always stacks over left, no exception for the active card —
        // a plain fanned hand of cards, ordered purely by position.
        card.style.zIndex = `${Math.round((baseAngle + half) * 1000)}`;

        const inner = innerRefs.current[i];
        if (inner && reveal < 1) {
          // Staggered entrance, outwards from the middle of the fan.
          const delay = Math.min(1, Math.abs(baseAngle) / maxAngle) * 0.28;
          const p = gsap.utils.clamp(0, 1, (reveal - delay) / (1 - delay || 1));
          const eased = 1 - Math.pow(1 - p, 3);
          inner.style.opacity = `${eased}`;
          inner.style.transform = `translate3d(0, ${(1 - eased) * cardHeight * 0.24}px, 0)`;
        } else if (inner && inner.style.opacity !== "1") {
          inner.style.opacity = "1";
          inner.style.transform = "translate3d(0, 0, 0)";
        }
      }

      const nextActive = computeArcActiveIndex(currentRef.current, step, total);
      if (nextActive !== activeIndexRef.current) {
        activeIndexRef.current = nextActive;
        setActiveIndex(nextActive);
      }
    };

    const tick = (_time: number, deltaTime: number) => {
      const dt = Math.min(deltaTime, 50) / 1000;
      const rate = draggingRef.current ? DRAG_SMOOTHING : reduceMotion ? DRAG_SMOOTHING : smoothing;
      const lerp = 1 - Math.exp(-rate * dt);

      const delta = targetRef.current - currentRef.current;
      currentRef.current += delta * lerp;

      if (Math.abs(delta) < 0.00002) currentRef.current = targetRef.current;

      if (revealRef.current < 1) {
        // Wall-clock, so a dropped frame can't stretch the entrance.
        const now = performance.now();
        if (!revealStartRef.current) revealStartRef.current = now;
        revealRef.current = Math.min(1, (now - revealStartRef.current) / 560);
      }

      // A slow constant drift, like the wheel is idling — paused mid-flick,
      // mid-hover, when externally paused, or once reduced motion asks for stillness.
      if (
        autoRotateSpeed &&
        !paused &&
        !reduceMotion &&
        !draggingRef.current &&
        !(pauseOnHover && hoveredRef.current)
      ) {
        targetRef.current += autoRotateSpeed * dt;
      }

      draw(dt);
    };

    // Land on the first card and paint one frame before the ticker starts.
    draw(1);
    if (effectivePaused) {
      return;
    }
    gsap.ticker.add(tick);

    return () => gsap.ticker.remove(tick);
  }, [autoRotateSpeed, effectivePaused, pauseOnHover, reduceMotion, slotCount, smoothing, total]);

  useEffect(() => {
    if (effectivePaused || total <= 1) return;
    const prevIdx = (activeIndex - 1 + total) % total;
    const nextIdx = (activeIndex + 1) % total;
    preloadMediaImages([items[prevIdx]?.src, items[nextIdx]?.src]);
  }, [activeIndex, effectivePaused, items, total]);

  // Pointer drag + flick.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !total) return;

    const pushSample = () => {
      const now = performance.now();
      const samples = samplesRef.current;
      samples.push({ t: now, value: targetRef.current });
      while (samples.length > 2 && now - samples[0].t > VELOCITY_WINDOW) samples.shift();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      if ((e.target as HTMLElement | null)?.closest('[data-cf-control="true"]')) return;
      draggingRef.current = true;
      pointerIdRef.current = e.pointerId;
      lastXRef.current = e.clientX;
      samplesRef.current = [{ t: performance.now(), value: targetRef.current }];
      // Kill any leftover flick the moment a finger lands.
      targetRef.current = currentRef.current;
      try {
        stage.setPointerCapture(e.pointerId);
      } catch {
        // Ignore synthetic or non-capturable pointer errors
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!draggingRef.current || e.pointerId !== pointerIdRef.current) return;
      const dxRaw = e.clientX - lastXRef.current;
      lastXRef.current = e.clientX;
      // Compensate for CSS transform scale on parent laptop frame.
      const rect = stage.getBoundingClientRect();
      const scale = rect.width > 0 && stage.offsetWidth > 0 ? rect.width / stage.offsetWidth : 1;
      const dx = dxRaw / scale;
      // Pixels along the rim -> radians, scaled by dragSensitivity.
      targetRef.current -= (dx * dragSensitivity) / layoutRef.current.radius;
      pushSample();
    };

    const endDrag = (e: PointerEvent) => {
      if (!draggingRef.current || e.pointerId !== pointerIdRef.current) return;
      draggingRef.current = false;
      pointerIdRef.current = null;
      try {
        if (stage.hasPointerCapture(e.pointerId)) stage.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore release errors when capture is already lost
      }

      pushSample();

      const { step } = layoutRef.current;
      let projected = targetRef.current;

      if (!reduceMotion) {
        const samples = samplesRef.current;
        const first = samples[0];
        const last = samples[samples.length - 1];
        const dt = last && first ? (last.t - first.t) / 1000 : 0;

        if (dt > 0.008) {
          // Velocity in rad/s. Handing the lerp `v / rate` keeps the card
          // speed continuous through the release — no jolt, no dead stop.
          const velocity = (last.value - first.value) / dt;
          const throw_ = gsap.utils.clamp(-MAX_FLICK, MAX_FLICK, velocity / smoothing) * momentum;
          projected = targetRef.current + throw_;
        }
      }

      targetRef.current = snap ? gsap.utils.snap(step, projected) : projected;
      samplesRef.current = [];
    };

    const onWheel = (e: WheelEvent) => {
      if (wheelControl === "off") return;
      const horizontal = Math.abs(e.deltaX) > Math.abs(e.deltaY);
      if (wheelControl === "horizontal" && !horizontal) return;

      const delta = horizontal ? e.deltaX : e.deltaY;
      e.preventDefault();
      e.stopPropagation();
      targetRef.current += (delta * dragSensitivity) / layoutRef.current.radius;

      if (snap) {
        // Wheel input arrives in bursts; settle on a card once it stops.
        window.clearTimeout(wheelSettleRef.current);
        wheelSettleRef.current = window.setTimeout(() => {
          targetRef.current = gsap.utils.snap(layoutRef.current.step, targetRef.current);
        }, 140);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const { step } = layoutRef.current;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        e.stopPropagation();
        targetRef.current += step;
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        e.stopPropagation();
        targetRef.current -= step;
      }
    };

    const onPointerEnter = () => {
      hoveredRef.current = true;
    };
    const onPointerLeave = () => {
      hoveredRef.current = false;
    };

    stage.addEventListener("pointerdown", onPointerDown);
    stage.addEventListener("pointermove", onPointerMove);
    stage.addEventListener("pointerup", endDrag);
    stage.addEventListener("pointercancel", endDrag);
    stage.addEventListener("pointerenter", onPointerEnter);
    stage.addEventListener("pointerleave", onPointerLeave);
    stage.addEventListener("wheel", onWheel, { passive: false });
    stage.addEventListener("keydown", onKeyDown);

    return () => {
      stage.removeEventListener("pointerdown", onPointerDown);
      stage.removeEventListener("pointermove", onPointerMove);
      stage.removeEventListener("pointerup", endDrag);
      stage.removeEventListener("pointercancel", endDrag);
      stage.removeEventListener("pointerenter", onPointerEnter);
      stage.removeEventListener("pointerleave", onPointerLeave);
      stage.removeEventListener("wheel", onWheel);
      stage.removeEventListener("keydown", onKeyDown);
      window.clearTimeout(wheelSettleRef.current);
    };
  }, [dragSensitivity, momentum, reduceMotion, smoothing, snap, total, wheelControl]);

  if (!total) return null;

  const slots = Array.from({ length: slotCount }, (_, i) => items[i % total]);

  return (
    <section
      data-testid="arc-flow-carousel"
      data-active-index={activeIndex}
      data-slide-total={total}
      className={`relative h-full w-full overflow-hidden select-none bg-black ${className}`}
      style={{ backgroundColor: surfaceColor }}
    >
      <div
        ref={stageRef}
        tabIndex={0}
        role="region"
        aria-label="Graphic design arc-flow showcase carousel"
        className="isolate z-0 absolute inset-0 outline-none"
        style={{ touchAction: "pan-y" }}
      >
        {/* The wheel the cards ride on. */}
        <div
          ref={discRef}
          aria-hidden
          className="pointer-events-none absolute -translate-x-1/2 rounded-full"
          style={{
            backgroundColor: surfaceColor,
            boxShadow: "none",
          }}
        />

        {slots.map((item, i) => (
          <div
            key={i}
            ref={(el) => {
              cardRefs.current[i] = el;
            }}
            className="group absolute top-0 left-0 will-change-transform"
            style={{ visibility: "hidden" }}
          >
            <div
              ref={(el) => {
                innerRefs.current[i] = el;
              }}
              className="relative h-full w-full overflow-hidden rounded-[10px] border border-white/10 bg-neutral-950"
              style={{
                opacity: reduceMotion ? 1 : 0,
                backgroundColor: item.bgColor ?? "#0a0a0a",
                padding: item.pad ?? "0px",
                boxShadow: "0 18px 40px -12px rgba(0,0,0,0.65), 0 2px 6px rgba(0,0,0,0.35)",
              }}
            >
              <img
                src={item.src}
                alt={item.alt ?? `Slide ${(i % total) + 1}`}
                decoding="async"
                draggable={false}
                onError={(e) => {
                  e.currentTarget.style.opacity = "0";
                }}
                className={`pointer-events-none block h-full w-full select-none ${
                  item.fit === "contain" ? "object-contain" : "object-cover"
                }`}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Bottom counter + accessible arrow buttons only */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-center justify-between gap-4 px-6 pb-5 pt-8 bg-gradient-to-t from-black/85 via-black/35 to-transparent">
        <button
          type="button"
          data-cf-control="true"
          aria-label="Previous graphic design piece"
          onClick={() => stepByCard(-1)}
          className="pointer-events-auto inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur-sm transition-colors hover:bg-white hover:text-black cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>

        <div
          className="text-center text-[13px] font-bold tracking-[0.14em] text-white/95 tabular-nums"
          data-testid="arc-flow-counter"
        >
          {String(activeIndex + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
        </div>

        <button
          type="button"
          data-cf-control="true"
          aria-label="Next graphic design piece"
          onClick={() => stepByCard(1)}
          className="pointer-events-auto inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur-sm transition-colors hover:bg-white hover:text-black cursor-pointer"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
