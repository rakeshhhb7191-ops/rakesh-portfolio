import React from 'react';

interface TransitionProgressBarProps {
  active: boolean;
  percent: number;
  isBuffering: boolean;
  reducedMotion: boolean;
}

export const TransitionProgressBar: React.FC<TransitionProgressBarProps> = ({
  active,
  percent,
  isBuffering,
  reducedMotion,
}) => {
  const clamped = Math.min(100, Math.max(0, percent));

  return (
    <div
      className={`transition-progress-track ${active ? 'is-active' : ''}`}
      role="progressbar"
      aria-label="Case transition and video loading progress"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
      aria-hidden={!active}
      data-testid="transition-progress"
      data-active={active ? 'true' : 'false'}
      data-buffering={isBuffering ? 'true' : 'false'}
    >
      <div
        className={`transition-progress-fill ${isBuffering && !reducedMotion ? 'is-buffering' : ''}`}
        style={{
          transform: `scaleX(${clamped / 100})`,
        }}
      />
    </div>
  );
};
