import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { STUDIO_PROFILE } from '../data/cases';
import { computeLocalHoverTilt } from '../utils/portfolioMath';
import { useAboutToFollowScroll } from '../utils/useAboutToFollowScroll';

interface AboutPageProps {
  visible: boolean;
  scrollRef?: React.RefObject<HTMLDivElement | null>;
  sectionRef?: React.RefObject<HTMLElement | null>;
  reducedMotion: boolean;
  resetNonce?: number;
}

export const AboutPage: React.FC<AboutPageProps> = ({
  visible,
  scrollRef,
  sectionRef,
  reducedMotion,
  resetNonce = 0,
}) => {
  const { aboutProfile } = STUDIO_PROFILE;
  const [cutoutFailed, setCutoutFailed] = useState(false);
  const [activePillarIdx, setActivePillarIdx] = useState<number | null>(null);

  useEffect(() => {
    if (!visible) {
      setActivePillarIdx(null);
    }
  }, [visible]);

  useEffect(() => {
    if (resetNonce > 0) {
      setActivePillarIdx(null);
    }
  }, [resetNonce]);

  const spotlightRef = useRef<HTMLDivElement | null>(null);
  const portraitWrapRef = useRef<HTMLDivElement | null>(null);
  const tiltFrameRef = useRef<HTMLDivElement | null>(null);
  const auraImgRef = useRef<HTMLImageElement | null>(null);
  const editorialColRef = useRef<HTMLDivElement | null>(null);
  const stageContentRef = useRef<HTMLDivElement | null>(null);

  useAboutToFollowScroll({
    enabled: visible,
    scrollRef,
    sectionRef,
    boundaryEdge: 'bottom',
    reducedMotion,
    deps: [resetNonce],
    onReset: () => {
      const stageEl = stageContentRef.current;
      if (!stageEl) return;
      stageEl.style.opacity = '';
      stageEl.style.transform = '';
      stageEl.style.willChange = '';
    },
    onUpdate: (state) => {
      const stageEl = stageContentRef.current;
      if (!stageEl) return;
      if (state.aboutOpacity >= 0.999) {
        stageEl.style.opacity = '';
        stageEl.style.transform = '';
        stageEl.style.willChange = '';
      } else {
        stageEl.style.willChange = 'transform, opacity';
        stageEl.style.opacity = String(state.aboutOpacity);
        stageEl.style.transform = `translate3d(0px, ${state.aboutTranslateY}px, 0) scale(${state.aboutScale})`;
      }
    },
  });

  const handleFramePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion) return;
    const target = tiltFrameRef.current;
    if (!target) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;
    const tilt = computeLocalHoverTilt(relX, relY, 4.2, 3.5);
    target.style.transform = `perspective(920px) translate3d(${tilt.shiftX}px, ${tilt.shiftY}px, 0) rotateX(${tilt.rotateX}deg) rotateY(${tilt.rotateY}deg)`;
  };

  const handleFramePointerLeave = () => {
    const target = tiltFrameRef.current;
    if (!target) return;
    target.style.transform = '';
  };

  return (
    <section
      id="about-section"
      ref={sectionRef}
      aria-label="About Rakesh B."
      data-testid="about-page"
      className="relative w-full overflow-x-hidden border-t border-white/14 text-white"
    >
      <div
        ref={stageContentRef}
        data-testid="about-transition-stage"
        style={{ transformOrigin: '50% 65%' }}
        className="mx-auto flex w-full max-w-[1180px] flex-col justify-center px-5 pb-16 pt-20 sm:px-10 sm:py-24 lg:px-12 lg:py-24"
      >
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: Clean Gallery-Matted Editorial Portrait */}
          <div className="relative lg:col-span-5 flex flex-col items-center justify-center">
            <div
              ref={spotlightRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-10 inset-y-4 rounded-full opacity-80"
              style={{
                background:
                  'radial-gradient(ellipse 68% 72% at 50% 48%, rgba(140, 208, 250, 0.2) 0%, rgba(27, 67, 94, 0) 76%)',
                filter: 'blur(24px)',
              }}
            />

            {!cutoutFailed ? (
              <div
                ref={portraitWrapRef}
                data-testid="about-portrait-stage"
                onPointerMove={handleFramePointerMove}
                onPointerLeave={handleFramePointerLeave}
                className="relative flex flex-col items-center justify-center w-full max-w-[270px] sm:max-w-[300px] lg:max-w-[320px]"
              >
                <div
                  ref={tiltFrameRef}
                  className="group relative w-full bg-[#0e2233]/80 p-2.5 border border-white/14 shadow-[0_24px_56px_rgba(4,16,30,0.42)] transition-transform duration-300 ease-out"
                  style={{ transformStyle: 'preserve-3d' }}
                >
                  <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#dbe7f0]">
                    <img
                      ref={auraImgRef}
                      src={aboutProfile.portraitCutout}
                      alt={aboutProfile.portraitAlt}
                      referrerPolicy="no-referrer"
                      draggable={false}
                      onError={() => setCutoutFailed(true)}
                      data-testid="about-primary-portrait"
                      className="relative z-[1] h-full w-full object-cover object-[50%_22%] brightness-[0.96] contrast-[1.03] transition-transform duration-500 ease-out group-hover:scale-[1.02]"
                    />

                    {/* Cool studio slate tint so monochrome highlights blend seamlessly */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 z-[2] bg-[#8ebcdd]/22 mix-blend-multiply"
                    />

                    {/* Subtle edge depth */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 z-[3] shadow-[inset_0_0_24px_rgba(10,24,38,0.28)]"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-2.5 text-[10.5px] font-medium uppercase tracking-[0.14em] text-[#a9cfe8]/80 select-none">
                    <span>{aboutProfile.headline}</span>
                    <span>Visual Creator</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex h-[320px] w-full max-w-[280px] flex-col items-center justify-center border border-white/18 p-8 text-center">
                <span
                  className="text-4xl text-[#f6d086]"
                  style={{ fontFamily: '"Sacramento", cursive' }}
                >
                  {aboutProfile.headline}
                </span>
              </div>
            )}
          </div>

          {/* Right Column: Editorial Introduction & Aligned 3-Discipline Index */}
          <div ref={editorialColRef} className="lg:col-span-7 flex flex-col justify-center text-left">
            <p
              data-about-anim="greeting"
              className="text-3xl sm:text-4xl text-[#f6d086] leading-none"
              style={{ fontFamily: '"Sacramento", "Caveat Brush", cursive' }}
            >
              {aboutProfile.scriptGreeting}
            </p>

            <h1
              data-about-anim="headline"
              className="mt-1.5 text-5xl sm:text-6xl lg:text-[68px] font-normal tracking-tight text-white leading-[0.94]"
              style={{ fontFamily: '"Anton", sans-serif', textWrap: 'balance' }}
            >
              {aboutProfile.headline}
            </h1>

            <p
              data-about-anim="role"
              className="mt-2.5 text-[11.5px] font-semibold uppercase tracking-[0.18em] text-[#b5dcf5]/85"
            >
              Visual Creator &middot; Filmmaking &middot; 3D Motion &middot; Design
            </p>

            <div className="mt-4 space-y-3.5 border-t border-white/16 pt-4 text-[14.5px] sm:text-[15.5px] leading-[1.68] text-[#eef7fe]/92 max-w-[60ch]">
              {aboutProfile.storyParagraphs.map((paragraph, idx) => (
                <p key={idx} data-about-anim={`para-${idx}`}>
                  {paragraph}
                </p>
              ))}
            </div>

            {/* Aligned Interactive 3-Pillar Craft Index */}
            <div
              className="mt-6 max-w-2xl border-y border-white/16 divide-y divide-white/14"
              role="group"
              aria-label="Creative disciplines"
            >
              {aboutProfile.pillars.map((pillar, idx) => {
                const isActive = idx === activePillarIdx;
                return (
                  <button
                    key={pillar.index}
                    type="button"
                    tabIndex={visible ? 0 : -1}
                    aria-pressed={isActive}
                    data-testid={`about-pillar-${pillar.index}`}
                    data-about-anim={`pillar-${pillar.index}`}
                    onClick={() =>
                      setActivePillarIdx((prev) => (prev === idx ? null : idx))
                    }
                    className={`w-full text-left px-3 py-3 transition-colors duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#cce8fa] ${
                      isActive ? 'bg-white/[0.06]' : 'bg-transparent hover:bg-white/[0.03]'
                    }`}
                  >
                    <div className="grid grid-cols-1 gap-y-1.5 sm:grid-cols-[218px_1fr_auto] sm:items-baseline sm:gap-x-5">
                      <span className="flex items-baseline gap-2 text-[11.5px] font-bold tracking-[0.1em] uppercase whitespace-nowrap">
                        <span
                          className={`tabular-nums transition-colors ${
                            isActive ? 'text-[#f6d086]' : 'text-[#b5dcf5]/70'
                          }`}
                        >
                          {pillar.index}
                        </span>
                        <span aria-hidden="true" className="text-white/30">
                          &middot;
                        </span>
                        <span className={isActive ? 'text-white' : 'text-white/85'}>
                          {pillar.title}
                        </span>
                      </span>

                      <div className="min-w-0">
                        <span className="block text-[13.5px] leading-[1.54] text-[#dff1fd]/92">
                          {pillar.summary}
                        </span>

                        {isActive && (
                          <div className="mt-2.5 border-t border-white/12 pt-2 flex flex-col gap-1">
                            <span className="text-[12.5px] leading-[1.52] text-white/90">
                              {pillar.focusNote}
                            </span>
                            <span className="text-[11px] font-medium tracking-[0.06em] text-[#a9cfe8]/78">
                              {pillar.craftLine}
                            </span>
                          </div>
                        )}
                      </div>

                      <ChevronDown
                        aria-hidden="true"
                        className={`hidden sm:block h-4 w-4 shrink-0 self-start mt-0.5 transition-transform duration-200 ${
                          isActive ? 'rotate-180 text-[#f6d086]' : 'text-white/45'
                        }`}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
