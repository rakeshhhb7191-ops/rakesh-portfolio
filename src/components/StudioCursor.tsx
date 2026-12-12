import React, { useEffect, useRef, useState } from 'react';
import {
  classifyCursorZone,
  computeLaptopTilt,
  CursorMode,
  lerpValue,
} from '../utils/portfolioMath';

interface StudioCursorProps {
  reducedMotion: boolean;
  isCaseActive: boolean;
}

export const StudioCursor: React.FC<StudioCursorProps> = ({
  reducedMotion,
  isCaseActive,
}) => {
  const [finePointer, setFinePointer] = useState(false);
  const [visible, setVisible] = useState(false);
  const [cursorMode, setCursorMode] = useState<CursorMode>('default');
  const [pressed, setPressed] = useState(false);

  const ringRef = useRef<HTMLDivElement | null>(null);
  const dotRef = useRef<HTMLDivElement | null>(null);

  const targetRef = useRef({ x: -120, y: -120 });
  const ringPosRef = useRef({ x: -120, y: -120 });
  const dotPosRef = useRef({ x: -120, y: -120 });
  const hasMovedRef = useRef(false);
  const rafRef = useRef(0);
  const activeLaptopRef = useRef<HTMLElement | null>(null);
  const modeRef = useRef<CursorMode>('default');

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    setFinePointer(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setFinePointer(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (!finePointer || reducedMotion) return;

    const resetLaptopTilt = () => {
      if (activeLaptopRef.current) {
        activeLaptopRef.current.style.setProperty('--tilt-x', '0deg');
        activeLaptopRef.current.style.setProperty('--tilt-y', '0deg');
        activeLaptopRef.current = null;
      }
    };

    let lastTime = 0;
    const step = (now: number) => {
      const dt = lastTime ? Math.min(0.05, Math.max(0.004, (now - lastTime) / 1000)) : 1 / 60;
      lastTime = now;

      const tx = targetRef.current.x;
      const ty = targetRef.current.y;

      const ringAlpha = 1 - Math.exp(-16 * dt);
      const dotAlpha = 1 - Math.exp(-34 * dt);

      ringPosRef.current.x = lerpValue(ringPosRef.current.x, tx, ringAlpha);
      ringPosRef.current.y = lerpValue(ringPosRef.current.y, ty, ringAlpha);
      dotPosRef.current.x = lerpValue(dotPosRef.current.x, tx, dotAlpha);
      dotPosRef.current.y = lerpValue(dotPosRef.current.y, ty, dotAlpha);

      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${ringPosRef.current.x}px, ${ringPosRef.current.y}px, 0)`;
      }
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${dotPosRef.current.x}px, ${dotPosRef.current.y}px, 0)`;
      }

      const settled =
        Math.abs(tx - ringPosRef.current.x) < 0.15 &&
        Math.abs(ty - ringPosRef.current.y) < 0.15 &&
        Math.abs(tx - dotPosRef.current.x) < 0.15 &&
        Math.abs(ty - dotPosRef.current.y) < 0.15;

      if (!settled) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = 0;
        lastTime = 0;
      }
    };

    const scheduleStep = () => {
      if (!rafRef.current) {
        lastTime = 0;
        rafRef.current = requestAnimationFrame(step);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') {
        return;
      }

      const x = e.clientX;
      const y = e.clientY;
      targetRef.current = { x, y };

      if (!hasMovedRef.current) {
        hasMovedRef.current = true;
        ringPosRef.current = { x, y };
        dotPosRef.current = { x, y };
        if (ringRef.current) {
          ringRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        }
        if (dotRef.current) {
          dotRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        }
        setVisible(true);
      } else {
        setVisible((prev) => (prev ? prev : true));
      }

      const el = document.elementFromPoint(x, y) as HTMLElement | null;
      const laptopHit = isCaseActive
        ? (el?.closest('[data-cursor="laptop"], [data-cursor="coverflow"]') as HTMLElement | null)
        : null;
      const laptopAttr = laptopHit?.getAttribute('data-cursor');
      const laptopZone: 'none' | 'laptop' | 'coverflow' =
        laptopAttr === 'coverflow' ? 'coverflow' : laptopAttr === 'laptop' ? 'laptop' : 'none';
      const interactiveHit = el?.closest(
        'button[data-cf-control="true"], .nav-shiny-btn, .nav-case, .center-logo, button:not(.coverflow-card):not(.laptop-screen-hit), a[href], [role="button"], select'
      ) as HTMLElement | null;

      const nextMode = classifyCursorZone(laptopZone, Boolean(interactiveHit));
      if (modeRef.current !== nextMode) {
        modeRef.current = nextMode;
        setCursorMode(nextMode);
      }

      if (laptopHit) {
        const chassis = laptopHit.closest('.laptop-chassis') as HTMLElement | null;
        if (chassis) {
          if (activeLaptopRef.current && activeLaptopRef.current !== chassis) {
            resetLaptopTilt();
          }
          activeLaptopRef.current = chassis;
          const rect = chassis.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) {
            const normX = (x - rect.left) / rect.width - 0.5;
            const normY = (y - rect.top) / rect.height - 0.5;
            const { rotateX, rotateY } = computeLaptopTilt(normX, normY, 2.2);
            chassis.style.setProperty('--tilt-x', `${rotateY}deg`);
            chassis.style.setProperty('--tilt-y', `${rotateX}deg`);
          }
        }
      } else {
        resetLaptopTilt();
      }

      scheduleStep();
    };

    const onPointerDown = () => setPressed(true);
    const onPointerUp = () => setPressed(false);
    const onMouseLeave = () => {
      setVisible(false);
      setPressed(false);
      resetLaptopTilt();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    document.documentElement.addEventListener('mouseleave', onMouseLeave);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      document.documentElement.removeEventListener('mouseleave', onMouseLeave);
      resetLaptopTilt();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [finePointer, isCaseActive, reducedMotion]);

  if (!finePointer || reducedMotion) {
    return null;
  }

  return (
    <div
      className={`studio-cursor ${visible ? 'is-visible' : ''} ${pressed ? 'is-pressed' : ''}`}
      data-testid="studio-cursor"
      data-cursor-mode={cursorMode}
      aria-hidden="true"
    >
      <div ref={ringRef} className={`studio-cursor-ring mode-${cursorMode}`}>
        <span className="studio-cursor-ring-inner">
          {cursorMode === 'laptop' && <span className="studio-cursor-label">NEXT</span>}
          {cursorMode === 'coverflow' && <span className="studio-cursor-label">DRAG</span>}
        </span>
      </div>
      <div ref={dotRef} className={`studio-cursor-dot mode-${cursorMode}`}>
        <span className="studio-cursor-dot-core" />
      </div>
    </div>
  );
};
