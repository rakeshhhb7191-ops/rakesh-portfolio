"use client";

import * as React from "react";
import gsap from "gsap";
import { ChevronLeft, ChevronRight, Volume2, VolumeX } from "lucide-react";
import {
  cardPose,
  clamp01,
  clampDeckPosition,
  deckAdvance,
  fallAngle,
  isAutoplayNotAllowedError,
  isDeckCardVisibleIndex,
  normalizeMediaVideoUrl,
  resolveTumbleVideoMuted,
  wrapDeckIndex as wrap,
  type TumblePose as Pose,
} from "@/src/utils/portfolioMath";
import {
  preloadMediaImages,
  releaseVideoElement,
  useIsTabHidden,
} from "@/src/utils/useViewportActive";

export { clamp01, wrap, fallAngle, deckAdvance, cardPose, type Pose };

export type TumbleCard = {
  src: string;
  alt?: string;
  videoUrl?: string;
  hasAudio?: boolean;
  objectPosition?: string;
};

export type TumbleDeckShowcaseProps = {
  cards: TumbleCard[];
  /** Any CSS length. Default 100svh. */
  height?: number | string;
  /** Card width / height. */
  aspect?: number;
  /** Wheel / trackpad travel (px) that tips one card. */
  scrollPerCard?: number;
  /** How many upright cards show behind the front one. */
  depth?: number;
  background?: string;
  paused?: boolean;
  className?: string;
  style?: React.CSSProperties;
  ariaLabel?: string;
};

