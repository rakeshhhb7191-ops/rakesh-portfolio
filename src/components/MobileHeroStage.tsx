import React from 'react';
import { PhoneHeroLayout } from '../utils/portfolioMath';
import { KineticStoryLine } from './KineticStoryLine';

interface MobileHeroStageProps {
  stageRef: React.RefObject<HTMLDivElement | null>;
  storyRef: React.RefObject<HTMLDivElement | null>;
  portraitAnchorRef: React.RefObject<HTMLDivElement | null>;
  portraitImgRef: React.RefObject<HTMLImageElement | null>;
  brandName: string;
  portraitSrc: string;
  reducedMotion: boolean;
  visible: boolean;
  layout: PhoneHeroLayout;
}

export const MobileHeroStage: React.FC<MobileHeroStageProps> = ({
  stageRef,
  storyRef,
  portraitAnchorRef,
  portraitImgRef,
  brandName,
  portraitSrc,
  reducedMotion,
  visible,
  layout,
}) => {
  return (
    <div
      ref={stageRef}
      className="mobile-hero-stage"
      data-testid="mobile-hero-stage"
      aria-hidden={!visible}
      style={
        {
          '--mh-wordmark': `${layout.wordmarkSizePx}px`,
          '--mh-signature': `${layout.signatureSizePx}px`,
          '--mh-tagline': `${layout.taglineSizePx}px`,
          '--mh-portrait-h': `${layout.portraitVisibleHeightPx}px`,
          '--mh-portrait-img-h': `${layout.portraitImageHeightPx}px`,
          '--mh-gap': `${layout.headlineGapPx}px`,
          '--mh-scrim-h': `${layout.bottomScrimHeightPx}px`,
        } as React.CSSProperties
      }
    >
      <div className="mobile-hero-backdrop-glow" aria-hidden="true" />

      <div className="mobile-hero-stack">
        {visible && (
          <KineticStoryLine
            storyRef={storyRef}
            brandName={brandName}
            reducedMotion={reducedMotion}
            visible={visible}
            className="kinetic-story-phone"
          />
        )}

        <div
          ref={portraitAnchorRef}
          className="mobile-hero-portrait-anchor"
          data-testid="mobile-hero-portrait"
        >
          <svg
            aria-hidden="true"
            width="0"
            height="0"
            style={{
              position: 'absolute',
              width: 0,
              height: 0,
              overflow: 'hidden',
              pointerEvents: 'none',
            }}
          >
            <defs>
              <filter
                id="mobile-hero-brushed-yellow-border"
                x="-12%"
                y="-12%"
                width="124%"
                height="124%"
                colorInterpolationFilters="sRGB"
              >
                <feMorphology
                  in="SourceAlpha"
                  operator="dilate"
                  radius="4.5"
                  result="dilated"
                />
                <feTurbulence
                  type="fractalNoise"
                  baseFrequency="0.014 0.028"
                  numOctaves="2"
                  seed="11"
                  result="noise"
                />
                <feDisplacementMap
                  in="dilated"
                  in2="noise"
                  scale="4.2"
                  xChannelSelector="R"
                  yChannelSelector="G"
                  result="brushedEdge"
                />
                <feGaussianBlur in="brushedEdge" stdDeviation="0.85" result="softBrush" />
                <feFlood floodColor="#f6d086" floodOpacity="0.95" result="paintColor" />
                <feComposite
                  in="paintColor"
                  in2="softBrush"
                  operator="in"
                  result="yellowBrush"
                />
              </filter>
            </defs>
          </svg>

          <img
            src={portraitSrc}
            alt=""
            aria-hidden="true"
            className="mobile-hero-portrait-aura"
            draggable={false}
            referrerPolicy="no-referrer"
            onError={(e) => {
              e.currentTarget.style.visibility = 'hidden';
            }}
          />
          <img
            ref={portraitImgRef}
            src={portraitSrc}
            alt="Rakesh B. standing portrait"
            className="mobile-hero-portrait-img"
            fetchPriority="high"
            decoding="sync"
            draggable={false}
            referrerPolicy="no-referrer"
            onError={(e) => {
              e.currentTarget.style.visibility = 'hidden';
            }}
          />
        </div>
      </div>

      <div className="mobile-hero-bottom-scrim" aria-hidden="true" />
    </div>
  );
};
