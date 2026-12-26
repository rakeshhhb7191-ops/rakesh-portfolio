import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronDown,
  Mail,
  MessageCircle,
} from 'lucide-react';
import { INQUIRY_DELIVERABLES, STUDIO_PROFILE } from '../data/cases';
import {
  buildInquiryLinks,
  ProjectInquiryInput,
  validateProjectInquiry,
} from '../utils/portfolioMath';
import { useAboutToFollowScroll } from '../utils/useAboutToFollowScroll';
import { useIsNearViewport } from '../utils/useViewportActive';
import { SocialItem, SocialTooltip } from './ui/social-media';
import { CrowdCanvas } from './ui/skiper39';
import { LiquidMetalButton } from './ui/liquid-metal-button';

interface HireMePageProps {
  visible: boolean;
  scrollRef: React.RefObject<HTMLDivElement | null>;
  sectionRef?: React.RefObject<HTMLElement | null>;
  reducedMotion: boolean;
  overviewNonce?: number;
  briefNonce?: number;
  onBackToTop?: () => void;
}

const DEFAULT_PROJECT_GREETING =
  'Hi Rakesh, I found your portfolio and want to talk about a project.';

const ThreadsLogo: React.FC = () => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    className="w-[26px] h-[26px] sm:w-[28px] sm:h-[28px]"
    aria-hidden="true"
  >
    <path d="M12.186 24h-.007c-3.581-.024-6.334-1.205-8.184-3.509C2.35 18.44 1.5 15.586 1.472 12.01v-.017c.03-3.579.879-6.43 2.525-8.482C5.845 1.205 8.6.024 12.18 0h.014c2.746.02 5.043.725 6.826 2.098c1.677 1.29 2.858 3.13 3.509 5.467l-2.04.569c-1.104-3.96-3.898-5.984-8.304-6.015c-2.91.022-5.11.936-6.54 2.717C4.307 6.504 3.616 8.914 3.589 12c.027 3.086.718 5.496 2.057 7.164c1.43 1.783 3.631 2.698 6.54 2.717c2.623-.02 4.358-.631 5.8-2.045c1.647-1.613 1.618-3.593 1.09-4.798c-.31-.71-.873-1.3-1.634-1.75c-.192 1.352-.622 2.446-1.284 3.272c-.886 1.102-2.14 1.704-3.73 1.79-1.202.065-2.361-.218-3.259-.801c-1.063-.689-1.685-1.74-1.752-2.964c-.065-1.19.408-2.285 1.33-3.082c.88-.76 2.119-1.207 3.583-1.291a14 14 0 0 1 3.02.142c-.126-.742-.375-1.332-.75-1.757c-.513-.586-1.308-.883-2.359-.89h-.029c-.844 0-1.992.232-2.721 1.32l-1.757-1.18c.98-1.454 2.568-2.256 4.478-2.256h.044c3.194.02 5.097 1.975 5.287 5.388q.163.07.321.142c1.49.7 2.58 1.761 3.154 3.07c.797 1.82.871 4.79-1.548 7.158c-1.85 1.81-4.094 2.628-7.277 2.65Zm1.003-11.69q-.362 0-.739.021c-1.836.103-2.98.946-2.916 2.143c.067 1.256 1.452 1.839 2.784 1.767c1.224-.065 2.818-.543 3.086-3.71a10.5 10.5 0 0 0-2.215-.221" />
  </svg>
);

const WhatsAppLogo: React.FC = () => (
  <svg viewBox="0 0 32 32" className="w-8 h-8 sm:w-9 sm:h-9" aria-hidden="true">
    <path
      fill="#25D366"
      d="M16.01 3.2c-7.07 0-12.8 5.73-12.8 12.8 0 2.26.59 4.46 1.71 6.4L3.1 29l6.77-1.77a12.74 12.74 0 0 0 6.14 1.57h.01c7.06 0 12.79-5.73 12.79-12.8 0-3.42-1.33-6.64-3.75-9.05A12.72 12.72 0 0 0 16.01 3.2Z"
    />
    <path
      fill="#ffffff"
      fillRule="evenodd"
      clipRule="evenodd"
      d="M12.33 10.22c-.28-.63-.58-.64-.85-.65h-.72c-.25 0-.66.09-1 .47-.35.38-1.31 1.28-1.31 3.12 0 1.84 1.34 3.62 1.53 3.87.19.25 2.59 4.15 6.4 5.65 3.16 1.25 3.81 1 4.49.94.69-.06 2.22-.91 2.53-1.78.31-.88.31-1.63.22-1.79-.09-.15-.34-.25-.72-.44-.38-.19-2.22-1.09-2.56-1.22-.34-.13-.59-.19-.84.19-.25.38-.97 1.22-1.19 1.47-.22.25-.44.28-.81.09-.38-.19-1.58-.58-3.01-1.86-1.11-.99-1.86-2.22-2.08-2.59-.22-.38-.02-.58.16-.77.17-.17.38-.44.56-.66.19-.22.25-.38.38-.62.13-.25.06-.47-.03-.66-.09-.19-.82-2.02-1.15-2.75Z"
    />
  </svg>
);

