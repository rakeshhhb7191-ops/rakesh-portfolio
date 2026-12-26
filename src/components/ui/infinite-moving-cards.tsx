'use client';

import * as React from 'react';
import {
  motion,
  useAnimationFrame,
  useMotionValue,
  useReducedMotion,
} from 'framer-motion';
import { cn } from '@/src/lib/utils';

export type InfiniteMovingCardItem = {
  id?: string | number;
  title?: string;
  description?: string;
  image?: string;
  avatar?: string;
  name?: string;
  role?: string;
  rating?: number;
  tags?: string[];
  isLiveUserReview?: boolean;
};

export type InfiniteMovingCardsProps<
  T extends InfiniteMovingCardItem = InfiniteMovingCardItem,
> = {
  items: T[];
  direction?: 'left' | 'right';
  speed?: 'slow' | 'normal' | 'fast';
  pauseOnHover?: boolean;
  className?: string;
  cardClassName?: string;
  gap?: number;
  loop?: boolean;
  showGradientMask?: boolean;
  paused?: boolean;
  renderItem?: (item: T, index: number) => React.ReactNode;
};

const SPEED_PX_PER_SEC: Record<
  NonNullable<InfiniteMovingCardsProps['speed']>,
  number
> = {
  slow: 26,
  normal: 44,
  fast: 74,
};

function renderStars(rating: number) {
  const stars = Math.max(0, Math.min(5, Math.round(rating)));
  return Array.from({ length: stars }, (_, i) => (
    <span key={`star-${i}`} className="text-amber-500" aria-hidden="true">
      ★
    </span>
  ));
}

