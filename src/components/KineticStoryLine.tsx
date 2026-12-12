import React, { useEffect, useRef, useState } from 'react';
import { computeLocalHoverTilt } from '../utils/portfolioMath';

const STORY_WORDS = ['built.', 'shot from above.', 'framed.', 'filmed.', 'edited.'] as const;

interface KineticStoryLineProps {
  storyRef?: React.RefObject<HTMLDivElement | null>;
  brandName?: string;
  reducedMotion: boolean;
  visible: boolean;
  style?: React.CSSProperties;
  className?: string;
}

export const KineticStoryLine: React.FC<KineticStoryLineProps> = ({
  storyRef,
  brandName = 'RAKESH',
  reducedMotion,
  visible,
  style,
  className = '',
}) => {
  const [wordIndex, setWordIndex] = useState(0);
  const lockupRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (reducedMotion || !visible) return;
    const interval = window.setInterval(() => {
      setWordIndex((prev) => (prev + 1) % STORY_WORDS.length);
    }, 2400);
    return () => window.clearInterval(interval);
  }, [reducedMotion, visible]);

  const handleLockupPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || e.pointerType === 'touch') return;
    const el = lockupRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const tilt = computeLocalHoverTilt(
      (e.clientX - rect.left) / rect.width,
      (e.clientY - rect.top) / rect.height,
      6.5,
      5
    );
    el.style.setProperty('--nx', `${tilt.shiftX}px`);
    el.style.setProperty('--ny', `${tilt.shiftY}px`);
    el.style.setProperty('--nrx', `${tilt.rotateX}deg`);
    el.style.setProperty('--nry', `${tilt.rotateY}deg`);
  };

  const handleLockupPointerLeave = () => {
    const el = lockupRef.current;
    if (!el) return;
    el.style.setProperty('--nx', '0px');
    el.style.setProperty('--ny', '0px');
    el.style.setProperty('--nrx', '0deg');
    el.style.setProperty('--nry', '0deg');
  };

  const currentWord = STORY_WORDS[wordIndex];

  return (
    <div
      ref={storyRef}
      className={`kinetic-story ${className}`}
      style={style}
      aria-live="polite"
      data-testid="kinetic-story"
    >
      {brandName && (
        <div
          ref={lockupRef}
          className="hero-name-lockup"
          data-testid="hero-name-lockup"
          onPointerMove={handleLockupPointerMove}
          onPointerLeave={handleLockupPointerLeave}
        >
          <span className="hero-signature-im">Hi, I&rsquo;m</span>
          <h1 className="hero-name-wordmark">{brandName}</h1>
        </div>
      )}
      <div className="kinetic-headline">
        <span className="kinetic-static">Your story,</span>
        <span className="kinetic-slot">
          <span key={currentWord} className="kinetic-word">
            {currentWord}
          </span>
        </span>
      </div>
    </div>
  );
};