export const HireMePage: React.FC<HireMePageProps> = ({
  visible,
  scrollRef,
  sectionRef,
  reducedMotion,
  overviewNonce = 0,
  briefNonce = 0,
  onBackToTop,
}) => {
  const { contacts, followProfile } = STUDIO_PROFILE;
  const stageWrapRef = useRef<HTMLDivElement | null>(null);
  const dividerLineRef = useRef<HTMLDivElement | null>(null);
  const auraRef = useRef<HTMLDivElement | null>(null);
  const bottomCrowdWrapRef = useRef<HTMLDivElement | null>(null);
  const accountsListRef = useRef<HTMLDivElement | null>(null);
  const scopeDropdownRef = useRef<HTMLDivElement | null>(null);

  const [showBriefForm, setShowBriefForm] = useState(false);
  const [scopeOpen, setScopeOpen] = useState(false);
  const [openPlatformId, setOpenPlatformId] = useState<'instagram' | 'youtube' | null>(null);
  const [form, setForm] = useState<ProjectInquiryInput>({
    name: '',
    email: '',
    scope: INQUIRY_DELIVERABLES[0],
    timeline: '',
    brief: '',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof ProjectInquiryInput, string>>>({});
  const [submittedChannel, setSubmittedChannel] = useState<'whatsapp' | 'gmail' | null>(null);
  const followActive = useIsNearViewport(sectionRef ?? stageWrapRef, visible, scrollRef);

  useEffect(() => {
    if (!visible) {
      setShowBriefForm(false);
      setScopeOpen(false);
      setOpenPlatformId(null);
      setSubmittedChannel(null);
    }
  }, [visible]);

  useEffect(() => {
    if (!scopeOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!scopeDropdownRef.current?.contains(event.target as Node)) {
        setScopeOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setScopeOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [scopeOpen]);

  useEffect(() => {
    if (overviewNonce > 0) {
      setShowBriefForm(false);
      setScopeOpen(false);
      setSubmittedChannel(null);
    }
  }, [overviewNonce]);

  useEffect(() => {
    if (briefNonce > 0) {
      setShowBriefForm(true);
    }
  }, [briefNonce]);

  const activeAccounts = useMemo(() => {
    if (!openPlatformId) return [];
    return followProfile.platforms.find((p) => p.id === openPlatformId)?.accounts ?? [];
  }, [followProfile.platforms, openPlatformId]);

  const socialItems: SocialItem[] = useMemo(
    () => [
      {
        id: 'instagram',
        ariaLabel: 'Instagram accounts',
        tooltip: 'Instagram',
        color: '#E1306C',
        preserveColor: true,
        svgUrl:
          '/assets/aistudio/vecteezy_instagram-logo-png-instagram-icon-transparent_18930415_19b50dec.png',
        imgClassName: 'w-9 h-9 min-[370px]:w-11 min-[370px]:h-11 sm:w-12 sm:h-12',
        onClick: () =>
          setOpenPlatformId((prev) => (prev === 'instagram' ? null : 'instagram')),
      },
      {
        id: 'youtube',
        ariaLabel: 'YouTube channels',
        tooltip: 'YouTube',
        color: '#FF0000',
        preserveColor: true,
        svgUrl:
          '/assets/aistudio/vecteezy_youtube-logo-png-youtube-icon-transparent_18930572_bf3e93d7.png',
        imgClassName: 'w-9 h-9 min-[370px]:w-11 min-[370px]:h-11 sm:w-12 sm:h-12',
        onClick: () =>
          setOpenPlatformId((prev) => (prev === 'youtube' ? null : 'youtube')),
      },
      {
        id: 'threads',
        ariaLabel: 'Threads @rakeshhh._.b',
        tooltip: 'Threads · @rakeshhh._.b',
        color: '#111111',
        href: 'https://www.threads.net/@rakeshhh._.b',
        imgClassName: 'w-6 h-6 min-[370px]:w-7 min-[370px]:h-7 sm:w-8 sm:h-8',
        icon: <ThreadsLogo />,
      },
      {
        id: 'whatsapp',
        ariaLabel: `WhatsApp ${contacts.whatsappDisplay}`,
        tooltip: `WhatsApp · ${contacts.whatsappDisplay}`,
        color: '#25D366',
        preserveColor: true,
        href: `https://wa.me/${contacts.whatsapp}?text=${encodeURIComponent(DEFAULT_PROJECT_GREETING)}`,
        imgClassName: 'w-7 h-7 min-[370px]:w-8 min-[370px]:h-8 sm:w-9 sm:h-9',
        icon: <WhatsAppLogo />,
      },
      {
        id: 'gmail',
        ariaLabel: `Email ${contacts.email}`,
        tooltip: `Gmail · ${contacts.email}`,
        color: '#EA4335',
        preserveColor: true,
        svgUrl: '/assets/aistudio/vecteezy_gmail-png-icon_16716465_c4b4f7e3.png',
        imgClassName: 'w-8 h-8 min-[370px]:w-10 min-[370px]:h-10 sm:w-11 sm:h-11',
        href: `https://mail.google.com/mail/?view=cm&to=${encodeURIComponent(
          contacts.email
        )}&su=${encodeURIComponent('Project Inquiry')}&body=${encodeURIComponent(
          DEFAULT_PROJECT_GREETING
        )}`,
      },
    ],
    [contacts.email, contacts.whatsapp, contacts.whatsappDisplay]
  );

  useEffect(() => {
    if (!visible || !openPlatformId || reducedMotion) return;
    const list = accountsListRef.current;
    if (!list) return;
    const links = Array.from(list.querySelectorAll('[data-account-link]')) as HTMLElement[];
    links.forEach((el, idx) => {
      el.getAnimations().forEach((a) => a.cancel());
      el.animate(
        [
          { opacity: 0, transform: 'translate3d(0px, 10px, 0)' },
          { opacity: 1, transform: 'translate3d(0px, 0px, 0)' },
        ],
        {
          duration: 280,
          delay: idx * 45,
          fill: 'both',
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        }
      );
    });

    return () => {
      links.forEach((el) => el.getAnimations().forEach((a) => a.cancel()));
    };
  }, [openPlatformId, reducedMotion, visible]);

  const getFollowLayerElements = (): (HTMLElement | null)[] => {
    const wrap = stageWrapRef.current;
    const animKeys = ['eyebrow', 'headline', 'intro', 'primary-cta', 'tooltip-dock'] as const;
    return [
      ...animKeys.map((key) => wrap?.querySelector(`[data-hire-anim="${key}"]`) as HTMLElement | null),
      bottomCrowdWrapRef.current,
    ];
  };

  useAboutToFollowScroll({
    enabled: visible,
    scrollRef,
    sectionRef,
    boundaryEdge: 'top',
    reducedMotion,
    forceSettled: showBriefForm,
    deps: [overviewNonce, briefNonce],
    onReset: () => {
      if (dividerLineRef.current) {
        dividerLineRef.current.style.opacity = '';
        dividerLineRef.current.style.transform = '';
      }
      if (auraRef.current) {
        auraRef.current.style.opacity = '';
        auraRef.current.style.transform = '';
      }
      getFollowLayerElements().forEach((el) => {
        if (!el) return;
        el.style.opacity = '';
        el.style.transform = '';
        el.style.willChange = '';
      });
    },
    onUpdate: (state) => {
      if (dividerLineRef.current) {
        dividerLineRef.current.style.opacity = String(state.dividerOpacity);
        dividerLineRef.current.style.transform = `scaleX(${state.dividerScaleX})`;
      }
      if (auraRef.current) {
        auraRef.current.style.opacity = String(state.auraOpacity);
        auraRef.current.style.transform = `scale(${state.auraScale})`;
      }
      getFollowLayerElements().forEach((el, idx) => {
        if (!el) return;
        const layer = state.layers[idx];
        if (!layer || layer.opacity >= 0.999) {
          el.style.opacity = '';
          el.style.transform = '';
          el.style.willChange = '';
        } else {
          el.style.willChange = 'transform, opacity';
          el.style.opacity = String(layer.opacity);
          el.style.transform = `translate3d(0px, ${layer.translateY}px, 0) scale(${layer.scale})`;
        }
      });
    },
  });

  const { gmailUrl, mailtoUrl, whatsappUrl } = buildInquiryLinks(form, {
    email: contacts.email,
    whatsapp: contacts.whatsapp,
    greeting: DEFAULT_PROJECT_GREETING,
  });

  const validateAndFocusErrors = (): boolean => {
    const res = validateProjectInquiry(form);
    if (!res.valid) {
      setErrors(res.errors);
      if (res.errors.name) {
        document.getElementById('hire-name')?.focus();
      } else if (res.errors.email) {
        document.getElementById('hire-email')?.focus();
      } else if (res.errors.brief) {
        document.getElementById('hire-brief')?.focus();
      }
      return false;
    }
    setErrors({});
    return true;
  };

  const handleChannelSend = (channel: 'whatsapp' | 'gmail') => {
    if (!validateAndFocusErrors()) return;

    const targetUrl = channel === 'gmail' ? gmailUrl : whatsappUrl;
    try {
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
    } catch {
      if (channel === 'gmail') {
        window.location.href = mailtoUrl;
      }
    }
    setSubmittedChannel(channel);
  };

  const resetForm = () => {
    setSubmittedChannel(null);
    setForm({
      name: '',
      email: '',
      scope: INQUIRY_DELIVERABLES[0],
      timeline: '',
      brief: '',
    });
    setErrors({});
  };

  return (
    <section
      id="follow-section"
      ref={sectionRef}
      aria-label="Follow and Hire Rakesh B."
      data-testid="hire-page"
      className="relative w-full overflow-x-hidden text-white"
    >
      {/* Scroll-driven Horizon Divider & Warm Ambient Light Bridge from About -> Follow */}
      <div
        aria-hidden="true"
        className="pointer-events-none mx-auto flex w-full max-w-[1180px] justify-center px-5 sm:px-10 lg:px-12"
      >
        <div
          ref={dividerLineRef}
          data-follow-divider="true"
          className="h-px w-full origin-center bg-gradient-to-r from-transparent via-[#f6d086]/65 to-transparent"
        />
      </div>
      <div
        ref={auraRef}
        aria-hidden="true"
        data-follow-aura="true"
        className="pointer-events-none absolute inset-x-0 top-0 mx-auto h-[340px] max-w-[880px] rounded-full"
        style={{
          background:
            'radial-gradient(ellipse 68% 60% at 50% 24%, rgba(246, 208, 134, 0.14) 0%, rgba(140, 208, 250, 0.08) 44%, rgba(12, 34, 54, 0) 78%)',
          filter: 'blur(28px)',
        }}
      />

      <div
        ref={stageWrapRef}
        className="relative z-10 flex w-full flex-col items-center"
      >
        <div className="mx-auto flex w-full max-w-[1040px] flex-col items-center px-5 pt-20 pb-6 sm:px-10 sm:pt-24">
        {!showBriefForm ? (
          <div className="flex w-full max-w-[820px] flex-col items-center text-center">
            <p
              data-hire-anim="eyebrow"
              className="text-3xl sm:text-4xl text-[#f6d086] leading-none"
              style={{ fontFamily: '"Sacramento", "Caveat Brush", cursive' }}
            >
              Available for commissions
            </p>

            <h1
              data-hire-anim="headline"
              className="mt-2 text-5xl sm:text-7xl lg:text-[78px] font-normal tracking-tight text-white leading-[0.94]"
              style={{ fontFamily: '"Anton", sans-serif', textWrap: 'balance' }}
            >
              LET&rsquo;S BUILD YOUR
              <br />
              NEXT VISUAL STORY.
            </h1>

            <p
              data-hire-anim="intro"
              className="mt-4 max-w-[58ch] text-[15px] sm:text-[16px] leading-[1.68] text-[#eef7fe]/90"
              style={{ textWrap: 'balance' }}
            >
              Filmmaking, FPV aerials, 3D explainers, visual design, and web experiences. Share what
              you&rsquo;re planning and I&rsquo;ll reply with ideas and a quote.
            </p>

            {/* Primary Project Inquiry CTA */}
            <div data-hire-anim="primary-cta" className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <LiquidMetalButton
                label="HIRE ME"
                onClick={() => setShowBriefForm(true)}
                tabIndex={visible ? 0 : -1}
                testId="hire-start-project"
                paused={!followActive}
              />
            </div>

            {/* Interactive Brand SocialTooltip Dock (Instagram, YouTube, Threads, WhatsApp, Gmail) */}
            <div data-hire-anim="tooltip-dock" className="mt-7 pb-3 flex flex-col items-center">
              <SocialTooltip
                className="justify-center gap-2.5 min-[370px]:gap-4 sm:gap-6"
                items={socialItems}
                activeId={openPlatformId}
                itemTabIndex={visible ? 0 : -1}
              />
            </div>

            {/* Clean Unboxed Direct Links Revealed When Instagram or YouTube Is Clicked */}
            {openPlatformId && (
              <div
                ref={accountsListRef}
                data-testid="hire-accounts-panel"
                data-active-platform={openPlatformId}
                className="mt-4 w-full max-w-[460px] flex flex-col divide-y divide-white/15 border-y border-white/16 bg-[#0e2233]/48 backdrop-blur-xs text-left"
              >
                {activeAccounts.map((account) => (
                  <a
                    key={account.id}
                    href={account.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    tabIndex={visible ? 0 : -1}
                    data-account-link={account.id}
                    data-testid={`hire-account-${account.id}`}
                    className="group flex items-center justify-between gap-4 py-3 px-4 transition-colors duration-150 hover:bg-white/[0.06] focus-visible:outline-2 focus-visible:outline-[#8cd0fa]"
                  >
                    <div className="min-w-0">
                      <span className="block text-sm sm:text-base font-bold tracking-tight text-white group-hover:text-[#f6d086] transition-colors truncate">
                        {account.title}
                      </span>
                      <span className="block text-xs text-[#dff1fd]/75 truncate">
                        {account.role}
                      </span>
                    </div>

                    <ArrowUpRight
                      className="w-4 h-4 shrink-0 text-white/65 group-hover:text-[#f6d086] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      aria-hidden="true"
                    />
                  </a>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* Punched White Studio Inquiry Ticket Revealed When "Start a project" Is Clicked */
          <div data-hire-anim="ticket-form" className="w-full max-w-[620px]">
            <div className="mb-3 flex flex-col items-start min-[440px]:flex-row min-[440px]:flex-wrap min-[440px]:items-center min-[440px]:justify-between gap-x-4 gap-y-1">
              <button
                type="button"
                onClick={() => {
                  setShowBriefForm(false);
                  setSubmittedChannel(null);
                }}
                tabIndex={visible ? 0 : -1}
                data-testid="hire-back-overview"
                className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#eef7fe]/90 hover:text-[#f6d086] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                Back to channels
              </button>

              <span className="min-w-0 max-w-full break-all sm:break-normal text-[11px] font-medium tracking-[0.06em] sm:tracking-[0.1em] uppercase text-[#dff1fd]/78">
                {contacts.email}
              </span>
            </div>

            <div className="relative w-full bg-white text-[#0a121f] rounded-[3px] shadow-[0_24px_56px_rgba(2,12,32,0.34)] px-5 py-6 sm:px-9 sm:py-8">
              <span
                aria-hidden="true"
                className="absolute left-3 top-3 h-3.5 w-3.5 rounded-full bg-[#2b6085] shadow-[inset_0_1.5px_2px_rgba(10,28,44,0.36)]"
              />
              <span
                aria-hidden="true"
                className="absolute right-3 top-3 h-3.5 w-3.5 rounded-full bg-[#2b6085] shadow-[inset_0_1.5px_2px_rgba(10,28,44,0.36)]"
              />
              <span
                aria-hidden="true"
                className="absolute left-3 bottom-3 h-3.5 w-3.5 rounded-full bg-[#2b6085] shadow-[inset_0_1.5px_2px_rgba(10,28,44,0.36)]"
              />
              <span
                aria-hidden="true"
                className="absolute right-3 bottom-3 h-3.5 w-3.5 rounded-full bg-[#2b6085] shadow-[inset_0_1.5px_2px_rgba(10,28,44,0.36)]"
              />

              {submittedChannel ? (
                <div className="py-8 text-center" data-testid="hire-success">
                  <div className="mx-auto w-12 h-12 rounded-full bg-[#e3f2fc] text-[#1b4b6e] flex items-center justify-center">
                    <Check className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <h2
                    className="mt-4 text-3xl font-normal tracking-tight text-[#0a121f]"
                    style={{ fontFamily: '"Anton", sans-serif' }}
                  >
                    BRIEF READY
                  </h2>
                  <p className="mt-2 text-sm text-neutral-600 max-w-sm mx-auto leading-relaxed">
                    Thank you, <span className="font-semibold text-[#0a121f]">{form.name.trim()}</span>.
                    Your {form.scope.toLowerCase()} brief is ready in{' '}
                    <span className="font-semibold text-[#0a121f]">
                      {submittedChannel === 'whatsapp' ? 'WhatsApp' : 'Gmail'}
                    </span>
                    .
                  </p>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    <a
                      href={submittedChannel === 'whatsapp' ? whatsappUrl : gmailUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      tabIndex={visible ? 0 : -1}
                      data-testid="hire-open-again"
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#1b4b6e] text-white hover:bg-[#2b6b94] transition-colors whitespace-nowrap shrink-0"
                    >
                      Open {submittedChannel === 'whatsapp' ? 'WhatsApp' : 'Gmail'} again
                    </a>
                    {submittedChannel === 'gmail' && (
                      <a
                        href={mailtoUrl}
                        tabIndex={visible ? 0 : -1}
                        data-testid="hire-send-mailto"
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold border border-[#1b4b6e]/35 bg-[#f4f8fb] text-[#0a121f] hover:border-[#1b4b6e] hover:bg-[#e8f2f9] transition-colors whitespace-nowrap shrink-0"
                      >
                        <Mail className="w-4 h-4 text-[#1b4b6e]" aria-hidden="true" />
                        Use Mail app
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={resetForm}
                      tabIndex={visible ? 0 : -1}
                      className="px-5 py-2.5 text-sm font-semibold border border-[#1b4b6e]/25 text-[#1b4b6e] hover:bg-[#eef6fc] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Send another brief
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={(e) => e.preventDefault()} className="pt-1" noValidate>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b-[1.5px] border-dotted border-neutral-300 pb-3">
                    <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#295b7d]">
                      Project Inquiry Brief
                    </span>
                    <span className="text-[11px] font-semibold text-neutral-500 whitespace-nowrap">
                      Reply within 24h
                    </span>
                  </div>

                  <div className="mt-5 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="hire-name"
                          className="block text-xs font-bold uppercase tracking-wider text-neutral-600"
                        >
                          Your Name
                        </label>
                        <input
                          id="hire-name"
                          type="text"
                          required
                          aria-required="true"
                          aria-invalid={Boolean(errors.name)}
                          tabIndex={visible ? 0 : -1}
                          value={form.name}
                          onChange={(e) => {
                            const val = e.target.value;
                            setForm((f) => ({ ...f, name: val }));
                            if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                          }}
                          placeholder="Alex Rivera"
                          className={`mt-1.5 w-full px-3 py-2 text-sm bg-[#f7fafc] border focus:bg-white focus:outline-none transition-colors ${
                            errors.name
                              ? 'border-red-600 focus:border-red-700'
                              : 'border-neutral-300 focus:border-[#1b4b6e]'
                          }`}
                        />
                        {errors.name && (
                          <p role="alert" className="mt-1 text-xs text-red-700 font-medium">
                            {errors.name}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="hire-email"
                          className="block text-xs font-bold uppercase tracking-wider text-neutral-600"
                        >
                          Email
                        </label>
                        <input
                          id="hire-email"
                          type="email"
                          required
                          aria-required="true"
                          aria-invalid={Boolean(errors.email)}
                          tabIndex={visible ? 0 : -1}
                          value={form.email}
                          onChange={(e) => {
                            const val = e.target.value;
                            setForm((f) => ({ ...f, email: val }));
                            if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                          }}
                          placeholder="alex@brand.com"
                          className={`mt-1.5 w-full px-3 py-2 text-sm bg-[#f7fafc] border focus:bg-white focus:outline-none transition-colors ${
                            errors.email
                              ? 'border-red-600 focus:border-red-700'
                              : 'border-neutral-300 focus:border-[#1b4b6e]'
                          }`}
                        />
                        {errors.email && (
                          <p role="alert" className="mt-1 text-xs text-red-700 font-medium">
                            {errors.email}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <span
                          id="hire-scope-label"
                          className="block text-xs font-bold uppercase tracking-wider text-neutral-600"
                        >
                          Deliverable
                        </span>
                        <div ref={scopeDropdownRef} className="relative mt-1.5">
                          <button
                            id="hire-scope"
                            type="button"
                            role="combobox"
                            aria-haspopup="listbox"
                            aria-expanded={scopeOpen}
                            aria-controls="hire-scope-listbox"
                            aria-labelledby="hire-scope-label hire-scope"
                            tabIndex={visible ? 0 : -1}
                            onClick={() => setScopeOpen((prev) => !prev)}
                            onKeyDown={(e) => {
                              const idx = INQUIRY_DELIVERABLES.indexOf(form.scope);
                              if (e.key === 'ArrowDown') {
                                e.preventDefault();
                                const next =
                                  INQUIRY_DELIVERABLES[(idx + 1) % INQUIRY_DELIVERABLES.length];
                                setForm((f) => ({ ...f, scope: next }));
                              } else if (e.key === 'ArrowUp') {
                                e.preventDefault();
                                const prev =
                                  INQUIRY_DELIVERABLES[
                                    (idx - 1 + INQUIRY_DELIVERABLES.length) %
                                      INQUIRY_DELIVERABLES.length
                                  ];
                                setForm((f) => ({ ...f, scope: prev }));
                              }
                            }}
                            className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[13px] sm:text-sm font-medium text-[#0a121f] bg-[#f7fafc] border border-neutral-300 focus:border-[#1b4b6e] focus:bg-white focus:outline-none transition-colors cursor-pointer"
                          >
                            <span className="truncate">{form.scope}</span>
                            <ChevronDown
                              aria-hidden="true"
                              className={`h-4 w-4 shrink-0 text-neutral-500 transition-transform duration-200 ${
                                scopeOpen ? 'rotate-180' : ''
                              }`}
                            />
                          </button>

                          {scopeOpen && (
                            <ul
                              id="hire-scope-listbox"
                              role="listbox"
                              aria-labelledby="hire-scope-label"
                              className="absolute left-0 right-0 z-30 mt-1 max-h-56 overflow-y-auto border border-neutral-300 bg-white py-1 shadow-[0_12px_28px_rgba(10,18,31,0.16)]"
                            >
                              {INQUIRY_DELIVERABLES.map((item) => {
                                const selected = form.scope === item;
                                return (
                                  <li
                                    key={item}
                                    role="option"
                                    aria-selected={selected}
                                    onClick={() => {
                                      setForm((f) => ({ ...f, scope: item }));
                                      setScopeOpen(false);
                                    }}
                                    className={`flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-[13px] sm:text-sm transition-colors ${
                                      selected
                                        ? 'bg-[#e8f2f9] font-semibold text-[#1b4b6e]'
                                        : 'text-[#0a121f] hover:bg-[#f4f8fb]'
                                    }`}
                                  >
                                    <span className="truncate">{item}</span>
                                    {selected && (
                                      <Check
                                        className="h-3.5 w-3.5 shrink-0 text-[#1b4b6e]"
                                        aria-hidden="true"
                                      />
                                    )}
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="hire-timeline"
                          className="block text-xs font-bold uppercase tracking-wider text-neutral-600"
                        >
                          Timeline
                        </label>
                        <input
                          id="hire-timeline"
                          type="text"
                          tabIndex={visible ? 0 : -1}
                          value={form.timeline}
                          onChange={(e) => setForm((f) => ({ ...f, timeline: e.target.value }))}
                          placeholder="e.g. 2 weeks, next month, flexible..."
                          className="mt-1.5 w-full px-3 py-2 text-sm bg-[#f7fafc] border border-neutral-300 focus:border-[#1b4b6e] focus:bg-white focus:outline-none transition-colors"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="hire-brief"
                        className="block text-xs font-bold uppercase tracking-wider text-neutral-600"
                      >
                        Project Brief
                      </label>
                      <textarea
                        id="hire-brief"
                        rows={3}
                        required
                        aria-required="true"
                        aria-invalid={Boolean(errors.brief)}
                        tabIndex={visible ? 0 : -1}
                        value={form.brief}
                        onChange={(e) => {
                          const val = e.target.value;
                          setForm((f) => ({ ...f, brief: val }));
                          if (errors.brief) setErrors((prev) => ({ ...prev, brief: undefined }));
                        }}
                        placeholder="Share goals, visual references, or launch dates..."
                        className={`mt-1.5 w-full px-3 py-2 text-sm bg-[#f7fafc] border focus:bg-white focus:outline-none resize-none transition-colors ${
                          errors.brief
                            ? 'border-red-600 focus:border-red-700'
                            : 'border-neutral-300 focus:border-[#1b4b6e]'
                        }`}
                      />
                      {errors.brief && (
                        <p role="alert" className="mt-1 text-xs text-red-700 font-medium">
                          {errors.brief}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Two Clean Direct Inquiry Channels: WhatsApp & Gmail */}
                  <div className="mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-end gap-2.5 border-t-[1.5px] border-dotted border-neutral-300 pt-5">
                    <button
                      type="button"
                      tabIndex={visible ? 0 : -1}
                      data-testid="hire-send-whatsapp"
                      onClick={() => handleChannelSend('whatsapp')}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold border border-[#1b4b6e]/35 bg-[#f4f8fb] text-[#0a121f] hover:border-[#1b4b6e] hover:bg-[#e8f2f9] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <MessageCircle className="w-4 h-4 text-[#165e4b]" aria-hidden="true" />
                      Send via WhatsApp
                    </button>

                    <button
                      type="button"
                      tabIndex={visible ? 0 : -1}
                      data-testid="hire-send-gmail"
                      onClick={() => handleChannelSend('gmail')}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#1b4b6e] text-white hover:bg-[#2b6b94] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Mail className="w-4 h-4" aria-hidden="true" />
                      Send via Gmail
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}
        </div>

        {/* Bottom Section: Expanded Animated Walking People (mobile gets a soft foggy bottom dissolve; desktop stays crisp) */}
        <div ref={bottomCrowdWrapRef} className="mt-4 w-full flex flex-col">
          <div
            aria-hidden="true"
            data-testid="follow-crowd-layer"
            className="follow-crowd-layer pointer-events-none relative w-full h-[215px] sm:h-[265px] overflow-hidden"
          >
            <CrowdCanvas
              src="/assets/open-peeps-sheet.png"
              rows={15}
              cols={7}
              paused={!followActive || reducedMotion}
              className="h-full w-full"
            />
            <div className="follow-crowd-fog" />
          </div>

          <footer
            data-testid="hire-footer"
            className="mx-auto w-full max-w-[1040px] px-5 sm:px-10 border-t border-white/10 md:border-white/16 pt-5 pb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[12px] sm:text-[12.5px] font-medium tracking-[0.02em] text-[#eef7fe]/82"
          >
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 leading-relaxed">
              <span className="whitespace-nowrap">&copy; 2026 Rakesh B.</span>
              <span aria-hidden="true" className="text-white/40">
                &middot;
              </span>
              <a
                href={`https://wa.me/${contacts.whatsapp}?text=${encodeURIComponent(DEFAULT_PROJECT_GREETING)}`}
                target="_blank"
                rel="noopener noreferrer"
                tabIndex={visible ? 0 : -1}
                className="whitespace-nowrap hover:text-white transition-colors"
              >
                WhatsApp +91 89517 47191
              </a>
              <span aria-hidden="true" className="text-white/40">
                &middot;
              </span>
              <a
                href={`https://mail.google.com/mail/?view=cm&to=${encodeURIComponent(
                  contacts.email
                )}&su=${encodeURIComponent('Project Inquiry')}&body=${encodeURIComponent(
                  DEFAULT_PROJECT_GREETING
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                tabIndex={visible ? 0 : -1}
                className="whitespace-nowrap hover:text-white transition-colors"
              >
                {contacts.email}
              </a>
            </p>

            {onBackToTop && (
              <button
                type="button"
                tabIndex={visible ? 0 : -1}
                data-testid="hire-back-to-top"
                onClick={() => {
                  scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
                  onBackToTop();
                }}
                className="underline underline-offset-4 decoration-white/45 hover:text-white hover:decoration-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Back to top &uarr;
              </button>
            )}
          </footer>
        </div>
      </div>
    </section>
  );
};