function getInitials(name?: string): string {
  if (!name) return 'CL';
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((part) => /[A-Za-z]/.test(part));
  if (parts.length === 0) return 'CL';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function InfiniteMovingCards<
  T extends InfiniteMovingCardItem = InfiniteMovingCardItem,
>({
  items,
  direction = 'left',
  speed = 'normal',
  pauseOnHover = true,
  className,
  cardClassName,
  gap = 16,
  loop = true,
  showGradientMask = true,
  paused = false,
  renderItem,
}: InfiniteMovingCardsProps<T>) {
  const shouldReduceMotion = useReducedMotion();
  const groupRef = React.useRef<HTMLDivElement | null>(null);
  const [loopWidth, setLoopWidth] = React.useState(0);
  const [isHovered, setIsHovered] = React.useState(false);
  const [isDragging, setIsDragging] = React.useState(false);
  const [failedAvatars, setFailedAvatars] = React.useState<Record<string, boolean>>({});
  const dragRef = React.useRef<{ id: number; lastX: number } | null>(null);
  const x = useMotionValue(0);

  const normalizeX = React.useCallback(
    (rawX: number) => {
      if (loopWidth <= 0) return 0;
      let next = rawX;
      while (next <= -loopWidth) {
        next += loopWidth;
      }
      while (next > 0) {
        next -= loopWidth;
      }
      return next;
    },
    [loopWidth]
  );

  React.useLayoutEffect(() => {
    const el = groupRef.current;
    if (!el) return;

    const updateWidth = () => {
      const measured = el.getBoundingClientRect().width;
      const cycle = measured > 0 ? measured + gap : 0;
      setLoopWidth(cycle);
    };

    updateWidth();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateWidth);
      return () => window.removeEventListener('resize', updateWidth);
    }

    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, [gap, items]);

  React.useEffect(() => {
    if (shouldReduceMotion || !loop || loopWidth <= 0) {
      x.set(0);
      return;
    }
    const isDesktopViewport = typeof window !== 'undefined' && window.innerWidth >= 768;
    const desktopGutterOffset = isDesktopViewport && loopWidth > 96 ? 48 : 0;
    x.set(direction === 'right' ? -loopWidth : desktopGutterOffset > 0 ? -loopWidth + desktopGutterOffset : 0);
  }, [direction, loop, loopWidth, shouldReduceMotion, x]);

  useAnimationFrame((_, delta) => {
    if (
      paused ||
      shouldReduceMotion ||
      !loop ||
      loopWidth <= 0 ||
      items.length === 0 ||
      isDragging ||
      (pauseOnHover && isHovered)
    ) {
      return;
    }

    const clampedDelta = Math.min(delta, 64);
    const pxDelta = (SPEED_PX_PER_SEC[speed] * clampedDelta) / 1000;

    if (direction === 'left') {
      x.set(normalizeX(x.get() - pxDelta));
    } else {
      x.set(normalizeX(x.get() + pxDelta));
    }
  });

  if (items.length === 0) {
    return null;
  }

  const shouldLoop = Boolean(loop && !shouldReduceMotion);

  const renderDefaultCard = (item: T, index: number) => (
    <article
      className={cn(
        'flex w-[min(310px,80vw)] sm:w-[380px] shrink-0 flex-col justify-between rounded-sm border border-white/25 bg-white/96 p-4 sm:p-5 text-[#0a121f] shadow-[0_14px_34px_rgba(2,12,32,0.26)]',
        cardClassName
      )}
    >
      <div>
        {(typeof item.rating === 'number' || (item.tags && item.tags.length > 0)) && (
          <div className="mb-2.5 flex items-center justify-between gap-2">
            {typeof item.rating === 'number' ? (
              <div
                className="flex items-center gap-0.5 text-sm leading-none"
                aria-label={`${Math.max(0, Math.min(5, Math.round(item.rating)))} out of 5 stars`}
              >
                {renderStars(item.rating)}
              </div>
            ) : (
              <span />
            )}

            {item.tags && item.tags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {item.tags.slice(0, 2).map((tag) => (
                  <span
                    key={tag}
                    className="border border-[#1b435e]/18 bg-[#eef6fc] px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-[#1b435e]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {item.image && (
          <div className="mb-3 overflow-hidden rounded-sm border border-[#0a121f]/10">
            <img
              src={item.image}
              alt={item.title ?? item.name ?? `Client highlight ${index + 1}`}
              referrerPolicy="no-referrer"
              draggable={false}
              className="h-32 w-full object-cover"
            />
          </div>
        )}

        {item.title && (
          <h3 className="text-[15px] sm:text-[16px] font-extrabold tracking-tight text-[#0a121f] leading-snug">
            {item.title}
          </h3>
        )}

        {item.description && (
          <p className="mt-1.5 text-[13px] sm:text-[13.5px] leading-[1.58] text-[#284256]">
            &ldquo;{item.description}&rdquo;
          </p>
        )}
      </div>

      {(item.name || item.role || item.avatar) && (
        <div className="mt-4 flex items-center gap-2.5 border-t border-dotted border-[#0a121f]/20 pt-3">
          {item.avatar && !failedAvatars[String(item.id ?? item.name ?? index)] ? (
            <img
              src={item.avatar}
              alt={item.name ?? 'Client avatar'}
              referrerPolicy="no-referrer"
              draggable={false}
              onError={() => {
                const key = String(item.id ?? item.name ?? index);
                setFailedAvatars((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
              }}
              className="h-9 w-9 shrink-0 rounded-full object-cover border border-[#1b435e]/20"
            />
          ) : (
            <span
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1b435e] text-[11px] font-bold tracking-wider text-[#f6d086]"
            >
              {getInitials(item.name)}
            </span>
          )}
          <div className="min-w-0">
            {item.name && (
              <p className="truncate text-[12.5px] font-bold tracking-tight text-[#0a121f]">
                {item.name}
              </p>
            )}
            {item.role && (
              <p className="truncate text-[11px] font-medium text-[#46647c]">
                {item.role}
              </p>
            )}
          </div>
        </div>
      )}
    </article>
  );

  return (
    <div
      className={cn(
        'relative w-full overflow-hidden touch-pan-y select-none',
        shouldLoop && (isDragging ? 'cursor-grabbing' : 'cursor-grab'),
        showGradientMask && 'marquee-edge-mask',
        className
      )}
      onMouseEnter={pauseOnHover ? () => setIsHovered(true) : undefined}
      onMouseLeave={
        pauseOnHover
          ? () => {
              setIsHovered(false);
              dragRef.current = null;
              setIsDragging(false);
            }
          : undefined
      }
      onPointerDown={(e) => {
        if (!shouldLoop || (e.button !== 0 && e.pointerType === 'mouse')) return;
        dragRef.current = { id: e.pointerId, lastX: e.clientX };
        setIsDragging(true);
      }}
      onPointerMove={(e) => {
        const drag = dragRef.current;
        if (!drag || drag.id !== e.pointerId || !shouldLoop) return;
        const dx = e.clientX - drag.lastX;
        drag.lastX = e.clientX;
        if (dx !== 0) {
          x.set(normalizeX(x.get() + dx));
        }
      }}
      onPointerUp={(e) => {
        if (dragRef.current?.id === e.pointerId) {
          dragRef.current = null;
          setIsDragging(false);
        }
      }}
      onPointerCancel={() => {
        dragRef.current = null;
        setIsDragging(false);
      }}
    >
      <motion.div
        className={cn(
          'flex w-max items-stretch',
          shouldReduceMotion && 'flex-wrap w-full justify-center'
        )}
        style={{
          x: shouldLoop ? x : 0,
          gap: `${gap}px`,
        }}
      >
        <div
          ref={groupRef}
          className={cn(
            'flex shrink-0 items-stretch',
            shouldReduceMotion && 'flex-wrap justify-center'
          )}
          style={{ gap: `${gap}px` }}
        >
          {items.map((item, index) => {
            const itemKey = item.id ?? `${item.name ?? 'card'}-${index}`;
            return (
              <React.Fragment key={itemKey}>
                {renderItem ? renderItem(item, index) : renderDefaultCard(item, index)}
              </React.Fragment>
            );
          })}
        </div>

        {shouldLoop &&
          [1, 2].map((dupCycle) => (
            <div
              key={`dup-cycle-${dupCycle}`}
              aria-hidden="true"
              className="flex shrink-0 items-stretch"
              style={{ gap: `${gap}px` }}
            >
              {items.map((item, index) => {
                const itemKey = `dup-${dupCycle}-${item.id ?? `${item.name ?? 'card'}-${index}`}`;
                return (
                  <React.Fragment key={itemKey}>
                    {renderItem ? renderItem(item, index) : renderDefaultCard(item, index)}
                  </React.Fragment>
                );
              })}
            </div>
          ))}
      </motion.div>
    </div>
  );
}
