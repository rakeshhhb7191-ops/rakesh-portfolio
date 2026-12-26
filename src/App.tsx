import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AboutPage } from './components/AboutPage';
import { CaseOverlay } from './components/CaseOverlay';
import { ClientsPage } from './components/ClientsPage';
import { HireMePage } from './components/HireMePage';
import { KineticStoryLine } from './components/KineticStoryLine';
import { LaptopStage } from './components/LaptopStage';
import { MobileHeroStage } from './components/MobileHeroStage';
import { PortfolioIntroLoader } from './components/PortfolioIntroLoader';
import { ActiveModal, StudioModals } from './components/StudioModals';
import { TransitionProgressBar } from './components/TransitionProgressBar';
import { ShinyButton } from './components/ui/shiny-button';
import { PHOTOGRAPHY_SLIDES, PORTFOLIO_CASES, STUDIO_PROFILE } from './data/cases';
import {
  computeCaseDescStagger,
  computeFramePose,
  computeHeroSubjectMotion,
  computeHeroSubjectPointerTarget,
  computeHeroToWorkLaptopOrigin,
  computeLocalHoverTilt,
  computeMobileHeroSubjectPointerTarget,
  computePhoneHeroLayout,
  computeQuadMatrix3d,
  computeTransitionProgress,
  FRAME_H,
  HERO_DESK_LAPTOP_SCREEN_QUAD,
  lerpValue,
  NavDirection,
  PhoneHeroLayout,
  stepPortfolioStage,
  TransitionKind,
  ViewMode,
} from './utils/portfolioMath';

const DESK_SCREEN_W = 320;
const DESK_SCREEN_H = 200;
const DESK_SCREEN_TRANSFORM = computeQuadMatrix3d(
  DESK_SCREEN_W,
  DESK_SCREEN_H,
  HERO_DESK_LAPTOP_SCREEN_QUAD
);

const isEditorialMode = (m: ViewMode) =>
  m === 'clients' || m === 'about' || m === 'hire' || m === 'follow';

