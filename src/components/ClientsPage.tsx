import React, { useMemo, useRef, useState } from 'react';
import {
  Aperture,
  ArrowLeft,
  Clapperboard,
  Coffee,
  Compass,
  Film,
  Flame,
  Globe,
  Layers,
  Mountain,
  Palette,
} from 'lucide-react';
import { ClientBrandItem, STUDIO_PROFILE } from '../data/cases';
import { InfiniteMovingCards } from './ui/infinite-moving-cards';
import { InfiniteSlider } from './ui/infinite-slider';

interface ClientsPageProps {
  visible: boolean;
  sectionRef?: React.RefObject<HTMLElement | null>;
  onBackToWork: () => void;
}

const CLIENT_ICONS: Record<
  ClientBrandItem['iconKey'],
  React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>
> = {
  aperture: Aperture,
  clapperboard: Clapperboard,
  coffee: Coffee,
  compass: Compass,
  film: Film,
  flame: Flame,
  globe: Globe,
  layers: Layers,
  mountain: Mountain,
  palette: Palette,
};

const ClientLogoCard: React.FC<{ client: ClientBrandItem }> = ({ client }) => {
  const IconComp = CLIENT_ICONS[client.iconKey];
  const logoClassName =
    client.logoFormat === 'wide'
      ? 'mx-auto max-h-[46px] sm:max-h-[54px] w-full max-w-[168px] shrink-0 object-contain'
      : client.logoFormat === 'padded-square'
        ? 'mx-auto w-[144px] sm:w-[170px] h-auto shrink-0 object-contain'
        : 'mx-auto h-[48px] w-[48px] sm:h-[58px] sm:w-[58px] shrink-0 object-contain';

  const [imgFailed, setImgFailed] = useState(false);

  return (
    <article
      data-testid={`client-card-${client.id}`}
      className="group relative flex h-[64px] sm:h-[76px] md:h-[80px] w-[160px] min-[370px]:w-[180px] sm:w-[210px] xl:w-[230px] shrink-0 items-center justify-center gap-2.5 overflow-hidden rounded-sm border border-white/14 px-4 py-2.5 text-[#0a121f] opacity-95 transition-opacity duration-200 hover:opacity-100"
      style={{ backgroundColor: client.cardBg ?? 'rgba(255, 255, 255, 0.94)' }}
    >
      {client.logoImage && !imgFailed ? (
        <img
          src={client.logoImage}
          alt={`${client.name} logo`}
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() => setImgFailed(true)}
          className={logoClassName}
        />
      ) : (
        <>
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm border border-[#1b435e]/15 bg-[#eef6fc] text-[#1b435e]">
            <IconComp className="h-3.5 w-3.5" aria-hidden={true} />
          </span>
          <div className="min-w-0 flex-1">
            <h2
              className="text-[12.5px] font-semibold tracking-tight text-[#0a121f] leading-tight truncate"
              title={client.name}
            >
              {client.name}
            </h2>
          </div>
        </>
      )}
    </article>
  );
};

