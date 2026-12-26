import { useEffect, useRef } from 'react';
import {
  AboutToFollowTransitionState,
  computeAboutToFollowTransition,
} from './portfolioMath';

interface UseAboutToFollowScrollOptions {
  enabled: boolean;
  scrollRef?: React.RefObject<HTMLDivElement | null>;
  sectionRef?: React.RefObject<HTMLElement | null>;
  boundaryEdge: 'top' | 'bottom';
  reducedMotion: boolean;
  forceSettled?: boolean;
  deps?: readonly unknown[];
  onUpdate: (state: AboutToFollowTransitionState) => void;
  onReset: () => void;
}

/**
 * Drives 60fps scroll-linked transitions at the About -> Follow seam without React re-renders.
 */
export function useAboutToFollowScroll({
  enabled,
  scrollRef,
  sectionRef,
  boundaryEdge,
  reducedMotion,
  forceSettled = false,
  deps = [],
  onUpdate,
  onReset,
}: UseAboutToFollowScrollOptions): void {
  const callbacksRef = useRef({ onUpdate, onReset });
  callbacksRef.current = { onUpdate, onReset };

  useEffect(() => {
    if (!enabled || reducedMotion || forceSettled) {
      callbacksRef.current.onReset();
      return;
    }

    const container = scrollRef?.current;
    const section = sectionRef?.current;
    if (!container || !section) {
      callbacksRef.current.onReset();
      return;
    }

    let rafId = 0;

    const applyProgress = () => {
      rafId = 0;
      const cRect = container.getBoundingClientRect();
      const sRect = section.getBoundingClientRect();
      if (cRect.height <= 0) return;

      const boundaryY =
        (boundaryEdge === 'bottom' ? sRect.bottom : sRect.top) - cRect.top;
      const remainingScroll = Math.max(
        0,
        container.scrollHeight - container.clientHeight - container.scrollTop
      );
      const state = computeAboutToFollowTransition({
        boundaryY,
        containerHeight: container.clientHeight || cRect.height,
        remainingScroll,
        reducedMotion,
        forceSettled,
      });
      callbacksRef.current.onUpdate(state);
    };

    const scheduleUpdate = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(applyProgress);
      }
    };

    scheduleUpdate();
    const settledFrameId = window.requestAnimationFrame(scheduleUpdate);
    container.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate, { passive: true });
    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(scheduleUpdate) : null;
    observer?.observe(container);
    observer?.observe(section);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.cancelAnimationFrame(settledFrameId);
      container.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
      observer?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boundaryEdge, enabled, forceSettled, reducedMotion, scrollRef, sectionRef, ...deps]);
}
