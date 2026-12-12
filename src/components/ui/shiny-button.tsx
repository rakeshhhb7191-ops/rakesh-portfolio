import React, { useRef } from 'react';
import { computeLocalHoverTilt } from '../../utils/portfolioMath';

export interface ShinyButtonProps {
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
  type?: 'button' | 'submit' | 'reset';
  plain?: boolean;
}

export const ShinyButton = React.forwardRef<HTMLButtonElement, ShinyButtonProps>(
  ({ children, onClick, className = '', type = 'button', plain = false }, ref) => {
    const localRef = useRef<HTMLButtonElement | null>(null);

    const setCombinedRef = (node: HTMLButtonElement | null) => {
      localRef.current = node;
      if (typeof ref === 'function') {
        ref(node);
      } else if (ref) {
        ref.current = node;
      }
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.pointerType === 'touch') return;
      const el = localRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const tilt = computeLocalHoverTilt(
        (e.clientX - rect.left) / rect.width,
        (e.clientY - rect.top) / rect.height,
        6,
        3.5
      );
      el.style.setProperty('--bx', `${tilt.shiftX}px`);
      el.style.setProperty('--by', `${tilt.shiftY}px`);
      el.style.setProperty('--brx', `${tilt.rotateX}deg`);
      el.style.setProperty('--bry', `${tilt.rotateY}deg`);
    };

    const handlePointerLeave = () => {
      const el = localRef.current;
      if (!el) return;
      el.style.setProperty('--bx', '0px');
      el.style.setProperty('--by', '0px');
      el.style.setProperty('--brx', '0deg');
      el.style.setProperty('--bry', '0deg');
    };

    return (
      <button
        ref={setCombinedRef}
        type={type}
        className={`${plain ? 'plain-cta' : 'shiny-cta'} ${className}`}
        onClick={onClick}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
      >
        <span>{children}</span>
      </button>
    );
  }
);

ShinyButton.displayName = 'ShinyButton';