export default function App() {
  const [mode, setMode] = useState<ViewMode>('hero');
  const [hireOverviewNonce, setHireOverviewNonce] = useState(0);
  const [hireBriefNonce, setHireBriefNonce] = useState(0);
  const [aboutResetNonce, setAboutResetNonce] = useState(0);
  const [caseIndex, setCaseIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [isMobileView, setIsMobileView] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 820 : false
  );
  const [phoneHeroLayout, setPhoneHeroLayout] = useState<PhoneHeroLayout>(() =>
    computePhoneHeroLayout(
      typeof window !== 'undefined'
        ? { width: window.innerWidth, height: window.innerHeight }
        : { width: 1440, height: 900 }
    )
  );
  const [videoLoading, setVideoLoading] = useState(false);
  const [isAutostart] = useState(() =>
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('autostart') === '1'
      : false
  );
  const [assetsReady, setAssetsReady] = useState(false);
  const [introDone, setIntroDone] = useState(false);
  const [transitionInfo, setTransitionInfo] = useState<{
    kind: TransitionKind;
    startedAt: number;
    durationMs: number;
  }>({ kind: 'idle', startedAt: 0, durationMs: 0 });
  const [transitionElapsedMs, setTransitionElapsedMs] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  const stageRef = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const plateRef = useRef<HTMLDivElement | null>(null);
  const plateBgRef = useRef<HTMLImageElement | null>(null);
  const subjectStageRef = useRef<HTMLDivElement | null>(null);
  const plateSubjectRef = useRef<HTMLImageElement | null>(null);
  const mobileHeroRef = useRef<HTMLDivElement | null>(null);
  const mobilePortraitAnchorRef = useRef<HTMLDivElement | null>(null);
  const mobilePortraitRef = useRef<HTMLImageElement | null>(null);
  const deskLaptopFlashRef = useRef<HTMLDivElement | null>(null);
  const storyRef = useRef<HTMLDivElement | null>(null);
  const mobileStoryRef = useRef<HTMLDivElement | null>(null);
  const laptopRef = useRef<HTMLDivElement | null>(null);
  const flashRef = useRef<HTMLDivElement | null>(null);
  const ticketRef = useRef<HTMLDivElement | null>(null);
  const descRef = useRef<HTMLDivElement | null>(null);
  const hintRef = useRef<HTMLDivElement | null>(null);
  const editorialScrollRef = useRef<HTMLDivElement | null>(null);
  const clientsSectionRef = useRef<HTMLElement | null>(null);
  const aboutSectionRef = useRef<HTMLElement | null>(null);
  const followSectionRef = useRef<HTMLElement | null>(null);
  const navRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const enteredRef = useRef(false);
  const wheelLockUntilRef = useRef(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const pendingCaseEnterRef = useRef<{ index: number; direction: NavDirection } | null>(null);

  const modeRef = useRef<ViewMode>(mode);
  const caseIndexRef = useRef(caseIndex);
  const busyRef = useRef(busy);
  const modalRef = useRef(activeModal);
  const reducedMotionRef = useRef(reducedMotion);
  const introDoneRef = useRef(introDone);
  const phoneHeroActiveRef = useRef(phoneHeroLayout.active);

  modeRef.current = mode;
  caseIndexRef.current = caseIndex;
  busyRef.current = busy;
  modalRef.current = activeModal;
  reducedMotionRef.current = reducedMotion;
  introDoneRef.current = introDone;
  phoneHeroActiveRef.current = phoneHeroLayout.active;

  // Listen to prefers-reduced-motion changes
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Drive transition progress ticker only while a camera/case transition is running
  useEffect(() => {
    if (transitionInfo.kind === 'idle' || reducedMotion) {
      setTransitionElapsedMs(transitionInfo.durationMs);
      return;
    }

    let rafId = 0;
    const tick = () => {
      const elapsed = performance.now() - transitionInfo.startedAt;
      setTransitionElapsedMs(elapsed);
      if (elapsed < transitionInfo.durationMs) {
        rafId = requestAnimationFrame(tick);
      }
    };
    tick();

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [reducedMotion, transitionInfo]);

  // Apply responsive frame transform + CSS variables (--n, --th, --mbs)
  const applyPose = useCallback((targetMode: ViewMode, withGlide: boolean) => {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const ticketH = ticketRef.current?.offsetHeight || 160;
    const descH = descRef.current?.offsetHeight || 80;

    const pose = computeFramePose(targetMode, { width: W, height: H }, {
      ticketHeight: ticketH,
      descHeight: descH,
    });

    setIsMobileView(pose.isMobile);
    setPhoneHeroLayout(computePhoneHeroLayout({ width: W, height: H }));

    const root = document.documentElement;
    root.style.setProperty('--n', `${pose.unitN}px`);
    root.style.setProperty('--th', `${ticketH}px`);
    root.style.setProperty('--dh', `${descH}px`);
    root.style.setProperty('--glide', `${pose.glideMs / 1000}s`);
    root.style.setProperty('--mbs', `${(W * 0.24) / 582}`);
    root.style.setProperty('--hero-m-h', `${Math.round(FRAME_H * pose.scale)}px`);

    const frame = frameRef.current;
    if (frame) {
      if (withGlide && !reducedMotionRef.current) {
        frame.classList.add('glide');
      } else {
        frame.classList.remove('glide');
      }
      frame.classList.toggle('d-fade', !pose.isMobile);
      frame.classList.toggle('m-fade', pose.isMobile);
      frame.classList.toggle('is-case', targetMode === 'case');
      frame.classList.toggle('has-top-feather', !pose.isMobile && targetMode !== 'case' && pose.y > 1);
      frame.classList.toggle('has-side-feather', targetMode !== 'case' && pose.x > 1);
      frame.style.transform = `translate(${pose.x}px, ${pose.y}px) scale(${pose.scale})`;
    }
  }, []);

  const animateCaseIn = useCallback(
    (firstEntry: boolean, direction: NavDirection = 'next') => {
      const durScale = reducedMotionRef.current ? 0 : 1;
      const ticket = ticketRef.current;
      const desc = descRef.current;
      if (ticket) {
        const enterTilt = direction === 'next' ? -5 : 5;
        ticket.getAnimations().forEach((a) => a.cancel());
        ticket.animate(
          [
            { opacity: 0, transform: `translateY(-52px) rotate(${enterTilt}deg)` },
            { opacity: 1, transform: `translateY(5px) rotate(${direction === 'next' ? 1 : -1}deg)`, offset: 0.7 },
            { opacity: 1, transform: 'translateY(0px) rotate(0deg)' },
          ],
          {
            duration: 740 * durScale,
            delay: (firstEntry ? 150 : 0) * durScale,
            fill: 'both',
            easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
          }
        );

        const rows = Array.from(ticket.querySelectorAll('.ticket-row')) as HTMLElement[];
        rows.forEach((row, idx) => {
          row.getAnimations().forEach((a) => a.cancel());
          row.animate(
            [
              { opacity: 0, transform: `translate3d(0, ${direction === 'next' ? 8 : -8}px, 0)` },
              { opacity: 1, transform: 'translate3d(0, 0px, 0)' },
            ],
            {
              duration: 420 * durScale,
              delay: ((firstEntry ? 220 : 75) + idx * 45) * durScale,
              fill: 'both',
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            }
          );
        });
      }

      if (desc) {
        const children = Array.from(desc.children) as HTMLElement[];
        children.forEach((el, k) => {
          const spec = computeCaseDescStagger(k, direction, 'in', firstEntry);
          el.getAnimations().forEach((a) => a.cancel());
          el.animate(
            [
              { opacity: 0, transform: `translate3d(0, ${spec.fromY}px, 0)` },
              { opacity: 1, transform: `translate3d(0, ${spec.toY}px, 0)` },
            ],
            {
              duration: spec.durationMs * durScale,
              delay: spec.delayMs * durScale,
              fill: 'both',
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            }
          );
        });
      }
    },
    []
  );

  const animateCaseOut = useCallback((direction: NavDirection = 'next') => {
    const durScale = reducedMotionRef.current ? 0 : 1;
    const ticket = ticketRef.current;
    const desc = descRef.current;
    if (ticket) {
      ticket.getAnimations().forEach((a) => a.cancel());
      ticket.querySelectorAll('.ticket-row').forEach((row) => {
        row.getAnimations().forEach((a) => a.cancel());
      });
      ticket.animate(
        [
          { opacity: 1, transform: 'translateY(0px) rotate(0deg)' },
          { opacity: 0, transform: `translateY(-34px) rotate(${direction === 'next' ? 3.5 : -3.5}deg)` },
        ],
        {
          duration: 320 * durScale,
          fill: 'both',
          easing: 'cubic-bezier(0.45, 0, 0.75, 0)',
        }
      );
    }

    if (desc) {
      const children = Array.from(desc.children) as HTMLElement[];
      children.forEach((el, k) => {
        const spec = computeCaseDescStagger(k, direction, 'out');
        el.getAnimations().forEach((a) => a.cancel());
        el.animate(
          [
            { opacity: 1, transform: `translate3d(0, ${spec.fromY}px, 0)` },
            { opacity: 0, transform: `translate3d(0, ${spec.toY}px, 0)` },
          ],
          {
            duration: spec.durationMs * durScale,
            delay: spec.delayMs * durScale,
            fill: 'both',
            easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
          }
        );
      });
    }
  }, []);

  const pulseScreenFlash = useCallback((peak = 0.55, duration = 580) => {
    if (reducedMotionRef.current || !flashRef.current) return;
    flashRef.current.getAnimations().forEach((a) => a.cancel());
    flashRef.current.animate(
      [
        { opacity: 0 },
        { opacity: peak, offset: 0.22 },
        { opacity: 0 },
      ],
      {
        duration,
        easing: 'ease-out',
        fill: 'both',
      }
    );
  }, []);

  // Dive from Hero, Clients, About, or Follow -> Case Mode
  const toCase = useCallback(
    (targetIdx = 0) => {
      if (busyRef.current || modeRef.current === 'case') return;
      const fromOverlay =
        modeRef.current === 'clients' ||
        modeRef.current === 'about' ||
        modeRef.current === 'hire' ||
        modeRef.current === 'follow';
      setBusy(true);
      busyRef.current = true;
      setCaseIndex(targetIdx);
      caseIndexRef.current = targetIdx;

      const rm = reducedMotionRef.current;

      if (fromOverlay) {
        setTransitionInfo({
          kind: rm ? 'idle' : 'swap',
          startedAt: performance.now(),
          durationMs: rm ? 0 : 680,
        });
        setMode('case');
        modeRef.current = 'case';
        applyPose('case', false);

        const laptop = laptopRef.current;
        if (rm) {
          if (laptop) laptop.style.opacity = '1';
          animateCaseIn(true);
          setBusy(false);
          busyRef.current = false;
          return;
        }

        animateCaseIn(true, 'prev');
        pulseScreenFlash(0.3, 420);
        if (laptop) {
          laptop.getAnimations().forEach((a) => a.cancel());
          laptop.animate(
            [
              {
                opacity: 0,
                transform:
                  'translate3d(-110px, 18px, 150px) rotateY(16deg) rotateX(-3deg) scale(1.12)',
              },
              {
                opacity: 1,
                transform: 'translate3d(0px, 0px, 0px) rotateY(0deg) rotateX(0deg) scale(1)',
              },
            ],
            {
              duration: 640,
              fill: 'both',
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            }
          );
        }

        window.setTimeout(() => {
          if (laptop) {
            laptop.getAnimations().forEach((a) => a.cancel());
            laptop.style.opacity = '1';
            laptop.style.transform = 'translate3d(0px, 0px, 0px) scale(1)';
          }
          setTransitionInfo({ kind: 'idle', startedAt: 0, durationMs: 0 });
          setBusy(false);
          busyRef.current = false;
        }, 680);
        return;
      }
      const origin = computeHeroToWorkLaptopOrigin(
        { width: window.innerWidth, height: window.innerHeight },
        {
          ticketHeight: ticketRef.current?.offsetHeight || 160,
          descHeight: descRef.current?.offsetHeight || 80,
        }
      );

      setTransitionInfo({
        kind: rm ? 'idle' : 'dive',
        startedAt: performance.now(),
        durationMs: rm ? 0 : 1340,
      });

      // 1. Zoom directly toward the hero laptop display near the camera & fade out hero before work renders
      if (!rm) {
        const storyOut = [
          { opacity: 1, transform: 'translateY(0px)' },
          { opacity: 0, transform: 'translateY(-16px)' },
        ];
        storyRef.current?.animate(storyOut, {
          duration: 240,
          fill: 'both',
          easing: 'cubic-bezier(0.5, 0, 0.75, 0)',
        });
        mobileStoryRef.current?.animate(storyOut, {
          duration: 240,
          fill: 'both',
          easing: 'cubic-bezier(0.5, 0, 0.75, 0)',
        });
        if (deskLaptopFlashRef.current) {
          deskLaptopFlashRef.current.getAnimations().forEach((a) => a.cancel());
          deskLaptopFlashRef.current.animate(
            [{ opacity: 0 }, { opacity: 0.72, offset: 0.6 }, { opacity: 0.95 }],
            {
              duration: 240,
              fill: 'both',
              easing: 'cubic-bezier(0.32, 0, 0.67, 0)',
            }
          );
        }
        if (plateRef.current) {
          plateRef.current.style.transformOrigin = `${origin.originXPercent}% ${origin.originYPercent}%`;
          plateRef.current.getAnimations().forEach((a) => a.cancel());
          plateRef.current.animate(
            [
              { opacity: 1, transform: 'scale(1)' },
              { opacity: 0.75, transform: 'scale(1.48)', offset: 0.55 },
              { opacity: 0, transform: 'scale(2.25)' },
            ],
            {
              duration: 240,
              fill: 'both',
              easing: 'cubic-bezier(0.65, 0, 0.35, 1)',
            }
          );
        }
        if (mobileHeroRef.current && phoneHeroActiveRef.current) {
          mobileHeroRef.current.getAnimations().forEach((a) => a.cancel());
          mobileHeroRef.current.animate(
            [
              { opacity: 1, transform: 'scale(1)' },
              { opacity: 0, transform: 'scale(1.06)' },
            ],
            {
              duration: 240,
              fill: 'both',
              easing: 'cubic-bezier(0.65, 0, 0.35, 1)',
            }
          );
        }
      } else {
        if (storyRef.current) storyRef.current.style.opacity = '0';
        if (mobileStoryRef.current) mobileStoryRef.current.style.opacity = '0';
        if (plateRef.current) {
          plateRef.current.style.opacity = '0';
          plateRef.current.style.visibility = 'hidden';
        }
        if (mobileHeroRef.current) {
          mobileHeroRef.current.style.opacity = '0';
          mobileHeroRef.current.style.visibility = 'hidden';
        }
      }

      const startDive = () => {
        const plate = plateRef.current;
        const mobileHero = mobileHeroRef.current;
        const laptop = laptopRef.current;

        // Strictly hide hero plate before switching to work mode so hero never shows behind work
        if (plate) {
          plate.getAnimations().forEach((a) => a.cancel());
          plate.style.opacity = '0';
          plate.style.visibility = 'hidden';
          plate.style.transform = 'none';
          plate.style.filter = 'none';
          plate.style.transformOrigin = '78% 76%';
        }
        if (mobileHero) {
          mobileHero.getAnimations().forEach((a) => a.cancel());
          mobileHero.style.opacity = '0';
          mobileHero.style.visibility = 'hidden';
          mobileHero.style.transform = 'none';
        }
        if (deskLaptopFlashRef.current) {
          deskLaptopFlashRef.current.getAnimations().forEach((a) => a.cancel());
          deskLaptopFlashRef.current.style.opacity = '0';
        }

        setMode('case');
        modeRef.current = 'case';
        applyPose('case', false);

        if (rm) {
          if (laptop) laptop.style.opacity = '1';
          animateCaseIn(true);
          setBusy(false);
          busyRef.current = false;
          return;
        }

        animateCaseIn(true);

        // 3D Work laptop expands seamlessly out of the hero desk laptop display into left showcase
        if (laptop) {
          const midScale = Math.min(0.95, origin.scale + 0.52);
          laptop.getAnimations().forEach((a) => a.cancel());
          laptop.animate(
            [
              {
                opacity: 1,
                transform: `translate3d(${origin.dx}px, ${origin.dy}px, -180px) rotateY(-18deg) rotateX(6deg) scale(${origin.scale})`,
              },
              {
                opacity: 1,
                transform: `translate3d(${(origin.dx * 0.28).toFixed(2)}px, ${(origin.dy * 0.28).toFixed(2)}px, -45px) rotateY(-5deg) rotateX(2deg) scale(${midScale.toFixed(4)})`,
                offset: 0.44,
              },
              {
                opacity: 1,
                transform: 'translate3d(0px, 0px, 0px) rotateY(0deg) rotateX(0deg) scale(1)',
              },
            ],
            {
              duration: 920,
              fill: 'both',
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            }
          );
        }

        window.setTimeout(() => {
          pulseScreenFlash(0.42, 480);
        }, 260);

        window.setTimeout(() => {
          if (laptop) {
            laptop.getAnimations().forEach((a) => a.cancel());
            laptop.style.opacity = '1';
            laptop.style.transform = 'translate3d(0px, 0px, 0px) scale(1)';
          }
          frameRef.current?.classList.remove('glide');
          setTransitionInfo({ kind: 'idle', startedAt: 0, durationMs: 0 });
          setBusy(false);
          busyRef.current = false;
        }, 960);
      };

      if (rm) {
        startDive();
      } else {
        window.setTimeout(startDive, 240);
      }
    },
    [animateCaseIn, applyPose, pulseScreenFlash]
  );

  // Return from Case, Clients, About, or Follow Mode -> Hero
  const toHero = useCallback(() => {
    if (busyRef.current || modeRef.current === 'hero') return;
    const fromOverlay =
      modeRef.current === 'clients' ||
      modeRef.current === 'about' ||
      modeRef.current === 'hire' ||
      modeRef.current === 'follow';
    setBusy(true);
    busyRef.current = true;
    const rm = reducedMotionRef.current;

    if (fromOverlay) {
      setTransitionInfo({
        kind: rm ? 'idle' : 'return',
        startedAt: performance.now(),
        durationMs: rm ? 0 : 720,
      });
      setMode('hero');
      modeRef.current = 'hero';
      applyPose('hero', false);

      const plate = plateRef.current;
      const mobileHero = mobileHeroRef.current;
      const laptop = laptopRef.current;
      if (laptop) {
        laptop.getAnimations().forEach((a) => a.cancel());
        laptop.style.opacity = '0';
      }
      if (plate) {
        plate.style.visibility = 'visible';
      }
      if (mobileHero) {
        mobileHero.style.visibility = 'visible';
      }

      if (rm) {
        if (plate) plate.style.opacity = '1';
        if (mobileHero) mobileHero.style.opacity = '1';
        if (storyRef.current) storyRef.current.style.opacity = '1';
        if (mobileStoryRef.current) mobileStoryRef.current.style.opacity = '1';
        setBusy(false);
        busyRef.current = false;
        return;
      }

      if (plate) {
        plate.getAnimations().forEach((a) => a.cancel());
        plate.style.opacity = '0';
        plate.animate(
          [
            { opacity: 0, transform: 'scale(1.04)' },
            { opacity: 1, transform: 'scale(1)' },
          ],
          {
            duration: 500,
            delay: 140,
            fill: 'both',
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          }
        );
      }
      if (mobileHero && phoneHeroActiveRef.current) {
        mobileHero.getAnimations().forEach((a) => a.cancel());
        mobileHero.style.opacity = '0';
        mobileHero.animate(
          [
            { opacity: 0, transform: 'scale(1.03)' },
            { opacity: 1, transform: 'scale(1)' },
          ],
          {
            duration: 500,
            delay: 140,
            fill: 'both',
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          }
        );
      }
      const storyIn = [
        { opacity: 0, transform: 'translateY(14px)' },
        { opacity: 1, transform: 'translateY(0px)' },
      ];
      storyRef.current?.animate(storyIn, {
        duration: 480,
        delay: 180,
        fill: 'both',
        easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
      });
      mobileStoryRef.current?.animate(storyIn, {
        duration: 480,
        delay: 180,
        fill: 'both',
        easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
      });

      window.setTimeout(() => {
        if (plate) {
          plate.getAnimations().forEach((a) => a.cancel());
          plate.style.opacity = '1';
          plate.style.transform = 'none';
        }
        if (mobileHero) {
          mobileHero.getAnimations().forEach((a) => a.cancel());
          mobileHero.style.opacity = '1';
          mobileHero.style.transform = 'none';
        }
        setTransitionInfo({ kind: 'idle', startedAt: 0, durationMs: 0 });
        setBusy(false);
        busyRef.current = false;
      }, 680);
      return;
    }
    const origin = computeHeroToWorkLaptopOrigin(
      { width: window.innerWidth, height: window.innerHeight },
      {
        ticketHeight: ticketRef.current?.offsetHeight || 160,
        descHeight: descRef.current?.offsetHeight || 80,
      }
    );

    setTransitionInfo({
      kind: rm ? 'idle' : 'return',
      startedAt: performance.now(),
      durationMs: rm ? 0 : 1200,
    });

    animateCaseOut('prev');
    if (!rm && laptopRef.current) {
      laptopRef.current.getAnimations().forEach((a) => a.cancel());
      laptopRef.current.animate(
        [
          {
            opacity: 1,
            transform: 'translate3d(0px, 0px, 0px) rotateY(0deg) rotateX(0deg) scale(1)',
          },
          {
            opacity: 0,
            transform: `translate3d(${origin.dx}px, ${origin.dy}px, -180px) rotateY(-18deg) rotateX(6deg) scale(${origin.scale})`,
          },
        ],
        {
          duration: 380,
          fill: 'both',
          easing: 'cubic-bezier(0.5, 0, 0.75, 0)',
        }
      );
    }

    const startZoomOut = () => {
      setMode('hero');
      modeRef.current = 'hero';
      applyPose('hero', false);

      const plate = plateRef.current;
      const mobileHero = mobileHeroRef.current;
      const laptop = laptopRef.current;

      if (plate) {
        plate.style.visibility = 'visible';
        plate.style.transformOrigin = `${origin.originXPercent}% ${origin.originYPercent}%`;
      }
      if (mobileHero) {
        mobileHero.style.visibility = 'visible';
      }

      if (rm) {
        if (laptop) laptop.style.opacity = '0';
        if (plate) plate.style.opacity = '1';
        if (mobileHero) mobileHero.style.opacity = '1';
        if (storyRef.current) storyRef.current.style.opacity = '1';
        if (mobileStoryRef.current) mobileStoryRef.current.style.opacity = '1';
        setBusy(false);
        busyRef.current = false;
        return;
      }

      if (laptop) {
        laptop.getAnimations().forEach((a) => a.cancel());
        laptop.style.opacity = '0';
      }

      if (plate) {
        plate.getAnimations().forEach((a) => a.cancel());
        plate.animate(
          [
            { opacity: 0, transform: 'scale(1.18)' },
            { opacity: 1, transform: 'scale(1)' },
          ],
          {
            duration: 760,
            fill: 'both',
            easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
          }
        );
      }
      if (mobileHero && phoneHeroActiveRef.current) {
        mobileHero.getAnimations().forEach((a) => a.cancel());
        mobileHero.animate(
          [
            { opacity: 0, transform: 'scale(1.06)' },
            { opacity: 1, transform: 'scale(1)' },
          ],
          {
            duration: 720,
            fill: 'both',
            easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
          }
        );
      }

      requestAnimationFrame(() => {
        const storyIn = [
          { opacity: 0, transform: 'translateY(16px)' },
          { opacity: 1, transform: 'translateY(0px)' },
        ];
        storyRef.current?.getAnimations().forEach((a) => a.cancel());
        storyRef.current?.animate(storyIn, {
          duration: 620,
          delay: 140,
          fill: 'both',
          easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
        });
        mobileStoryRef.current?.getAnimations().forEach((a) => a.cancel());
        mobileStoryRef.current?.animate(storyIn, {
          duration: 620,
          delay: 140,
          fill: 'both',
          easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
        });
      });

      window.setTimeout(() => {
        if (plate) {
          plate.getAnimations().forEach((a) => a.cancel());
          plate.style.opacity = '1';
          plate.style.transform = 'none';
          plate.style.transformOrigin = '78% 76%';
        }
        if (mobileHero) {
          mobileHero.getAnimations().forEach((a) => a.cancel());
          mobileHero.style.opacity = '1';
          mobileHero.style.transform = 'none';
        }
        frameRef.current?.classList.remove('glide');
        setTransitionInfo({ kind: 'idle', startedAt: 0, durationMs: 0 });
        setBusy(false);
        busyRef.current = false;
      }, 840);
    };

    if (rm) {
      startZoomOut();
    } else {
      window.setTimeout(startZoomOut, 390);
    }
  }, [animateCaseOut, applyPose]);

  // Synchronously run incoming staggered case animation right as React commits the new project
  useLayoutEffect(() => {
    const pending = pendingCaseEnterRef.current;
    if (mode !== 'case' || !pending || pending.index !== caseIndex) return;
    pendingCaseEnterRef.current = null;
    const root = document.documentElement;
    if (ticketRef.current) {
      root.style.setProperty('--th', `${ticketRef.current.offsetHeight || 160}px`);
    }
    if (descRef.current) {
      root.style.setProperty('--dh', `${descRef.current.offsetHeight || 80}px`);
    }
    applyPose('case', false);
    animateCaseIn(false, pending.direction);
  }, [animateCaseIn, applyPose, caseIndex, mode]);

  // Switch between portfolio cases
  const swapTo = useCallback(
    (nextIdx: number, explicitDirection?: NavDirection) => {
      if (busyRef.current || modeRef.current !== 'case') return;
      const direction: NavDirection =
        explicitDirection ?? (nextIdx >= caseIndexRef.current ? 'next' : 'prev');
      setBusy(true);
      busyRef.current = true;
      const rm = reducedMotionRef.current;
      setTransitionInfo({
        kind: rm ? 'idle' : 'swap',
        startedAt: performance.now(),
        durationMs: rm ? 0 : 820,
      });

      animateCaseOut(direction);

      window.setTimeout(
        () => {
          pendingCaseEnterRef.current = { index: nextIdx, direction };
          setCaseIndex(nextIdx);
          caseIndexRef.current = nextIdx;
          pulseScreenFlash(0.35, 420);
        },
        rm ? 0 : 320
      );

      window.setTimeout(
        () => {
          setTransitionInfo({ kind: 'idle', startedAt: 0, durationMs: 0 });
          setBusy(false);
          busyRef.current = false;
        },
        rm ? 10 : 820
      );
    },
    [animateCaseOut, pulseScreenFlash]
  );

  const scrollEditorialTo = useCallback(
    (section: 'clients' | 'about' | 'follow', behavior: ScrollBehavior = 'smooth') => {
      const container = editorialScrollRef.current;
      if (!container) return;
      if (section === 'clients') {
        container.scrollTo({ top: 0, behavior });
        return;
      }
      const targetEl = section === 'about' ? aboutSectionRef.current : followSectionRef.current;
      if (!targetEl) return;
      const targetTop =
        targetEl.getBoundingClientRect().top -
        container.getBoundingClientRect().top +
        container.scrollTop;
      container.scrollTo({ top: Math.max(0, targetTop), behavior });
    },
    []
  );

  const openEditorialSection = useCallback(
    (
      targetMode: 'clients' | 'about' | 'hire' | 'follow',
      targetSection: 'clients' | 'about' | 'follow'
    ) => {
      if (busyRef.current) return;
      const prevMode = modeRef.current;
      const rm = reducedMotionRef.current;

      // Already inside the unified continuous editorial scroll: scroll natively with zero transition
      if (isEditorialMode(prevMode)) {
        setMode(targetMode);
        modeRef.current = targetMode;
        requestAnimationFrame(() => {
          scrollEditorialTo(targetSection, rm ? 'auto' : 'smooth');
        });
        return;
      }

      const fromCase = prevMode === 'case';
      setBusy(true);
      busyRef.current = true;

      setTransitionInfo({
        kind: rm ? 'idle' : 'swap',
        startedAt: performance.now(),
        durationMs: rm ? 0 : fromCase ? 860 : 520,
      });

      if (fromCase) {
        animateCaseOut('next');
        pulseScreenFlash(0.42, 460);
        if (!rm && laptopRef.current) {
          laptopRef.current.getAnimations().forEach((a) => a.cancel());
          laptopRef.current.animate(
            [
              {
                opacity: 1,
                transform: 'translate3d(0px, 0px, 0px) rotateY(0deg) rotateX(0deg) scale(1)',
              },
              {
                opacity: 0,
                transform:
                  'translate3d(-120px, 24px, 220px) rotateY(20deg) rotateX(-4deg) scale(1.16)',
              },
            ],
            {
              duration: 360,
              fill: 'both',
              easing: 'cubic-bezier(0.55, 0, 0.78, 0.2)',
            }
          );
        }
      } else if (!rm) {
        const storyOut = [
          { opacity: 1, transform: 'translateY(0px)' },
          { opacity: 0, transform: 'translateY(-16px)' },
        ];
        storyRef.current?.animate(storyOut, { duration: 220, fill: 'both' });
        mobileStoryRef.current?.animate(storyOut, { duration: 220, fill: 'both' });
        if (plateRef.current) {
          plateRef.current.animate([{ opacity: 1 }, { opacity: 0 }], {
            duration: 240,
            fill: 'both',
          });
        }
        if (mobileHeroRef.current && phoneHeroActiveRef.current) {
          mobileHeroRef.current.animate([{ opacity: 1 }, { opacity: 0 }], {
            duration: 240,
            fill: 'both',
          });
        }
      }

      const enterEditorial = () => {
        if (plateRef.current) {
          plateRef.current.getAnimations().forEach((a) => a.cancel());
          plateRef.current.style.opacity = '0';
          plateRef.current.style.visibility = 'hidden';
        }
        if (mobileHeroRef.current) {
          mobileHeroRef.current.getAnimations().forEach((a) => a.cancel());
          mobileHeroRef.current.style.opacity = '0';
          mobileHeroRef.current.style.visibility = 'hidden';
        }
        if (laptopRef.current) {
          laptopRef.current.getAnimations().forEach((a) => a.cancel());
          laptopRef.current.style.opacity = '0';
        }

        setMode(targetMode);
        modeRef.current = targetMode;
        applyPose(targetMode, false);

        requestAnimationFrame(() => {
          scrollEditorialTo(targetSection, 'auto');
        });

        window.setTimeout(
          () => {
            setTransitionInfo({ kind: 'idle', startedAt: 0, durationMs: 0 });
            setBusy(false);
            busyRef.current = false;
          },
          rm ? 10 : fromCase ? 620 : 420
        );
      };

      if (rm) {
        enterEditorial();
      } else {
        window.setTimeout(enterEditorial, fromCase ? 250 : 210);
      }
    },
    [animateCaseOut, applyPose, pulseScreenFlash, scrollEditorialTo]
  );

  // Transition from Hero or Case -> Brands & Reviews top of unified editorial scroll
  const toClients = useCallback(() => {
    openEditorialSection('clients', 'clients');
  }, [openEditorialSection]);

  // Navigate or smooth-scroll directly to About section
  const toAbout = useCallback(() => {
    setAboutResetNonce((n) => n + 1);
    openEditorialSection('about', 'about');
  }, [openEditorialSection]);

  // Navigate or smooth-scroll directly to Follow & Hire Me section
  const toHire = useCallback(() => {
    openEditorialSection('hire', 'follow');
  }, [openEditorialSection]);

  const handleStep = useCallback(
    (direction: 'next' | 'prev') => {
      if (busyRef.current) return;
      const res = stepPortfolioStage(
        modeRef.current,
        caseIndexRef.current,
        direction,
        PORTFOLIO_CASES.length
      );
      if (res.mode === modeRef.current && res.nextIndex === caseIndexRef.current) {
        return;
      }
      if (res.mode === 'hero') {
        toHero();
      } else if (res.mode === 'clients') {
        toClients();
      } else if (res.mode === 'about') {
        toAbout();
      } else if (res.mode === 'hire' || res.mode === 'follow') {
        toHire();
      } else if (
        modeRef.current === 'hero' ||
        modeRef.current === 'clients' ||
        modeRef.current === 'about' ||
        modeRef.current === 'hire' ||
        modeRef.current === 'follow'
      ) {
        toCase(res.nextIndex);
      } else {
        swapTo(res.nextIndex, direction);
      }
    },
    [swapTo, toAbout, toCase, toClients, toHero, toHire]
  );

  // Initial pose + entrance animation + resize handling
  useLayoutEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';
    const rawCase = params.get('case');
    const parsedCase = rawCase !== null ? Number.parseInt(rawCase, 10) : NaN;
    const initialIdx =
      Number.isFinite(parsedCase) && parsedCase >= 0 && parsedCase < PORTFOLIO_CASES.length
        ? parsedCase
        : 0;

    if (autostart) {
      setCaseIndex(initialIdx);
      caseIndexRef.current = initialIdx;
      setMode('case');
      modeRef.current = 'case';
      applyPose('case', false);
      if (plateRef.current) {
        plateRef.current.style.opacity = '0';
        plateRef.current.style.visibility = 'hidden';
      }
      if (laptopRef.current) laptopRef.current.style.opacity = '1';
      if (storyRef.current) storyRef.current.style.opacity = '0';
      if (ticketRef.current) ticketRef.current.style.opacity = '1';
      enteredRef.current = true;
      return;
    }

    applyPose('hero', false);
  }, [applyPose]);

  useEffect(() => {
    const syncOverlayMetrics = () => {
      const root = document.documentElement;
      if (ticketRef.current) {
        root.style.setProperty('--th', `${ticketRef.current.offsetHeight || 160}px`);
      }
      if (descRef.current) {
        root.style.setProperty('--dh', `${descRef.current.offsetHeight || 80}px`);
      }
      if (modeRef.current === 'case' && !busyRef.current) {
        applyPose('case', false);
      }
    };

    const onResize = () => {
      applyPose(modeRef.current, false);
    };

    window.addEventListener('resize', onResize);
    document.fonts?.ready.then(() => {
      syncOverlayMetrics();
      applyPose(modeRef.current, false);
    });

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(syncOverlayMetrics);
      if (ticketRef.current) observer.observe(ticketRef.current);
      if (descRef.current) observer.observe(descRef.current);
    }

    syncOverlayMetrics();

    return () => {
      window.removeEventListener('resize', onResize);
      observer?.disconnect();
    };
  }, [applyPose]);

  const runHeroEntrance = useCallback(() => {
    if (enteredRef.current) return;
    enteredRef.current = true;
    const rm = reducedMotionRef.current;

    if (rm) {
      navRefs.current.forEach((btn) => {
        if (btn) btn.style.opacity = '1';
      });
      if (storyRef.current) storyRef.current.style.opacity = '1';
      if (mobileStoryRef.current) mobileStoryRef.current.style.opacity = '1';
      if (hintRef.current) hintRef.current.style.opacity = '0.88';
      return;
    }

    navRefs.current.forEach((btn, i) => {
      btn?.animate(
        [
          { opacity: 0, transform: 'translateY(-36px) rotate(-3deg)' },
          { opacity: 1, transform: 'translateY(0px) rotate(0deg)' },
        ],
        {
          duration: 660,
          delay: 80 + i * 70,
          fill: 'both',
          easing: 'cubic-bezier(0.3, 1.5, 0.5, 1)',
        }
      );
    });

    const storyIn = [
      { opacity: 0, transform: 'translateY(18px)' },
      { opacity: 1, transform: 'translateY(0px)' },
    ];

    storyRef.current?.animate(storyIn, {
      duration: 780,
      delay: 180,
      fill: 'both',
      easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
    });

    mobileStoryRef.current?.animate(storyIn, {
      duration: 780,
      delay: 180,
      fill: 'both',
      easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
    });

    hintRef.current?.animate([{ opacity: 0 }, { opacity: 0.88 }], {
      duration: 560,
      delay: 640,
      fill: 'both',
      easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
    });
  }, []);

  const handleIntroComplete = useCallback(() => {
    setIntroDone(true);
    introDoneRef.current = true;
  }, []);

  useEffect(() => {
    const waitForImg = (img: HTMLImageElement | null) =>
      new Promise<void>((resolve) => {
        if (!img || img.complete) {
          resolve();
          return;
        }
        img.addEventListener('load', () => resolve(), { once: true });
        img.addEventListener('error', () => resolve(), { once: true });
      });

    const activeHeroImgs = phoneHeroActiveRef.current
      ? [waitForImg(mobilePortraitRef.current)]
      : [waitForImg(plateBgRef.current), waitForImg(plateSubjectRef.current)];

    const platePromise = Promise.all(activeHeroImgs).then(() => undefined);

    const fontsPromise = document.fonts?.ready ?? Promise.resolve();
    const capPromise = new Promise<void>((resolve) => window.setTimeout(resolve, 750));

    Promise.race([Promise.all([platePromise, fontsPromise]), capPromise]).then(() => {
      setAssetsReady(true);
    });
  }, []);

  // Cursor-interactive 3D depth + golden body-line aura for Rakesh's cutout in Hero mode (desktop & phone)
  useEffect(() => {
    const subjectEl = subjectStageRef.current;
    const bgEl = plateBgRef.current;
    const mobileStageEl = mobileHeroRef.current;
    const mobileAnchorEl = mobilePortraitAnchorRef.current;

    const writeMotionVars = (nx: number, ny: number, prox: number) => {
      const m = computeHeroSubjectMotion(nx, ny, prox);
      const applyTargetVars = (el: HTMLElement | null) => {
        if (!el) return;
        el.style.setProperty('--sx', `${m.shiftX}px`);
        el.style.setProperty('--sy', `${m.shiftY}px`);
        el.style.setProperty('--rx', `${m.rotateX}deg`);
        el.style.setProperty('--ry', `${m.rotateY}deg`);
        el.style.setProperty('--ax', `${m.auraX}px`);
        el.style.setProperty('--ay', `${m.auraY}px`);
        el.style.setProperty('--aura-op', `${m.glowOpacity}`);
        el.style.setProperty('--sc', `${m.scale}`);
        el.style.setProperty('--bgx', `${m.bgShiftX}px`);
        el.style.setProperty('--bgy', `${m.bgShiftY}px`);
      };

      applyTargetVars(subjectEl);
      applyTargetVars(mobileStageEl);
      if (bgEl) {
        bgEl.style.setProperty('--bgx', `${m.bgShiftX}px`);
        bgEl.style.setProperty('--bgy', `${m.bgShiftY}px`);
      }
    };

    if (mode !== 'hero' || activeModal !== null || reducedMotion) {
      writeMotionVars(0, 0, 0);
      return;
    }

    let targetX = 0;
    let targetY = 0;
    let targetProx = 0;
    let curX = 0;
    let curY = 0;
    let curProx = 0;
    let rafId = 0;

    const tick = () => {
      curX = lerpValue(curX, targetX, 0.12);
      curY = lerpValue(curY, targetY, 0.12);
      curProx = lerpValue(curProx, targetProx, 0.1);
      writeMotionVars(curX, curY, curProx);

      if (
        Math.abs(curX - targetX) > 0.001 ||
        Math.abs(curY - targetY) > 0.001 ||
        Math.abs(curProx - targetProx) > 0.002
      ) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const scheduleTick = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const usePhoneHero = phoneHeroActiveRef.current;
      const activeBoxEl = usePhoneHero ? mobileAnchorEl : subjectEl;
      const rect = activeBoxEl?.getBoundingClientRect();
      if (!rect || rect.width <= 0 || rect.height <= 0) {
        targetX = 0;
        targetY = 0;
        targetProx = 0;
        scheduleTick();
        return;
      }

      const relX = (e.clientX - rect.left) / rect.width;
      const relY = (e.clientY - rect.top) / rect.height;
      const targetEl = e.target as HTMLElement | null;
      const blockedByUi = Boolean(
        targetEl?.closest('.hero-desk-laptop, .hero-name-lockup, button, nav, a')
      );
      const hover = usePhoneHero
        ? computeMobileHeroSubjectPointerTarget(relX, relY, blockedByUi)
        : computeHeroSubjectPointerTarget(relX, relY, blockedByUi);

      targetX = hover.normX;
      targetY = hover.normY;
      targetProx = hover.proximity;
      scheduleTick();
    };

    const onPointerLeave = () => {
      targetX = 0;
      targetY = 0;
      targetProx = 0;
      scheduleTick();
    };

    writeMotionVars(0, 0, 0);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('mouseleave', onPointerLeave);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('mouseleave', onPointerLeave);
    };
  }, [activeModal, mode, phoneHeroLayout.active, reducedMotion]);

  // Global wheel, touch, and keyboard navigation
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (modalRef.current || !enteredRef.current) return;

      if (isEditorialMode(modeRef.current)) {
        const editorialEl = editorialScrollRef.current;
        if (e.deltaY > 0 || (editorialEl && editorialEl.scrollTop > 4)) {
          return;
        }
        // Only return to Case 07 when scrolling up at the very top of Brands & Reviews
        e.preventDefault();
        if (busyRef.current) return;
        const now = performance.now();
        if (now < wheelLockUntilRef.current) return;
        if (Math.abs(e.deltaY) < 18) return;
        wheelLockUntilRef.current = now + 900;
        toCase(PORTFOLIO_CASES.length - 1);
        return;
      }

      e.preventDefault();
      if (busyRef.current) return;
      const now = performance.now();
      if (now < wheelLockUntilRef.current) return;
      if (Math.abs(e.deltaY) < 18) return;
      wheelLockUntilRef.current = now + 900;
      handleStep(e.deltaY > 0 ? 'next' : 'prev');
    };

    const onTouchStart = (e: TouchEvent) => {
      if (modalRef.current || !enteredRef.current || e.touches.length !== 1) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-cursor="coverflow"]')) {
        touchStartRef.current = null;
        return;
      }
      touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (modalRef.current || !touchStartRef.current || busyRef.current) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - touchStartRef.current.x;
      const dy = t.clientY - touchStartRef.current.y;
      touchStartRef.current = null;

      if (isEditorialMode(modeRef.current)) {
        const editorialEl = editorialScrollRef.current;
        const atTop = !editorialEl || editorialEl.scrollTop <= 4;
        if (atTop && ((dy >= 55 && Math.abs(dy) >= Math.abs(dx)) || dx >= 55)) {
          toCase(PORTFOLIO_CASES.length - 1);
        }
        return;
      }

      if (Math.abs(dy) >= 40 && Math.abs(dy) >= Math.abs(dx)) {
        handleStep(dy < 0 ? 'next' : 'prev');
      } else if (modeRef.current === 'case' && Math.abs(dx) >= 40) {
        handleStep(dx < 0 ? 'next' : 'prev');
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (modalRef.current || !enteredRef.current || busyRef.current) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (isEditorialMode(modeRef.current)) {
        const atTop = (editorialScrollRef.current?.scrollTop ?? 0) <= 4;
        if (e.key === 'ArrowLeft' || (e.key === 'ArrowUp' && atTop)) {
          e.preventDefault();
          toCase(PORTFOLIO_CASES.length - 1);
        }
        return;
      }

      if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        handleStep('next');
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        handleStep('prev');
      } else if (e.key === 'ArrowRight' && modeRef.current === 'case') {
        e.preventDefault();
        handleStep('next');
      } else if (e.key === 'ArrowLeft' && modeRef.current === 'case') {
        e.preventDefault();
        handleStep('prev');
      }
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [handleStep, toCase]);

  const editorialVisible = isEditorialMode(mode);

  const activeCase = PORTFOLIO_CASES[caseIndex] ?? PORTFOLIO_CASES[0];
  const transitionProgress = computeTransitionProgress({
    transition: transitionInfo.kind,
    elapsedMs: transitionElapsedMs,
    durationMs: transitionInfo.durationMs,
    videoLoading: mode === 'case' && videoLoading,
  });

  return (
    <main
      ref={stageRef}
      className={`stage ${mode === 'case' ? 'is-case' : ''} ${mode === 'clients' ? 'is-clients' : ''} ${mode === 'about' ? 'is-about' : ''} ${mode === 'hire' ? 'is-hire' : ''} ${mode === 'follow' ? 'is-follow' : ''} ${busy ? 'is-busy' : ''}`}
      data-mode={mode}
      data-case-index={caseIndex}
    >
      {/* 1440 x 810 virtual cinema scene frame */}
      <div ref={frameRef} className="scene-frame d-fade">
        <div ref={plateRef} className="hero-plate">
          <img
            ref={plateBgRef}
            src={STUDIO_PROFILE.heroImage}
            alt="Slate-blue studio desk with a matte-black laptop, mirrorless camera, and FPV drone"
            className="hero-plate-bg"
            fetchPriority="high"
            decoding="sync"
            draggable={false}
            referrerPolicy="no-referrer"
          />
          <button
            type="button"
            className="hero-desk-laptop"
            style={{ transform: DESK_SCREEN_TRANSFORM }}
            onClick={() => toCase(0)}
            onPointerMove={(e) => {
              if (reducedMotion || e.pointerType === 'touch') return;
              const rect = e.currentTarget.getBoundingClientRect();
              if (rect.width <= 0 || rect.height <= 0) return;
              const tilt = computeLocalHoverTilt(
                (e.clientX - rect.left) / rect.width,
                (e.clientY - rect.top) / rect.height,
                6,
                4
              );
              e.currentTarget.style.setProperty('--lx', `${tilt.shiftX}px`);
              e.currentTarget.style.setProperty('--ly', `${tilt.shiftY}px`);
              e.currentTarget.style.setProperty('--lrx', `${tilt.rotateX}deg`);
              e.currentTarget.style.setProperty('--lry', `${tilt.rotateY}deg`);
            }}
            onPointerLeave={(e) => {
              e.currentTarget.style.setProperty('--lx', '0px');
              e.currentTarget.style.setProperty('--ly', '0px');
              e.currentTarget.style.setProperty('--lrx', '0deg');
              e.currentTarget.style.setProperty('--lry', '0deg');
            }}
            aria-label="Open portfolio showcase from studio laptop"
            data-testid="hero-desk-laptop"
            tabIndex={mode === 'hero' ? 0 : -1}
          >
            <span className="hero-desk-screen">
              <span className="hero-desk-screen-side is-left" aria-hidden="true">
                <img
                  src={PHOTOGRAPHY_SLIDES[PHOTOGRAPHY_SLIDES.length - 1]?.imageUrl}
                  alt=""
                  className="hero-desk-screen-img"
                  style={{
                    objectPosition:
                      PHOTOGRAPHY_SLIDES[PHOTOGRAPHY_SLIDES.length - 1]?.objectPosition ?? 'center center',
                  }}
                  draggable={false}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.style.visibility = 'hidden';
                  }}
                />
              </span>
              <span className="hero-desk-screen-side is-right" aria-hidden="true">
                <img
                  src={PHOTOGRAPHY_SLIDES[1]?.imageUrl}
                  alt=""
                  className="hero-desk-screen-img"
                  style={{
                    objectPosition: PHOTOGRAPHY_SLIDES[1]?.objectPosition ?? 'center center',
                  }}
                  draggable={false}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.style.visibility = 'hidden';
                  }}
                />
              </span>
              <span className="hero-desk-screen-card">
                <img
                  src={PHOTOGRAPHY_SLIDES[0]?.imageUrl}
                  alt=""
                  className="hero-desk-screen-img"
                  style={{
                    objectPosition: PHOTOGRAPHY_SLIDES[0]?.objectPosition ?? 'center center',
                  }}
                  draggable={false}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.style.visibility = 'hidden';
                  }}
                />
              </span>
              <span className="hero-desk-screen-sheen" aria-hidden="true" />
              <span ref={deskLaptopFlashRef} className="hero-desk-screen-flash" aria-hidden="true" />
            </span>
          </button>
          <button
            type="button"
            className="hero-desk-gear is-camera"
            onClick={() => toCase(0)}
            onPointerMove={(e) => {
              if (reducedMotion || e.pointerType === 'touch') return;
              const rect = e.currentTarget.getBoundingClientRect();
              if (rect.width <= 0 || rect.height <= 0) return;
              const tilt = computeLocalHoverTilt(
                (e.clientX - rect.left) / rect.width,
                (e.clientY - rect.top) / rect.height,
                8,
                5
              );
              e.currentTarget.style.setProperty('--gx', `${tilt.shiftX}px`);
              e.currentTarget.style.setProperty('--gy', `${tilt.shiftY}px`);
              e.currentTarget.style.setProperty('--grx', `${tilt.rotateX}deg`);
              e.currentTarget.style.setProperty('--gry', `${tilt.rotateY}deg`);
            }}
            onPointerLeave={(e) => {
              e.currentTarget.style.setProperty('--gx', '0px');
              e.currentTarget.style.setProperty('--gy', '0px');
              e.currentTarget.style.setProperty('--grx', '0deg');
              e.currentTarget.style.setProperty('--gry', '0deg');
            }}
            aria-label="Open Photography showcase from studio camera"
            data-testid="hero-desk-camera"
            tabIndex={mode === 'hero' ? 0 : -1}
          >
            <span className="hero-desk-gear-inner">
              <span className="hero-desk-gear-cutout" aria-hidden="true">
                <img
                  src={STUDIO_PROFILE.heroImage}
                  alt=""
                  className="hero-desk-gear-img"
                  draggable={false}
                  referrerPolicy="no-referrer"
                />
              </span>
            </span>
          </button>
          <button
            type="button"
            className="hero-desk-gear is-drone"
            onClick={() => toCase(3)}
            onPointerMove={(e) => {
              if (reducedMotion || e.pointerType === 'touch') return;
              const rect = e.currentTarget.getBoundingClientRect();
              if (rect.width <= 0 || rect.height <= 0) return;
              const tilt = computeLocalHoverTilt(
                (e.clientX - rect.left) / rect.width,
                (e.clientY - rect.top) / rect.height,
                8,
                5
              );
              e.currentTarget.style.setProperty('--gx', `${tilt.shiftX}px`);
              e.currentTarget.style.setProperty('--gy', `${tilt.shiftY}px`);
              e.currentTarget.style.setProperty('--grx', `${tilt.rotateX}deg`);
              e.currentTarget.style.setProperty('--gry', `${tilt.rotateY}deg`);
            }}
            onPointerLeave={(e) => {
              e.currentTarget.style.setProperty('--gx', '0px');
              e.currentTarget.style.setProperty('--gy', '0px');
              e.currentTarget.style.setProperty('--grx', '0deg');
              e.currentTarget.style.setProperty('--gry', '0deg');
            }}
            aria-label="Open Aerial Cinematography showcase from FPV drone"
            data-testid="hero-desk-drone"
            tabIndex={mode === 'hero' ? 0 : -1}
          >
            <span className="hero-desk-gear-inner">
              <span className="hero-desk-gear-cutout" aria-hidden="true">
                <img
                  src={STUDIO_PROFILE.heroImage}
                  alt=""
                  className="hero-desk-gear-img"
                  draggable={false}
                  referrerPolicy="no-referrer"
                />
              </span>
            </span>
          </button>
          <div
            ref={subjectStageRef}
            className="hero-subject-stage"
            data-testid="hero-subject-stage"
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
                  id="hero-brushed-yellow-border"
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
              src={STUDIO_PROFILE.heroSubjectCutout}
              alt=""
              aria-hidden="true"
              className="hero-subject-aura-img"
              draggable={false}
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.style.visibility = 'hidden';
              }}
            />
            <img
              ref={plateSubjectRef}
              src={STUDIO_PROFILE.heroSubjectCutout}
              alt="Rakesh B. standing on the left side of the slate-blue studio"
              className="hero-plate-subject"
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

        {/* Desktop Right-Side Wordmark + Kinetic Story Line (Hero only) */}
        {!isMobileView && mode === 'hero' && (
          <KineticStoryLine
            storyRef={storyRef}
            brandName={STUDIO_PROFILE.brandName}
            reducedMotion={reducedMotion}
            visible={mode === 'hero'}
          />
        )}

        {/* 3D Matte-Black ThinkPad-inspired Laptop for Case Mode */}
        <LaptopStage
          laptopRef={laptopRef}
          flashRef={flashRef}
          cases={PORTFOLIO_CASES}
          activeIndex={caseIndex}
          isCaseActive={mode === 'case'}
          reducedMotion={reducedMotion}
          paused={activeModal !== null}
          onAdvanceCase={() => handleStep('next')}
          onSelectCase={(idx) => {
            if (busyRef.current) return;
            if (modeRef.current === 'hero') {
              toCase(idx);
            } else if (idx !== caseIndexRef.current) {
              swapTo(idx);
            }
          }}
          onVideoLoadingChange={setVideoLoading}
        />
      </div>

      {/* Phone Hero Stage (< 768px only): vertical stacked centered headline + bottom-anchored full-bleed portrait */}
      {phoneHeroLayout.active && (
        <MobileHeroStage
          stageRef={mobileHeroRef}
          storyRef={mobileStoryRef}
          portraitAnchorRef={mobilePortraitAnchorRef}
          portraitImgRef={mobilePortraitRef}
          brandName={STUDIO_PROFILE.brandName}
          portraitSrc={STUDIO_PROFILE.heroSubjectCutout}
          reducedMotion={reducedMotion}
          visible={mode === 'hero'}
          layout={phoneHeroLayout}
        />
      )}

      {/* Continuous Post-Work Vertical Scroll Stage (Brands & Reviews -> About -> Follow & Hire Me) */}
      <div
        ref={editorialScrollRef}
        data-testid="editorial-scroll-stage"
        aria-hidden={!editorialVisible}
        className={`fixed inset-0 z-[12] overflow-x-hidden overflow-y-auto overscroll-contain touch-pan-y select-text text-white transition-opacity duration-200 ease-out ${
          editorialVisible ? 'opacity-100 pointer-events-auto visible' : 'opacity-0 pointer-events-none invisible'
        }`}
      >
        <ClientsPage
          visible={editorialVisible}
          scrollRef={editorialScrollRef}
          sectionRef={clientsSectionRef}
          onBackToWork={() => toCase(PORTFOLIO_CASES.length - 1)}
        />

        <AboutPage
          visible={editorialVisible}
          scrollRef={editorialScrollRef}
          sectionRef={aboutSectionRef}
          reducedMotion={reducedMotion}
          resetNonce={aboutResetNonce}
        />

        <HireMePage
          visible={editorialVisible}
          scrollRef={editorialScrollRef}
          sectionRef={followSectionRef}
          reducedMotion={reducedMotion}
          overviewNonce={hireOverviewNonce}
          briefNonce={hireBriefNonce}
          onBackToTop={toHero}
        />
      </div>

      {/* Subtle top atmospheric scrim during editorial scroll so floating nav pills stay crisp */}
      <div
        aria-hidden="true"
        data-testid="editorial-top-scrim"
        className={`editorial-top-scrim ${editorialVisible ? 'is-visible' : ''}`}
      />

      {/* Viewport-pinned UI layer */}
      <div className="ui-layer">
        <ShinyButton
          ref={(el) => {
            navRefs.current[0] = el;
          }}
          plain
          className="nav-shiny-btn nav-home-btn"
          onClick={() => {
            setActiveModal(null);
            if (mode !== 'hero') {
              toHero();
            }
          }}
        >
          Home
        </ShinyButton>

        <nav aria-label="Primary studio navigation" className="nav-shiny-group">
          <ShinyButton
            ref={(el) => {
              navRefs.current[1] = el;
            }}
            plain
            className="nav-shiny-btn"
            onClick={() => {
              setActiveModal(null);
              if (mode === 'hero' || isEditorialMode(mode)) {
                toCase(0);
              } else {
                handleStep('next');
              }
            }}
          >
            Work
          </ShinyButton>

          <ShinyButton
            ref={(el) => {
              navRefs.current[2] = el;
            }}
            plain
            className="nav-shiny-btn"
            onClick={() => {
              setActiveModal(null);
              toAbout();
            }}
          >
            About
          </ShinyButton>

          <ShinyButton
            ref={(el) => {
              navRefs.current[3] = el;
            }}
            plain
            className="nav-shiny-btn"
            onClick={() => {
              setActiveModal(null);
              if (busyRef.current) return;
              setHireOverviewNonce((n) => n + 1);
              toHire();
            }}
          >
            Follow
          </ShinyButton>

          <ShinyButton
            ref={(el) => {
              navRefs.current[4] = el;
            }}
            className="nav-shiny-btn"
            onClick={() => {
              setActiveModal(null);
              if (busyRef.current) return;
              setHireBriefNonce((n) => n + 1);
              toHire();
            }}
          >
            Hire me
          </ShinyButton>
        </nav>

        {/* Centered top brand mark (fades in during case mode) */}
        <button
          type="button"
          className="center-logo"
          style={{
            opacity: mode === 'case' ? 1 : 0,
            pointerEvents: mode === 'case' ? 'auto' : 'none',
            zIndex: 10,
          }}
          tabIndex={mode === 'case' ? 0 : -1}
          onClick={toHero}
          aria-label="Return to studio hero"
        >
          {STUDIO_PROFILE.headerBrandName}
        </button>

        {/* Tablet Hero Left Wordmark + Kinetic Story Line (768px–820px) */}
        {isMobileView && !phoneHeroLayout.active && mode === 'hero' && (
          <KineticStoryLine
            storyRef={mobileStoryRef}
            brandName={STUDIO_PROFILE.brandName}
            reducedMotion={reducedMotion}
            visible={mode === 'hero'}
            className="kinetic-story-mobile"
          />
        )}

        {/* Case Study Overlay (ticket card, description, prev/next buttons) */}
        <CaseOverlay
          activeCase={activeCase}
          activeIndex={caseIndex}
          totalCases={PORTFOLIO_CASES.length}
          isCaseMode={mode === 'case'}
          ticketRef={ticketRef}
          descRef={descRef}
          onPrev={() => handleStep('prev')}
          onNext={() => handleStep('next')}
        />

        {/* Scroll Hint (visible only in hero mode when idle) */}
        <div
          ref={hintRef}
          className="scroll-hint"
          style={{
            visibility: mode === 'hero' && !busy ? 'visible' : 'hidden',
          }}
        >
          <span className="hint-line" aria-hidden="true">
            <span className="hint-bead" />
          </span>
          <span>scroll into the work</span>
        </div>

        {/* Subtle bottom transition & video-loading progress indicator */}
        <TransitionProgressBar
          active={transitionProgress.active}
          percent={transitionProgress.percent}
          isBuffering={transitionProgress.isBuffering}
          reducedMotion={reducedMotion}
        />
      </div>

      {/* Opening Counting Intro Curtain */}
      <PortfolioIntroLoader
        assetsReady={assetsReady}
        reducedMotion={reducedMotion}
        skip={isAutostart}
        onRevealStart={runHeroEntrance}
        onComplete={handleIntroComplete}
      />

      {/* Hire Me Project Inquiry Modal */}
      <StudioModals
        activeModal={activeModal}
        onClose={() => setActiveModal(null)}
      />
    </main>
  );
}
