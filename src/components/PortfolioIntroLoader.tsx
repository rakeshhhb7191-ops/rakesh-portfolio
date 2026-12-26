import React, { useEffect, useRef, useState } from 'react';
import { computeIntroCount } from '../utils/portfolioMath';

interface PortfolioIntroLoaderProps {
  assetsReady: boolean;
  reducedMotion: boolean;
  skip?: boolean;
  onRevealStart?: () => void;
  onComplete: () => void;
}

export const PortfolioIntroLoader: React.FC<PortfolioIntroLoaderProps> = ({
  assetsReady,
  reducedMotion,
  skip = false,
  onRevealStart,
  onComplete,
}) => {
  const [count, setCount] = useState(skip || reducedMotion ? 100 : 0);
  const [exiting, setExiting] = useState(false);
  const [gone, setGone] = useState(skip || reducedMotion);
  const countDoneRef = useRef(skip || reducedMotion);
  const assetsReadyRef = useRef(assetsReady);
  const exitStartedRef = useRef(false);

  assetsReadyRef.current = assetsReady;

  useEffect(() => {
    if (skip || reducedMotion) {
      setGone(true);
      onRevealStart?.();
      onComplete();
      return;
    }

    const durationMs = 560;
    const startAt = performance.now();
    let rafId = 0;
    const pendingTimers: number[] = [];

    const triggerExit = () => {
      if (exitStartedRef.current) return;
      exitStartedRef.current = true;
      setCount(100);
      const t1 = window.setTimeout(() => {
        setExiting(true);
        onRevealStart?.();
        const t2 = window.setTimeout(() => {
          setGone(true);
          onComplete();
        }, 320);
        pendingTimers.push(t2);
      }, 60);
      pendingTimers.push(t1);
    };

    const tick = (now: number) => {
      const elapsed = now - startAt;
      const next = computeIntroCount(elapsed, durationMs);
      setCount(next);

      if (elapsed >= durationMs) {
        countDoneRef.current = true;
        if (assetsReadyRef.current || elapsed >= 1050) {
          triggerExit();
          return;
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    const failsafe = window.setTimeout(() => {
      countDoneRef.current = true;
      triggerExit();
    }, 1150);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.clearTimeout(failsafe);
      pendingTimers.forEach((id) => window.clearTimeout(id));
    };
  }, [onComplete, onRevealStart, reducedMotion, skip]);

  useEffect(() => {
    if (!assetsReady || !countDoneRef.current || exitStartedRef.current || gone) return;
    exitStartedRef.current = true;
    setCount(100);
    const t1 = window.setTimeout(() => {
      setExiting(true);
      onRevealStart?.();
    }, 60);
    const t2 = window.setTimeout(() => {
      setGone(true);
      onComplete();
    }, 380);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [assetsReady, gone, onComplete, onRevealStart]);

  if (gone) return null;

  const formattedCount = String(count).padStart(2, '0');

  return (
    <div
      className={`intro-loader ${exiting ? 'is-exiting' : ''}`}
      role="status"
      aria-label={`Loading portfolio ${count}%`}
      data-testid="intro-loader"
    >
      <div className="intro-loader-inner">
        <span className="intro-loader-brand" aria-hidden="true">
          RAKESH B.
        </span>

        <div className="intro-loader-counter" aria-hidden="true">
          <span className="intro-loader-digits">{formattedCount}</span>
          <span className="intro-loader-pct">%</span>
        </div>

        <div className="intro-loader-bar-track" aria-hidden="true">
          <div
            className="intro-loader-bar-fill"
            style={{ transform: `scaleX(${Math.max(0.02, count / 100)})` }}
          />
        </div>
      </div>
    </div>
  );
};