function getReviewInitials(name?: string): string {
  if (!name) return 'CL';
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((part) => /[A-Za-z]/.test(part));
  if (parts.length === 0) return 'CL';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const ClientsPage: React.FC<ClientsPageProps> = ({
  visible,
  sectionRef,
  onBackToWork,
}) => {
  const { clientsProfile } = STUDIO_PROFILE;
  const headerRef = useRef<HTMLDivElement | null>(null);
  const trackWrapRef = useRef<HTMLDivElement | null>(null);
  const reviewsWrapRef = useRef<HTMLDivElement | null>(null);
  const [failedAvatars, setFailedAvatars] = useState<Record<string, boolean>>({});

  const allBrands = useMemo(
    () =>
      [...clientsProfile.rowPrimary, ...clientsProfile.rowSecondary].filter((client) =>
        Boolean(client.logoImage)
      ),
    [clientsProfile.rowPrimary, clientsProfile.rowSecondary]
  );

  const sliderBrands = useMemo(() => {
    if (allBrands.length === 0) return [];
    const repeatCount = allBrands.length <= 4 ? 3 : allBrands.length < 8 ? 2 : 1;
    return Array.from({ length: repeatCount }, (_, cycle) =>
      allBrands.map((client) => ({ ...client, loopKey: `${cycle}-${client.id}` }))
    ).flat();
  }, [allBrands]);

  return (
    <section
      id="clients-section"
      ref={sectionRef}
      aria-label="In good company — brands and kind words"
      data-testid="clients-page"
      className="relative w-full overflow-x-hidden pb-12 pt-24 text-white sm:pt-28 lg:pb-16 lg:pt-28"
    >
      {/* Wider Top Row Header Aligned Cleanly Across Desktop */}
      <div className="mx-auto w-full max-w-[1440px] px-6 md:px-12">
        <div ref={headerRef} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-left">
          <h1
            className="text-[14px] sm:text-[15px] font-medium tracking-[0.02em] text-[#dff1fd]/85 lowercase"
            style={{ textWrap: 'balance' }}
          >
            {clientsProfile.headline}
          </h1>

          <button
            type="button"
            onClick={onBackToWork}
            tabIndex={visible ? 0 : -1}
            data-testid="clients-back-work"
            className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.1em] text-[#dff1fd]/75 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Back to Work
          </button>
        </div>
      </div>

      {/* Full-Bleed Brand Logo Marquee */}
      <div
        ref={trackWrapRef}
        data-testid="clients-slider-stage"
        className="marquee-edge-mask-logos mt-4 w-full overflow-hidden px-5 py-2 md:px-0"
      >
        <InfiniteSlider
          gap={18}
          duration={40}
          durationOnHover={86}
          paused={!visible}
          className="w-full py-0.5"
        >
          {sliderBrands.map((client) => (
            <ClientLogoCard key={client.loopKey} client={client} />
          ))}
        </InfiniteSlider>
      </div>

      {/* Reviews Section Header */}
      <div className="mx-auto mt-7 w-full max-w-[1440px] px-6 md:px-12 sm:mt-8">
        <p className="mb-3 text-[12px] font-normal tracking-[0.04em] text-[#a9cfe8]/75 lowercase">
          {clientsProfile.reviewsEyebrow}
        </p>
      </div>

      {/* Full-Bleed Client Reviews Stream */}
      <div
        ref={reviewsWrapRef}
        data-testid="clients-reviews-stage"
        className="w-full overflow-hidden px-5 md:px-0"
      >
        <InfiniteMovingCards
          items={clientsProfile.reviews}
          direction="left"
          speed="slow"
          pauseOnHover
          paused={!visible}
          gap={18}
          showGradientMask
          renderItem={(item) => {
            const starCount = Math.max(0, Math.min(5, Math.round(item.rating ?? 5)));
            return (
              <article className="flex w-[min(290px,78vw)] sm:w-[376px] xl:w-[416px] shrink-0 flex-col justify-between rounded-sm border border-white/12 bg-[#102d44]/85 px-4 py-3.5 text-[#eaf4fc] transition-colors duration-200 hover:border-white/22 hover:bg-[#133652]/95">
                <div>
                  <div
                    className="flex items-center gap-0.5 text-[10px] leading-none text-[#f6d086]/70"
                    aria-label={`${starCount} out of 5 stars`}
                  >
                    {Array.from({ length: starCount }, (_, idx) => (
                      <span key={`star-${idx}`} aria-hidden="true">
                        ★
                      </span>
                    ))}
                  </div>

                  {item.description && (
                    <p className="mt-2 text-[12.5px] leading-[1.52] text-[#dcecf8]/90">
                      &ldquo;{item.description}&rdquo;
                    </p>
                  )}
                </div>

                {(item.name || item.role) && (
                  <div className="mt-3 flex items-center gap-2 border-t border-white/10 pt-2.5">
                    {item.avatar && !failedAvatars[String(item.id ?? item.name ?? 'rev')] ? (
                      <img
                        src={item.avatar}
                        alt={item.name ?? 'Client avatar'}
                        referrerPolicy="no-referrer"
                        draggable={false}
                        onError={() => {
                          const key = String(item.id ?? item.name ?? 'rev');
                          setFailedAvatars((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
                        }}
                        className="h-5 w-5 shrink-0 rounded-full object-cover border border-white/15"
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/10 text-[9px] font-semibold tracking-wider text-[#d3ecfc]/85"
                      >
                        {getReviewInitials(item.name)}
                      </span>
                    )}
                    <div className="flex min-w-0 items-center gap-1.5 text-[11px]">
                      {item.name && (
                        <span className="truncate font-medium text-white/90">
                          {item.name}
                        </span>
                      )}
                      {item.name && item.role && (
                        <span aria-hidden="true" className="text-[#a9cfe8]/60">
                          ·
                        </span>
                      )}
                      {item.role && (
                        <span className="truncate text-[#a9cfe8]/70">
                          {item.role}
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </article>
            );
          }}
        />
      </div>
    </section>
  );
};
