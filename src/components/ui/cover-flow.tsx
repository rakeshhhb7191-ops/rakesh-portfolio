import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { CoverFlowSlide, PHOTOGRAPHY_SLIDES } from '../../data/cases';
import { computeCoverTransform, wrapSlideIndex } from '../../utils/portfolioMath';
import { preloadMediaImages, useIsTabHidden } from '../../utils/useViewportActive';

export interface CoverFlowProps {
  items?: CoverFlowSlide[];
  autoplay?: boolean;
  autoplayIntervalMs?: number;
  paused?: boolean;
  reducedMotion?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

function getShortestSignedOffset(index: number, active: number, total: number): number {
  let diff = index - active;
  const half = total / 2;
  if (diff > half) diff -= total;
  if (diff < -half) diff += total;
  return diff;
}

const SlideArtwork: React.FC<{ item: CoverFlowSlide }> = ({ item }) => {
  const [c1, c2, accent] = item.palette;
  const variant = item.composition % 10;

  return (
    <div
      className="coverflow-artwork"
      style={{
        background: `linear-gradient(155deg, ${c1} 0%, ${c2} 100%)`,
      }}
    >
      <svg
        viewBox="0 0 320 320"
        className="coverflow-artwork-svg"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={`glow-${item.id}`} cx="50%" cy="42%" r="58%">
            <stop offset="0%" stopColor={accent} stopOpacity="0.62" />
            <stop offset="100%" stopColor={c1} stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect width="320" height="320" fill={`url(#glow-${item.id})`} />

        {variant === 0 && (
          <>
            <circle cx="220" cy="86" r="42" fill={accent} fillOpacity="0.45" />
            <path d="M0 240 L95 148 L175 205 L252 132 L320 198 L320 320 L0 320 Z" fill={c1} fillOpacity="0.88" />
            <path d="M0 268 L120 192 L222 246 L320 185 L320 320 L0 320 Z" fill="#070a09" fillOpacity="0.55" />
          </>
        )}
        {variant === 1 && (
          <>
            <rect x="44" y="42" width="108" height="236" fill={accent} fillOpacity="0.22" />
            <polygon points="152,42 290,126 290,278 152,278" fill="#000000" fillOpacity="0.34" />
            <line x1="0" y1="215" x2="320" y2="128" stroke={accent} strokeOpacity="0.5" strokeWidth="1.5" />
          </>
        )}
        {variant === 2 && (
          <>
            <rect x="116" y="34" width="88" height="220" rx="44" fill={accent} fillOpacity="0.5" />
            <rect x="134" y="56" width="52" height="198" rx="26" fill={c1} fillOpacity="0.72" />
            <ellipse cx="160" cy="276" rx="115" ry="18" fill={accent} fillOpacity="0.24" />
          </>
        )}
        {variant === 3 && (
          <>
            <path d="M0 110 Q90 80 180 132 T320 118" fill="none" stroke={accent} strokeWidth="2.5" strokeOpacity="0.6" />
            <path d="M0 165 Q110 125 210 185 T320 170" fill="none" stroke={accent} strokeWidth="3.5" strokeOpacity="0.75" />
            <path d="M0 220 Q100 188 195 238 T320 228" fill="none" stroke="#ffffff" strokeWidth="1.8" strokeOpacity="0.45" />
          </>
        )}
        {variant === 4 && (
          <>
            <circle cx="88" cy="96" r="24" fill={accent} fillOpacity="0.68" />
            <circle cx="192" cy="142" r="38" fill={accent} fillOpacity="0.36" />
            <circle cx="242" cy="84" r="16" fill="#ffffff" fillOpacity="0.55" />
            <circle cx="130" cy="212" r="28" fill={accent} fillOpacity="0.48" />
            <rect x="0" y="246" width="320" height="74" fill="#000000" fillOpacity="0.32" />
          </>
        )}
        {variant === 5 && (
          <>
            {Array.from({ length: 7 }).map((_, idx) => (
              <rect
                key={idx}
                x={20 + idx * 42}
                y={24 + (idx % 2) * 18}
                width="24"
                height="248"
                rx="12"
                fill={idx % 2 === 0 ? accent : '#000000'}
                fillOpacity={idx % 2 === 0 ? 0.24 : 0.35}
              />
            ))}
          </>
        )}
        {variant === 6 && (
          <>
            <path d="M0 170 C90 115, 210 210, 320 140 L320 320 L0 320 Z" fill={accent} fillOpacity="0.38" />
            <path d="M0 225 C115 170, 225 245, 320 198 L320 320 L0 320 Z" fill={c1} fillOpacity="0.9" />
          </>
        )}
        {variant === 7 && (
          <>
            <circle cx="160" cy="120" r="46" fill={accent} fillOpacity="0.72" />
            <path d="M74 320 C74 232, 110 190, 160 190 C210 190, 246 232, 246 320 Z" fill="#0b0d0c" fillOpacity="0.72" />
            <rect x="195" y="28" width="90" height="264" fill={accent} fillOpacity="0.12" />
          </>
        )}
        {variant === 8 && (
          <>
            <circle cx="160" cy="148" r="78" fill="none" stroke={accent} strokeOpacity="0.6" strokeWidth="2" />
            <circle cx="160" cy="148" r="48" fill={accent} fillOpacity="0.38" />
            <line x1="160" y1="22" x2="160" y2="274" stroke={accent} strokeOpacity="0.35" strokeWidth="1" />
            <line x1="34" y1="148" x2="286" y2="148" stroke={accent} strokeOpacity="0.35" strokeWidth="1" />
          </>
        )}
        {variant === 9 && (
          <>
            <ellipse cx="160" cy="152" rx="112" ry="74" transform={`rotate(${item.composition * 14} 160 152)`} fill="none" stroke={accent} strokeWidth="2.5" strokeOpacity="0.65" />
            <ellipse cx="160" cy="152" rx="74" ry="44" transform={`rotate(${-item.composition * 10} 160 152)`} fill={accent} fillOpacity="0.22" />
            <circle cx="160" cy="152" r="22" fill="#ffffff" fillOpacity="0.78" />
          </>
        )}
      </svg>
    </div>
  );
};

export const CoverFlow: React.FC<CoverFlowProps> = ({
  items = PHOTOGRAPHY_SLIDES,
  autoplay = true,
  autoplayIntervalMs = 2600,
  paused = false,
  reducedMotion = false,
  className = '',
  style,
}) => {
  const total = items.length;
  const tabHidden = useIsTabHidden();
  const [activeIndex, setActiveIndex] = useState(0);
  const [isHovering, setIsHovering] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [failedIds, setFailedIds] = useState<Record<string, boolean>>({});

  const markImageFailed = useCallback((id: string) => {
    setFailedIds((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  }, []);

  const dragStartXRef = useRef(0);
  const dragAccumRef = useRef(0);
  const didDragMoveRef = useRef(false);

  const goTo = useCallback(
    (nextIndex: number) => {
      setActiveIndex(wrapSlideIndex(nextIndex, total));
    },
    [total]
  );

  const stepBy = useCallback(
    (delta: number) => {
      setActiveIndex((prev) => wrapSlideIndex(prev + delta, total));
    },
    [total]
  );

  useEffect(() => {
    if (paused || tabHidden || total <= 1) return;
    const prevIdx = wrapSlideIndex(activeIndex - 1, total);
    const nextIdx = wrapSlideIndex(activeIndex + 1, total);
    preloadMediaImages([items[prevIdx]?.imageUrl, items[nextIdx]?.imageUrl]);
  }, [activeIndex, items, paused, tabHidden, total]);

  useEffect(() => {
    if (!autoplay || paused || tabHidden || reducedMotion || isHovering || isDragging || total <= 1) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => wrapSlideIndex(prev + 1, total));
    }, autoplayIntervalMs);
    return () => window.clearInterval(timer);
  }, [autoplay, autoplayIntervalMs, isDragging, isHovering, paused, reducedMotion, tabHidden, total]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if ((e.target as HTMLElement).closest('button[data-cf-control="true"]')) return;
    dragStartXRef.current = e.clientX;
    dragAccumRef.current = 0;
    didDragMoveRef.current = false;
    setIsDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture failures
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStartXRef.current;
    dragStartXRef.current = e.clientX;
    dragAccumRef.current += dx;

    if (Math.abs(dragAccumRef.current) > 6) {
      didDragMoveRef.current = true;
    }

    if (Math.abs(dragAccumRef.current) >= 48) {
      const steps = Math.trunc(dragAccumRef.current / 48);
      if (steps !== 0) {
        stepBy(-steps);
        dragAccumRef.current -= steps * 48;
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore capture failures
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const primaryDelta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(primaryDelta) < 10) return;
    stepBy(primaryDelta > 0 ? 1 : -1);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      e.stopPropagation();
      stepBy(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      e.stopPropagation();
      stepBy(-1);
    }
  };

  const activeItem = items[activeIndex] ?? items[0];

  return (
    <div
      className={`coverflow-root ${isDragging ? 'is-dragging' : ''} ${className}`}
      style={{ backgroundColor: '#f5f5f5', ...style }}
      tabIndex={0}
      role="region"
      aria-roledescription="carousel"
      aria-label="Photography gallery cover flow"
      data-testid="photography-coverflow"
      data-slide-index={activeIndex}
      data-slide-total={total}
      data-dragging={isDragging ? 'true' : 'false'}
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => {
        setIsHovering(false);
        setIsDragging(false);
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onWheel={handleWheel}
      onKeyDown={handleKeyDown}
    >
      {/* 3D Perspective Stage */}
      <div className="coverflow-stage">
        {items.map((item, idx) => {
          const offset = getShortestSignedOffset(idx, activeIndex, total);
          const tx = computeCoverTransform(offset);
          if (!tx.visible) return null;

          const isCenter = offset === 0;
          return (
            <button
              key={item.id}
              type="button"
              className={`coverflow-card ${isCenter ? 'is-center' : ''}`}
              style={{
                zIndex: tx.zIndex,
                opacity: tx.opacity,
                transform: `translate3d(calc(-50% + ${tx.translateX}px), -50%, ${tx.translateZ}px) rotateY(${tx.rotateY}deg) scale(${tx.scale})`,
              }}
              onClick={() => {
                if (didDragMoveRef.current) return;
                if (isCenter) {
                  stepBy(1);
                } else {
                  goTo(idx);
                }
              }}
              aria-label={`Slide ${item.indexLabel}: ${item.title}`}
              aria-current={isCenter ? 'true' : undefined}
              tabIndex={isCenter ? 0 : -1}
            >
              <div className="coverflow-card-face">
                {item.imageUrl && !failedIds[item.id] ? (
                  <img
                    src={item.imageUrl}
                    alt={`${item.title} — ${item.caption}`}
                    className="coverflow-card-img"
                    style={{ objectPosition: item.objectPosition ?? 'center center' }}
                    loading="eager"
                    decoding="async"
                    draggable={false}
                    referrerPolicy="no-referrer"
                    onError={() => markImageFailed(item.id)}
                  />
                ) : (
                  <SlideArtwork item={item} />
                )}
              </div>

              {/* Subtle gallery floor reflection */}
              <div className="coverflow-reflection" aria-hidden="true">
                {item.imageUrl && !failedIds[item.id] ? (
                  <img
                    src={item.imageUrl}
                    alt=""
                    className="coverflow-card-img"
                    style={{ objectPosition: item.objectPosition ?? 'center center' }}
                    loading="eager"
                    decoding="async"
                    draggable={false}
                    referrerPolicy="no-referrer"
                    onError={() => markImageFailed(item.id)}
                  />
                ) : (
                  <SlideArtwork item={item} />
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Minimalist Gallery Footer: Counting Number & Arrows Only */}
      <div className="coverflow-footer">
        <button
          type="button"
          data-cf-control="true"
          className="coverflow-nav-btn"
          onClick={() => stepBy(-1)}
          aria-label="Previous photography slide"
        >
          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="coverflow-meta">
          <div className="coverflow-meta-counter" data-testid="photography-counter">
            {String(activeIndex + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
          </div>
        </div>

        <button
          type="button"
          data-cf-control="true"
          className="coverflow-nav-btn"
          onClick={() => stepBy(1)}
          aria-label="Next photography slide"
        >
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