export default function TumbleDeckShowcase({
  cards,
  height = "100%",
  aspect = 1.9,
  scrollPerCard = 220,
  depth = 5,
  background = "#091724",
  paused = false,
  className,
  style,
  ariaLabel = "Aerial cinematography showcase",
}: TumbleDeckShowcaseProps) {
  const rootRef = React.useRef<HTMLDivElement>(null);
  const sceneRef = React.useRef<HTMLDivElement>(null);
  const whiteFlashRef = React.useRef<HTMLDivElement>(null);
  const cardRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  const imgRefs = React.useRef<(HTMLImageElement | null)[]>([]);
  const videoRefs = React.useRef<(HTMLVideoElement | null)[]>([]);
  const slotK = React.useRef<number[]>([]);
  const state = React.useRef({ pos: 0 });
  const geo = React.useRef({ h: 200, gap: 44 });
  const n = cards.length;
  // Two on the floor, the falling one, the front one, `depth` behind, one fading in.
  const pool = n ? depth + 5 : 0;

  const [activeIndex, setActiveIndex] = React.useState(0);
  const activeIndexRef = React.useRef(0);
  const frontIndexRef = React.useRef(0);
  const lastFlashedFrontRef = React.useRef<number>(0);
  const suppressFlashUntilRef = React.useRef<number>(0);
  const [userMuted, setUserMuted] = React.useState(false);
  const [autoplayBlockedAudio, setAutoplayBlockedAudio] = React.useState(false);
  const [frontBuffering, setFrontBuffering] = React.useState(false);
  const lastSyncedFrontRef = React.useRef<number>(-1);
  const tabHidden = useIsTabHidden();
  const effectivePaused = paused || tabHidden;
  const pausedRef = React.useRef(effectivePaused);
  pausedRef.current = effectivePaused;
  const userMutedRef = React.useRef(userMuted);
  userMutedRef.current = userMuted;
  const autoplayBlockedRef = React.useRef(autoplayBlockedAudio);
  autoplayBlockedRef.current = autoplayBlockedAudio;

  const triggerWhiteFlash = React.useCallback((onPeak?: () => void) => {
    const el = whiteFlashRef.current;
    if (!el) {
      onPeak?.();
      return;
    }
    gsap.killTweensOf(el);
    gsap.set(el, { opacity: 0 });
    const tl = gsap.timeline();
    tl.to(el, {
      opacity: 0.94,
      duration: 0.14,
      ease: "power2.in",
      onComplete: () => {
        onPeak?.();
      },
    }).to(el, {
      opacity: 0,
      duration: 0.34,
      ease: "power2.out",
    });
  }, []);

  const attemptPlayFrontVideo = React.useCallback(
    (vid: HTMLVideoElement, card: TumbleCard) => {
      if (pausedRef.current) return;
      const shouldMute = resolveTumbleVideoMuted(
        card.hasAudio,
        userMutedRef.current,
        autoplayBlockedRef.current
      );
      vid.muted = shouldMute;
      if (vid.readyState >= 2 || !vid.paused) {
        vid.style.opacity = "1";
      }
      if (!vid.paused) return;
      const playPromise = vid.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch((err: unknown) => {
          // Only fall back to muted playback when browser autoplay policy actually rejects audio
          if (!vid.muted && isAutoplayNotAllowedError(err)) {
            autoplayBlockedRef.current = true;
            setAutoplayBlockedAudio(true);
            vid.muted = true;
            vid.play().catch(() => {});
          }
        });
      }
    },
    []
  );

  const unlockAudioPlayback = React.useCallback(() => {
    if (autoplayBlockedRef.current) {
      autoplayBlockedRef.current = false;
      setAutoplayBlockedAudio(false);
    }
    if (pausedRef.current || userMutedRef.current) return;
    const frontK = frontIndexRef.current;
    const card = cards[frontK];
    if (!card || card.hasAudio === false) return;
    for (let j = 0; j < pool; j += 1) {
      if (slotK.current[j] !== frontK) continue;
      const vid = videoRefs.current[j];
      if (!vid || !vid.dataset.loadedUrl) continue;
      vid.muted = false;
      if (vid.readyState >= 2) {
        vid.style.opacity = "1";
      }
      if (vid.paused) {
        attemptPlayFrontVideo(vid, card);
      }
    }
  }, [attemptPlayFrontVideo, cards, pool]);

  const syncVideos = React.useCallback(
    (frontK: number, force = false) => {
      if (!n) return;
      const frontChanged = frontIndexRef.current !== frontK;
      frontIndexRef.current = frontK;
      if (frontChanged) setFrontBuffering(false);
      if (!force && lastSyncedFrontRef.current === frontK) return;
      lastSyncedFrontRef.current = frontK;

      for (let j = 0; j < pool; j += 1) {
        const vid = videoRefs.current[j];
        if (!vid) continue;
        const k = slotK.current[j];
        if (k === undefined || !isDeckCardVisibleIndex(k, n)) {
          vid.dataset.frontActive = "0";
          if (!vid.paused) vid.pause();
          vid.muted = true;
          vid.style.opacity = "0";
          continue;
        }
        const card = cards[k];
        const playableUrl = normalizeMediaVideoUrl(card?.videoUrl);
        const isFront = !pausedRef.current && k === frontK && Boolean(playableUrl);
        const withinPreloadWindow = !pausedRef.current && Math.abs(k - frontK) <= 1;

        if (!playableUrl) {
          vid.dataset.frontActive = "0";
          if (!vid.paused) vid.pause();
          vid.style.opacity = "0";
          continue;
        }

        // Release distant slots so bandwidth and hardware decoders focus solely on active and next clips
        if (!withinPreloadWindow) {
          vid.dataset.frontActive = "0";
          if (!vid.paused) vid.pause();
          vid.muted = true;
          vid.style.opacity = "0";
          if (vid.dataset.loadedUrl) {
            delete vid.dataset.loadedUrl;
            vid.removeAttribute("src");
            vid.load();
          }
          continue;
        }

        const desiredPreload = k === frontK ? "auto" : "metadata";
        if (vid.preload !== desiredPreload) {
          vid.preload = desiredPreload;
        }

        if (vid.dataset.loadedUrl !== playableUrl) {
          vid.dataset.loadedUrl = playableUrl;
          vid.dataset.frontActive = "0";
          vid.style.opacity = "0";
          vid.src = playableUrl;
          vid.load();
        }

        if (isFront) {
          if (vid.dataset.frontActive !== "1") {
            vid.dataset.frontActive = "1";
            setFrontBuffering(vid.readyState < 3);
            if (vid.readyState >= 1 && vid.currentTime > 0.08) {
              try {
                vid.currentTime = 0;
              } catch {
                // ignore seek error before metadata
              }
            }
          }
          attemptPlayFrontVideo(vid, card);
        } else {
          vid.dataset.frontActive = "0";
          if (!vid.paused) vid.pause();
          vid.muted = true;
          if (vid.readyState >= 1 && vid.currentTime > 0) {
            try {
              vid.currentTime = 0;
            } catch {
              // ignore seek error
            }
          }
          vid.style.opacity = "0";
        }
      }
    },
    [attemptPlayFrontVideo, cards, n, pool]
  );

  const paint = React.useCallback(() => {
    const pos = clampDeckPosition(state.current.pos, n);
    state.current.pos = pos;
    const { gap } = geo.current;
    const base = Math.floor(pos) - 2;
    const frontK = Math.round(pos);

    if (frontK !== activeIndexRef.current) {
      activeIndexRef.current = frontK;
      setActiveIndex(frontK);
      if (frontK !== lastFlashedFrontRef.current) {
        lastFlashedFrontRef.current = frontK;
        if (performance.now() > suppressFlashUntilRef.current) {
          triggerWhiteFlash();
        }
      }
    }

    cardRefs.current.forEach((el, j) => {
      const img = imgRefs.current[j];
      const vid = videoRefs.current[j];
      if (!el || !img || j >= pool) return;
      const k = base + wrap(j - base, pool);
      if (!isDeckCardVisibleIndex(k, n)) {
        slotK.current[j] = k;
        el.style.opacity = "0";
        el.style.visibility = "hidden";
        return;
      }
      if (slotK.current[j] !== k) {
        slotK.current[j] = k;
        const c = cards[k];
        img.style.opacity = "1";
        img.src = c.src;
        img.alt = c.alt ?? "";
        img.style.objectPosition = c.objectPosition ?? "50% 40%";
        if (vid) {
          vid.style.objectPosition = c.objectPosition ?? "50% 40%";
        }
      }
      const p = cardPose(k, pos, depth);
      el.style.transform = `translate3d(0, ${-p.lift}px, ${p.z * gap}px) rotateX(${p.angle}deg)`;
      el.style.opacity = String(p.opacity);
      el.style.visibility = p.opacity > 0.01 ? "visible" : "hidden";
      const shade = p.flat ? 0.08 : (-p.angle / 90) * 0.08;
      el.style.setProperty("--td-shade", String(shade));
    });

    syncVideos(frontK, false);
  }, [cards, depth, n, pool, syncVideos, triggerWhiteFlash]);

  // Re-point slots when card array changes.
  React.useLayoutEffect(() => {
    slotK.current = [];
    lastSyncedFrontRef.current = -1;
    lastFlashedFrontRef.current = 0;
  }, [cards]);

  // Re-sync active videos when paused/mute changes externally.
  React.useEffect(() => {
    syncVideos(frontIndexRef.current, true);
  }, [effectivePaused, userMuted, autoplayBlockedAudio, syncVideos]);

  // Preload adjacent poster stills and release video decoders cleanly on unmount.
  React.useEffect(() => {
    if (effectivePaused || n <= 1) return;
    preloadMediaImages([cards[activeIndex - 1]?.src, cards[activeIndex + 1]?.src]);
  }, [activeIndex, cards, effectivePaused, n]);

  React.useEffect(() => {
    const videos = videoRefs.current;
    return () => {
      videos.forEach((vid) => releaseVideoElement(vid));
    };
  }, []);

  // Cleanup white flash tween on unmount
  React.useEffect(() => {
    const flashEl = whiteFlashRef.current;
    return () => {
      if (flashEl) gsap.killTweensOf(flashEl);
    };
  }, []);

  // Automatically unlock audio as soon as user interacts anywhere on the page
  React.useEffect(() => {
    if (!autoplayBlockedAudio) return;
    const onGesture = () => unlockAudioPlayback();
    window.addEventListener("pointerdown", onGesture, { capture: true, passive: true });
    window.addEventListener("keydown", onGesture, { capture: true });
    return () => {
      window.removeEventListener("pointerdown", onGesture, { capture: true });
      window.removeEventListener("keydown", onGesture, { capture: true });
    };
  }, [autoplayBlockedAudio, unlockAudioPlayback]);

  // Fit large card dimensions, perspective, and centered vertical framing inside the laptop viewport.
  React.useLayoutEffect(() => {
    const root = rootRef.current;
    const scene = sceneRef.current;
    if (!root || !scene) return;
    const fit = () => {
      const W0 = root.clientWidth;
      const H0 = root.clientHeight;
      if (W0 <= 0 || H0 <= 0) return;
      const wFrac = W0 < 420 ? 0.94 : 0.92;
      const h = Math.max(120, Math.min((W0 * wFrac) / aspect, H0 * 0.78, 620));
      const w = h * aspect;
      const top = Math.max(24, H0 * 0.50 - 0.56 * h);
      geo.current = { h, gap: 0.21 * h };
      scene.style.perspective = `${5.8 * h}px`;
      scene.style.perspectiveOrigin = `50% ${top - 1.48 * h}px`;
      root.style.setProperty("--td-w", `${w}px`);
      root.style.setProperty("--td-h", `${h}px`);
      root.style.setProperty("--td-top", `${top}px`);
      paint();
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(root);
    return () => ro.disconnect();
  }, [aspect, paint]);

  const api = React.useRef<{
    step: (dir: 1 | -1) => void;
    jumpTo: (index: number) => void;
  }>({ step: () => {}, jumpTo: () => {} });
  const dragged = React.useRef(false);

  React.useEffect(() => {
    const root = rootRef.current;
    if (!root || n === 0) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const s = state.current;
    let target = s.pos;
    let running = false;
    let idle: ReturnType<typeof setTimeout> | undefined;
    let acc = 0;

    const follow = () => {
      const dt = gsap.ticker.deltaRatio(60) / 60;
      s.pos += (target - s.pos) * (1 - Math.exp(-dt * 9));
      if (Math.abs(target - s.pos) < 2e-3) {
        s.pos = target;
        gsap.ticker.remove(follow);
        running = false;
      }
      paint();
    };

    const push = (to: number) => {
      const stepBounded = Math.max(Math.round(s.pos) - 3, Math.min(Math.round(s.pos) + 3, to));
      target = clampDeckPosition(stepBounded, n);
      if (reduce) {
        s.pos = target;
        paint();
      } else if (!running && Math.abs(target - s.pos) >= 1e-4) {
        running = true;
        gsap.ticker.add(follow);
      }
    };

    const settle = (bias = 0) => {
      const snapped =
        bias > 0 ? Math.floor(target + 0.7) : bias < 0 ? Math.ceil(target - 0.7) : Math.round(target);
      push(clampDeckPosition(snapped, n));
    };

    api.current.step = (dir) => push(clampDeckPosition(Math.round(target) + dir, n));
    api.current.jumpTo = (index) => {
      const clamped = clampDeckPosition(index, n);
      clearTimeout(idle);
      if (running) {
        gsap.ticker.remove(follow);
        running = false;
      }
      suppressFlashUntilRef.current = performance.now() + 260;
      target = clamped;
      s.pos = clamped;
      lastFlashedFrontRef.current = clamped;
      paint();
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const scale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? root.clientHeight : 1;
      const d = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * scale;
      if (reduce) {
        acc += d;
        while (Math.abs(acc) >= scrollPerCard) {
          const dir = Math.sign(acc);
          acc -= dir * scrollPerCard;
          push(target + dir);
        }
        return;
      }
      push(target + d / scrollPerCard);
      clearTimeout(idle);
      idle = setTimeout(() => settle(Math.sign(d)), 140);
    };

    let drag: { id: number; y: number; travel: number; last: number } | null = null;
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      if ((e.target as HTMLElement | null)?.closest('[data-td-control="true"]')) return;
      drag = { id: e.pointerId, y: e.clientY, travel: 0, last: 0 };
      dragged.current = false;
      clearTimeout(idle);
    };

    const onMove = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dy = drag.y - e.clientY;
      drag.y = e.clientY;
      drag.travel += Math.abs(dy);
      if (dy) drag.last = Math.sign(dy);
      if (drag.travel > 6 && !dragged.current) {
        dragged.current = true;
        try {
          root.setPointerCapture(e.pointerId);
        } catch {
          // Ignore synthetic or non-capturable pointer errors
        }
      }
      if (dragged.current && !reduce) {
        push(target + dy / (geo.current.h * 1.1));
      }
    };

    const onUp = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (dragged.current) {
        if (reduce) push(Math.round(target) + (drag.last || 0));
        else settle(drag.last);
      }
      drag = null;
    };

    root.addEventListener("wheel", onWheel, { passive: false });
    root.addEventListener("pointerdown", onDown);
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerup", onUp);
    root.addEventListener("pointercancel", onUp);
    paint();

    return () => {
      clearTimeout(idle);
      gsap.ticker.remove(follow);
      root.removeEventListener("wheel", onWheel);
      root.removeEventListener("pointerdown", onDown);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerup", onUp);
      root.removeEventListener("pointercancel", onUp);
    };
  }, [n, scrollPerCard, paint]);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown" || e.key === " " || e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      unlockAudioPlayback();
      api.current.step(1);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault();
      e.stopPropagation();
      unlockAudioPlayback();
      api.current.step(-1);
    }
  };

  const activeCard = cards[activeIndex];
  const hasActiveAudioVideo = Boolean(
    normalizeMediaVideoUrl(activeCard?.videoUrl) && activeCard?.hasAudio !== false
  );
  const isCurrentlyMuted = resolveTumbleVideoMuted(
    activeCard?.hasAudio,
    userMuted,
    autoplayBlockedAudio
  );

  return (
    <div
      ref={rootRef}
      role="region"
      aria-roledescription="carousel"
      aria-label={ariaLabel}
      data-testid="tumble-deck-showcase"
      data-active-index={activeIndex}
      data-slide-total={n}
      tabIndex={0}
      onKeyDown={onKey}
      onClick={(e) => {
        if ((e.target as HTMLElement | null)?.closest('[data-td-control="true"]')) return;
        unlockAudioPlayback();
        if (!dragged.current) api.current.step(1);
      }}
      className={[
        "td-root relative h-full w-full touch-none overflow-hidden outline-none select-none",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      style={{ height, background, ...style }}
    >
      <style>{`
        .td-scene { position: absolute; inset: 0; transform-style: preserve-3d; }
        .td-card {
          position: absolute; left: 50%; top: var(--td-top);
          width: var(--td-w); height: var(--td-h); margin-left: calc(var(--td-w) / -2);
          transform-origin: 50% 100%; transform-style: preserve-3d;
          backface-visibility: hidden; will-change: transform, opacity;
          border-radius: 8px; overflow: hidden; cursor: pointer;
          background: #0d2233;
          box-shadow:
            0 18px 46px rgba(2, 10, 20, 0.56),
            0 0 0 1px rgba(211, 236, 252, 0.16);
        }
        .td-card img,
        .td-card video {
          position: absolute; inset: 0;
          display: block; width: 100%; height: 100%; max-width: none;
          object-fit: cover; pointer-events: none;
        }
        .td-card video {
          opacity: 0;
          transition: opacity 200ms ease;
        }
        .td-card::after {
          content: ""; position: absolute; inset: 0; pointer-events: none; z-index: 2;
          background: #000; opacity: var(--td-shade, 0);
        }
        .td-root:focus-visible { box-shadow: inset 0 0 0 2px #8cd0fa; }
      `}</style>

      {/* Atmospheric gradient vignette fitting the studio cobalt palette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_78%_70%_at_50%_42%,rgba(41,91,125,0.42)_0%,rgba(9,23,36,0.92)_100%)]"
      />

      <div ref={sceneRef} className="td-scene">
        {Array.from({ length: pool }, (_, j) => (
          <div
            key={j}
            ref={(el) => {
              cardRefs.current[j] = el;
            }}
            className="td-card"
          >
            <img
              ref={(el) => {
                imgRefs.current[j] = el;
              }}
              alt=""
              width={720}
              height={Math.round(720 / aspect)}
              draggable={false}
              decoding="async"
              onError={(e) => {
                e.currentTarget.style.opacity = "0";
              }}
            />
            <video
              ref={(el) => {
                videoRefs.current[j] = el;
              }}
              loop={n <= 1}
              playsInline
              preload="metadata"
              onLoadedData={(e) => {
                const vid = e.currentTarget;
                const k = slotK.current[j];
                if (k !== undefined && k === frontIndexRef.current && !pausedRef.current) {
                  vid.style.opacity = "1";
                  setFrontBuffering(false);
                  const card = cards[k];
                  if (card) attemptPlayFrontVideo(vid, card);
                }
              }}
              onCanPlay={(e) => {
                const vid = e.currentTarget;
                const k = slotK.current[j];
                if (k !== undefined && k === frontIndexRef.current && !pausedRef.current) {
                  vid.style.opacity = "1";
                  setFrontBuffering(false);
                  const card = cards[k];
                  if (card) attemptPlayFrontVideo(vid, card);
                }
              }}
              onCanPlayThrough={(e) => {
                const vid = e.currentTarget;
                const k = slotK.current[j];
                if (k !== undefined && k === frontIndexRef.current && !pausedRef.current) {
                  setFrontBuffering(false);
                  const card = cards[k];
                  if (card && vid.paused) attemptPlayFrontVideo(vid, card);
                }
              }}
              onPlaying={(e) => {
                const vid = e.currentTarget;
                const k = slotK.current[j];
                if (k !== undefined && k === frontIndexRef.current && !pausedRef.current) {
                  vid.style.opacity = "1";
                  setFrontBuffering(false);
                }
              }}
              onWaiting={(e) => {
                const k = slotK.current[j];
                if (k !== undefined && k === frontIndexRef.current && !pausedRef.current && e.currentTarget.readyState < 3) {
                  setFrontBuffering(true);
                }
              }}
              onStalled={(e) => {
                const k = slotK.current[j];
                if (k !== undefined && k === frontIndexRef.current && !pausedRef.current && e.currentTarget.readyState < 3) {
                  setFrontBuffering(true);
                }
              }}
              onTimeUpdate={(e) => {
                const vid = e.currentTarget;
                const k = slotK.current[j];
                if (
                  k !== undefined &&
                  k === frontIndexRef.current &&
                  !pausedRef.current &&
                  vid.readyState >= 2
                ) {
                  if (vid.style.opacity !== "1") vid.style.opacity = "1";
                  setFrontBuffering(false);
                }
              }}
              onEnded={() => {
                const k = slotK.current[j];
                if (k === undefined || k !== frontIndexRef.current || pausedRef.current || n <= 1) {
                  return;
                }
                const nextIndex = (k + 1) % n;
                triggerWhiteFlash(() => {
                  api.current.jumpTo(nextIndex);
                });
              }}
              onError={(e) => {
                e.currentTarget.style.opacity = "0";
                setFrontBuffering(false);
              }}
            />
          </div>
        ))}
      </div>

      {frontBuffering && !paused && Boolean(cards[activeIndex]?.videoUrl) && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-3.5 right-3.5 z-20 inline-flex items-center gap-1.5 rounded-full bg-[#091724]/75 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#cce8fa] backdrop-blur-sm border border-white/15"
        >
          <span className="h-2 w-2 rounded-full border border-[#8cd0fa] border-t-transparent animate-spin" />
          Loading
        </div>
      )}

      {/* Clean White Dissolve Flash Overlay triggered whenever a video finishes or transitions */}
      <div
        ref={whiteFlashRef}
        aria-hidden="true"
        data-testid="aerial-white-flash"
        className="pointer-events-none absolute inset-0 z-10 bg-white opacity-0"
      />

      {/* Minimal counter + arrow navigation only inside the laptop */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-center justify-between gap-4 px-6 pb-3.5 pt-7 bg-gradient-to-t from-[#061019]/90 via-[#061019]/35 to-transparent">
        <button
          type="button"
          data-td-control="true"
          disabled={activeIndex <= 0}
          aria-label="Previous aerial frame"
          onClick={() => {
            unlockAudioPlayback();
            api.current.step(-1);
          }}
          className="pointer-events-auto inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur-sm transition-colors hover:bg-white hover:text-[#091724] cursor-pointer disabled:opacity-30 disabled:pointer-events-none"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-3">
          <div
            className="text-center text-[13px] font-bold tracking-[0.14em] text-white/95 tabular-nums"
            data-testid="aerial-tumble-counter"
          >
            {String(activeIndex + 1).padStart(2, "0")} / {String(n).padStart(2, "0")}
          </div>

          {hasActiveAudioVideo && (
            <button
              type="button"
              data-td-control="true"
              aria-label={isCurrentlyMuted ? "Unmute aerial video" : "Mute aerial video"}
              onClick={() => {
                setAutoplayBlockedAudio(false);
                autoplayBlockedRef.current = false;
                setUserMuted((prev) => {
                  const next = !prev;
                  userMutedRef.current = next;
                  return next;
                });
              }}
              className="pointer-events-auto inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur-sm transition-colors hover:bg-white hover:text-[#091724] cursor-pointer"
            >
              {isCurrentlyMuted ? (
                <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          )}
        </div>

        <button
          type="button"
          data-td-control="true"
          disabled={activeIndex >= n - 1}
          aria-label="Next aerial frame"
          onClick={() => {
            unlockAudioPlayback();
            api.current.step(1);
          }}
          className="pointer-events-auto inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur-sm transition-colors hover:bg-white hover:text-[#091724] cursor-pointer disabled:opacity-30 disabled:pointer-events-none"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <span className="sr-only" aria-live="polite">
        {`${n} aerial shots. Scroll, drag, click, or use arrow keys to flip through them.`}
      </span>
    </div>
  );
}
