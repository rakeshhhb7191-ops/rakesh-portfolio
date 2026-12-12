import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { STUDIO_PROFILE } from '../data/cases';
import { SocialItem, SocialTooltip } from './ui/social-media';
import { CrowdCanvas } from './ui/skiper39';

interface FollowPageProps {
  visible: boolean;
  scrollRef: React.RefObject<HTMLDivElement | null>;
  reducedMotion: boolean;
  transitionSource?: 'hire' | 'about' | 'clients' | 'work' | 'hero';
  onBackToAbout?: () => void;
  onOpenHireMe?: () => void;
}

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

export const FollowPage: React.FC<FollowPageProps> = ({
  visible,
  scrollRef,
  reducedMotion,
  transitionSource = 'about',
}) => {
  const { followProfile, contacts } = STUDIO_PROFILE;
  const [openPlatformId, setOpenPlatformId] = useState<'instagram' | 'youtube' | null>(null);

  const stageWrapRef = useRef<HTMLDivElement | null>(null);
  const accountsListRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!visible) {
      setOpenPlatformId(null);
    }
  }, [visible]);

  const activeAccounts = useMemo(() => {
    if (!openPlatformId) return [];
    return (
      followProfile.platforms.find((p) => p.id === openPlatformId)?.accounts ?? []
    );
  }, [followProfile.platforms, openPlatformId]);

  const socialItems: SocialItem[] = useMemo(
    () => [
      {
        id: 'instagram',
        ariaLabel: 'Instagram accounts',
        tooltip: 'Instagram',
        color: '#E1306C',
        preserveColor: true,
        svgUrl: '/assets/aistudio/vecteezy_instagram-logo-png-instagram-icon-transparent_18930415_19b50dec.png',
        imgClassName: 'w-11 h-11 sm:w-12 sm:h-12',
        onClick: () =>
          setOpenPlatformId((prev) => (prev === 'instagram' ? null : 'instagram')),
      },
      {
        id: 'youtube',
        ariaLabel: 'YouTube channels',
        tooltip: 'YouTube',
        color: '#FF0000',
        preserveColor: true,
        svgUrl: '/assets/aistudio/vecteezy_youtube-logo-png-youtube-icon-transparent_18930572_bf3e93d7.png',
        imgClassName: 'w-11 h-11 sm:w-12 sm:h-12',
        onClick: () =>
          setOpenPlatformId((prev) => (prev === 'youtube' ? null : 'youtube')),
      },
      {
        id: 'threads',
        ariaLabel: 'Threads @rakeshhh._.b',
        tooltip: 'Threads · @rakeshhh._.b',
        color: '#111111',
        href: 'https://www.threads.net/@rakeshhh._.b',
        icon: <ThreadsLogo />,
      },
      {
        id: 'gmail',
        ariaLabel: `Email ${contacts.email}`,
        tooltip: `Gmail · ${contacts.email}`,
        color: '#EA4335',
        preserveColor: true,
        svgUrl: '/assets/aistudio/vecteezy_gmail-png-icon_16716465_c4b4f7e3.png',
        imgClassName: 'w-10 h-10 sm:w-11 sm:h-11',
        href: `https://mail.google.com/mail/?view=cm&to=${encodeURIComponent(contacts.email)}`,
      },
    ],
    [contacts.email]
  );

  useEffect(() => {
    const wrap = stageWrapRef.current;
    const animItems = wrap
      ? (Array.from(wrap.querySelectorAll('[data-follow-anim]')) as HTMLElement[])
      : [];

    const cancelAll = () => {
      animItems.forEach((el) => {
        el.getAnimations().forEach((a) => a.cancel());
      });
    };

    if (!visible) {
      cancelAll();
      return;
    }

    if (reducedMotion) {
      cancelAll();
      animItems.forEach((el) => {
        el.style.opacity = '';
        el.style.transform = '';
      });
      return;
    }

    const fromAbout = transitionSource === 'about';
    animItems.forEach((el, idx) => {
      el.getAnimations().forEach((a) => a.cancel());
      el.animate(
        [
          {
            opacity: 0,
            transform: `translate3d(0px, ${fromAbout ? 22 : 14}px, 0)`,
          },
          { opacity: 1, transform: 'translate3d(0px, 0px, 0)' },
        ],
        {
          duration: 500,
          delay: 40 + idx * 55,
          fill: 'both',
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        }
      );
    });

    return cancelAll;
  }, [reducedMotion, transitionSource, visible]);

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

  return (
    <section
      ref={scrollRef}
      aria-label="Follow Rakesh B. on Social Media"
      aria-hidden={!visible}
      data-testid="follow-page"
      className={`follow-stage fixed inset-0 overflow-y-auto overscroll-contain touch-pan-y select-text text-white ${
        visible ? 'is-visible' : ''
      }`}
      style={{
        zIndex: 9,
        opacity: visible ? 1 : 0,
        pointerEvents: visible ? 'auto' : 'none',
        visibility: visible ? 'visible' : 'hidden',
        transition: reducedMotion
          ? 'none'
          : 'opacity 0.52s cubic-bezier(0.22, 1, 0.36, 1), visibility 0.52s ease',
        WebkitOverflowScrolling: 'touch',
      }}
    >
      {/* Animated OpenPeeps Crowd Layer Grounded at Bottom Edge */}
      <div
        aria-hidden="true"
        data-testid="follow-crowd-layer"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-0 h-[30vh] sm:h-[34vh] overflow-hidden opacity-35"
        style={{
          maskImage: 'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.45) 45%, black 85%)',
          WebkitMaskImage:
            'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.45) 45%, black 85%)',
        }}
      >
        <CrowdCanvas
          src="/assets/open-peeps-sheet.png"
          rows={15}
          cols={7}
          paused={!visible || reducedMotion}
          className="h-full w-full"
        />
      </div>

      <div
        ref={stageWrapRef}
        className="relative z-10 mx-auto flex min-h-full w-full max-w-[640px] flex-col items-center justify-center px-5 pb-16 pt-24 sm:px-8"
      >
        <p
          data-follow-anim="eyebrow"
          className="text-3xl sm:text-4xl text-[#f6d086] leading-none text-center"
          style={{ fontFamily: '"Sacramento", "Caveat Brush", cursive' }}
        >
          {followProfile.scriptEyebrow}
        </p>

        <h1
          data-follow-anim="headline"
          className="mt-1.5 text-5xl sm:text-6xl lg:text-[74px] font-normal tracking-tight text-white leading-[0.94] text-center"
          style={{ fontFamily: '"Anton", sans-serif', textWrap: 'balance' }}
        >
          {followProfile.headline}
        </h1>

        <div
          data-follow-anim="tooltip-dock"
          className="mt-8 pb-14 flex justify-center"
        >
          <SocialTooltip
            className="justify-center gap-5 sm:gap-6"
            items={socialItems}
            activeId={openPlatformId}
            itemTabIndex={visible ? 0 : -1}
          />
        </div>

        {/* Clean Unboxed Direct Links Revealed Only When Instagram or YouTube Is Clicked */}
        {openPlatformId && (
          <div
            ref={accountsListRef}
            data-testid="follow-accounts-panel"
            data-active-platform={openPlatformId}
            className="w-full max-w-[460px] flex flex-col divide-y divide-white/15"
          >
            {activeAccounts.map((account) => (
              <a
                key={account.id}
                href={account.url}
                target="_blank"
                rel="noopener noreferrer"
                tabIndex={visible ? 0 : -1}
                data-account-link={account.id}
                data-testid={`follow-account-${account.id}`}
                className="group flex items-center justify-between gap-4 py-3.5 px-2 transition-opacity duration-200 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-[#8cd0fa]"
              >
                <div className="min-w-0">
                  <span className="block text-base sm:text-lg font-bold tracking-tight text-white group-hover:text-[#f6d086] transition-colors truncate">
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
    </section>
  );
};
