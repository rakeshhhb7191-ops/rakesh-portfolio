import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Aperture,
  ArrowLeft,
  Check,
  Clapperboard,
  Coffee,
  Compass,
  Film,
  Flame,
  Globe,
  Layers,
  Mail,
  MessageSquarePlus,
  Mountain,
  Palette,
  Pencil,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { ClientBrandItem, STUDIO_PROFILE } from '../data/cases';
import {
  buildClientReviewRecord,
  buildReviewGmailUrl,
  LiveClientReviewItem,
  MAX_LIVE_REVIEW_LENGTH,
  parseStoredLiveReviews,
  validateClientReview,
} from '../utils/portfolioMath';
import { useIsNearViewport } from '../utils/useViewportActive';
import { InfiniteMovingCardItem, InfiniteMovingCards } from './ui/infinite-moving-cards';
import { InfiniteSlider } from './ui/infinite-slider';

interface ClientsPageProps {
  visible: boolean;
  scrollRef?: React.RefObject<HTMLDivElement | null>;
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
  const isCrestWithText =
    client.logoFormat === 'crest-with-text' &&
    Boolean(client.logoTitle || client.logoWordmarkImage);

  const logoClassName =
    client.logoFormat === 'wide'
      ? 'mx-auto max-h-[46px] sm:max-h-[54px] w-full max-w-[168px] shrink-0 object-contain'
      : client.logoFormat === 'padded-square'
        ? 'mx-auto w-[144px] sm:w-[170px] h-auto shrink-0 object-contain'
        : isCrestWithText
          ? 'h-[52px] w-auto max-w-[56px] sm:h-[62px] sm:max-w-[64px] md:h-[68px] md:max-w-[70px] shrink-0 object-contain'
          : 'mx-auto h-[52px] w-[52px] sm:h-[64px] sm:w-[64px] shrink-0 object-contain';

  const [imgFailed, setImgFailed] = useState(false);
  const [wordmarkFailed, setWordmarkFailed] = useState(false);

  return (
    <article
      data-testid={`client-card-${client.id}`}
      className="group relative flex h-[64px] sm:h-[76px] md:h-[80px] w-[174px] min-[370px]:w-[192px] sm:w-[224px] xl:w-[250px] shrink-0 items-center justify-center gap-2.5 overflow-hidden rounded-sm border border-white/14 px-3.5 py-1.5 sm:py-2 text-[#0a121f] opacity-95 transition-opacity duration-200 hover:opacity-100"
      style={{ backgroundColor: client.cardBg ?? 'rgba(255, 255, 255, 0.94)' }}
    >
      {client.logoImage && !imgFailed ? (
        isCrestWithText ? (
          <div className="flex w-full items-center justify-center gap-2.5">
            <img
              src={client.logoImage}
              alt={`${client.name} logo`}
              referrerPolicy="no-referrer"
              draggable={false}
              onError={() => setImgFailed(true)}
              className={logoClassName}
            />
            <div className="min-w-0 text-left">
              {client.logoWordmarkImage && !wordmarkFailed ? (
                <>
                  <img
                    src={client.logoWordmarkImage}
                    alt=""
                    aria-hidden={true}
                    referrerPolicy="no-referrer"
                    draggable={false}
                    onError={() => setWordmarkFailed(true)}
                    className="h-[15px] w-auto max-w-[104px] sm:h-[18px] sm:max-w-[126px] md:h-[20px] md:max-w-[144px] shrink-0 object-contain object-left"
                  />
                  {client.logoTitle && <span className="sr-only">{client.logoTitle}</span>}
                </>
              ) : (
                <div
                  className="text-[17px] sm:text-[20px] md:text-[21px] font-black tracking-[0.06em] leading-none"
                  style={{ color: client.logoTitleColor ?? '#7b1c17' }}
                >
                  {client.logoTitle}
                </div>
              )}
              {client.logoSubtitle && (
                <div className="mt-1 text-[9.5px] sm:text-[10.5px] md:text-[11px] font-semibold tracking-[0.01em] leading-tight text-[#2b2623]">
                  {client.logoSubtitle}
                </div>
              )}
            </div>
          </div>
        ) : (
          <img
            src={client.logoImage}
            alt={`${client.name} logo`}
            referrerPolicy="no-referrer"
            draggable={false}
            onError={() => setImgFailed(true)}
            className={logoClassName}
          />
        )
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
  scrollRef,
  sectionRef,
  onBackToWork,
}) => {
  const { clientsProfile, contacts } = STUDIO_PROFILE;
  const headerRef = useRef<HTMLDivElement | null>(null);
  const trackWrapRef = useRef<HTMLDivElement | null>(null);
  const reviewsWrapRef = useRef<HTMLDivElement | null>(null);
  const brandsInView = useIsNearViewport(trackWrapRef, visible, scrollRef);
  const reviewsInView = useIsNearViewport(reviewsWrapRef, visible, scrollRef);
  const [failedAvatars, setFailedAvatars] = useState<Record<string, boolean>>({});
  const STORAGE_KEY = 'rakesh_portfolio_live_reviews_v1';

  const [liveReviews, setLiveReviews] = useState<LiveClientReviewItem[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      return parseStoredLiveReviews(window.localStorage.getItem(STORAGE_KEY));
    } catch {
      return [];
    }
  });
  const [showReviewComposer, setShowReviewComposer] = useState(false);
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null);
  const [justPostedReview, setJustPostedReview] = useState<LiveClientReviewItem | null>(null);
  const [reviewDeletedNotice, setReviewDeletedNotice] = useState(false);
  const [reviewName, setReviewName] = useState('');
  const [reviewRole, setReviewRole] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewErrors, setReviewErrors] = useState<{ name?: string; comment?: string }>({});

  useEffect(() => {
    if (!visible) {
      setShowReviewComposer(false);
      setEditingReviewId(null);
      setJustPostedReview(null);
      setReviewDeletedNotice(false);
      setReviewErrors({});
    }
  }, [visible]);

  const persistLiveReviews = (items: LiveClientReviewItem[]) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota/privacy-mode blocks silently
    }
  };

  const resetComposerFields = () => {
    setEditingReviewId(null);
    setReviewName('');
    setReviewRole('');
    setReviewRating(5);
    setReviewComment('');
    setReviewErrors({});
  };

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateClientReview({
      name: reviewName,
      role: reviewRole,
      rating: reviewRating,
      comment: reviewComment,
    });
    if (!validation.valid) {
      setReviewErrors(validation.errors);
      if (validation.errors.name) {
        document.getElementById('live-review-name')?.focus();
      } else if (validation.errors.comment) {
        document.getElementById('live-review-comment')?.focus();
      }
      return;
    }

    const record = buildClientReviewRecord({
      name: reviewName,
      role: reviewRole,
      rating: reviewRating,
      comment: reviewComment,
    });
    const finalRecord = editingReviewId ? { ...record, id: editingReviewId } : record;
    const nextLiveReviews = editingReviewId
      ? liveReviews.map((item) => (item.id === editingReviewId ? finalRecord : item))
      : [finalRecord, ...liveReviews];
    setLiveReviews(nextLiveReviews);
    persistLiveReviews(nextLiveReviews);
    setJustPostedReview(finalRecord);
    setReviewDeletedNotice(false);
    setShowReviewComposer(false);
    resetComposerFields();
  };

  const handleStartEditLiveReview = (review: LiveClientReviewItem) => {
    setEditingReviewId(review.id);
    setReviewName(review.name);
    setReviewRole(review.role);
    setReviewRating(review.rating);
    setReviewComment(review.description);
    setReviewErrors({});
    setJustPostedReview(null);
    setReviewDeletedNotice(false);
    setShowReviewComposer(true);
  };

  const handleRemoveLiveReview = (reviewId: string) => {
    const nextLiveReviews = liveReviews.filter((r) => r.id !== reviewId);
    setLiveReviews(nextLiveReviews);
    persistLiveReviews(nextLiveReviews);
    if (justPostedReview?.id === reviewId) {
      setJustPostedReview(null);
    }
    if (editingReviewId === reviewId) {
      resetComposerFields();
    }
    setReviewDeletedNotice(true);
  };

  const handleClearLiveReviews = () => {
    setLiveReviews([]);
    persistLiveReviews([]);
    setJustPostedReview(null);
    resetComposerFields();
    setReviewDeletedNotice(true);
  };

  const allReviews = useMemo<InfiniteMovingCardItem[]>(
    () => [...liveReviews, ...clientsProfile.reviews],
    [clientsProfile.reviews, liveReviews]
  );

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
      aria-label="Worked with — brands and client reviews"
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
          duration={42}
          durationOnHover={86}
          paused={!brandsInView}
          className="w-full py-0.5"
        >
          {sliderBrands.map((client) => (
            <ClientLogoCard key={client.loopKey} client={client} />
          ))}
        </InfiniteSlider>
      </div>

      {/* Reviews Section Header & Live Review Toggle */}
      <div className="mx-auto mt-7 w-full max-w-[1440px] px-6 md:px-12 sm:mt-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="text-[12px] font-normal tracking-[0.04em] text-[#a9cfe8]/75 lowercase">
            {clientsProfile.reviewsEyebrow}
          </p>

          <div className="flex flex-wrap items-center gap-2">
            {liveReviews.length > 0 && (
              <button
                type="button"
                tabIndex={visible ? 0 : -1}
                data-testid="header-delete-live-reviews"
                onClick={handleClearLiveReviews}
                className="inline-flex items-center gap-1.5 rounded-full border border-red-300/35 bg-red-500/14 px-3 py-1 text-[11px] font-medium tracking-[0.06em] uppercase text-red-100 hover:border-red-300/70 hover:bg-red-500/28 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Trash2 className="h-3 w-3 text-red-200" aria-hidden="true" />
                {liveReviews.length === 1 ? 'Delete review' : `Delete all (${liveReviews.length})`}
              </button>
            )}

            <button
              type="button"
              tabIndex={visible ? 0 : -1}
              data-testid="toggle-review-composer"
              aria-expanded={showReviewComposer}
              onClick={() => {
                setJustPostedReview(null);
                setReviewDeletedNotice(false);
                if (showReviewComposer) {
                  resetComposerFields();
                  setShowReviewComposer(false);
                } else {
                  setReviewErrors({});
                  setShowReviewComposer(true);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/18 bg-white/[0.06] px-3 py-1 text-[11px] font-medium tracking-[0.06em] uppercase text-[#eef7fe] hover:border-[#f6d086]/65 hover:bg-white/[0.11] hover:text-[#f6d086] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {showReviewComposer ? (
                <>
                  <X className="h-3 w-3" aria-hidden="true" />
                  Close
                </>
              ) : (
                <>
                  <MessageSquarePlus className="h-3 w-3 text-[#f6d086]" aria-hidden="true" />
                  Leave a review
                </>
              )}
            </button>
          </div>
        </div>

        {/* Inline Live Review Composer */}
        {showReviewComposer && (
          <div className="mb-5 rounded-sm border border-white/18 bg-[#0e263a]/90 p-4 sm:p-5 text-[#eaf4fc] shadow-[0_18px_40px_rgba(2,12,28,0.28)]">
          <form
            onSubmit={handleReviewSubmit}
            noValidate
            data-testid="live-review-form"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/12 pb-3">
              <div>
                <h2 className="text-sm font-semibold tracking-tight text-white">
                  {editingReviewId ? 'Edit your review' : 'Share your feedback'}
                </h2>
                <p className="text-[11.5px] text-[#b5dcf5]/75">
                  Your review appears right away below in &ldquo;in their words&rdquo;.
                </p>
              </div>

              <div
                className="flex items-center gap-1"
                role="group"
                aria-label="Star rating"
              >
                {[1, 2, 3, 4, 5].map((starValue) => {
                  const active = starValue <= reviewRating;
                  return (
                    <button
                      key={starValue}
                      type="button"
                      tabIndex={visible ? 0 : -1}
                      aria-label={`Rate ${starValue} out of 5 stars`}
                      aria-pressed={active}
                      data-testid={`live-review-star-${starValue}`}
                      onClick={() => setReviewRating(starValue)}
                      className="p-0.5 cursor-pointer transition-transform hover:scale-110"
                    >
                      <Star
                        className={`h-4 w-4 ${
                          active
                            ? 'fill-[#f6d086] text-[#f6d086]'
                            : 'text-white/30'
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="live-review-name"
                  className="block text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#b5dcf5]/85"
                >
                  Your Name *
                </label>
                <input
                  id="live-review-name"
                  type="text"
                  required
                  tabIndex={visible ? 0 : -1}
                  aria-invalid={Boolean(reviewErrors.name)}
                  value={reviewName}
                  onChange={(e) => {
                    setReviewName(e.target.value);
                    if (reviewErrors.name) setReviewErrors((prev) => ({ ...prev, name: undefined }));
                  }}
                  placeholder="Alex Rivera"
                  className={`mt-1 w-full rounded-sm border bg-[#091c2c]/80 px-3 py-2 text-[13px] text-white placeholder:text-white/35 focus:outline-none transition-colors ${
                    reviewErrors.name
                      ? 'border-red-400 focus:border-red-300'
                      : 'border-white/16 focus:border-[#f6d086]/70'
                  }`}
                />
                {reviewErrors.name && (
                  <p role="alert" className="mt-1 text-[11px] text-red-300">
                    {reviewErrors.name}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="live-review-role"
                  className="block text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#b5dcf5]/85"
                >
                  Project / Handle (Optional)
                </label>
                <input
                  id="live-review-role"
                  type="text"
                  tabIndex={visible ? 0 : -1}
                  value={reviewRole}
                  onChange={(e) => setReviewRole(e.target.value)}
                  placeholder="e.g. Brand Reel, Event Poster, @handle"
                  className="mt-1 w-full rounded-sm border border-white/16 bg-[#091c2c]/80 px-3 py-2 text-[13px] text-white placeholder:text-white/35 focus:border-[#f6d086]/70 focus:outline-none transition-colors"
                />
              </div>
            </div>

            <div className="mt-3">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="live-review-comment"
                  className="block text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#b5dcf5]/85"
                >
                  Your Review *
                </label>
                <span className="text-[10.5px] tabular-nums text-[#b5dcf5]/65">
                  {reviewComment.trim().length}/{MAX_LIVE_REVIEW_LENGTH}
                </span>
              </div>
              <textarea
                id="live-review-comment"
                rows={2}
                required
                tabIndex={visible ? 0 : -1}
                aria-invalid={Boolean(reviewErrors.comment)}
                value={reviewComment}
                onChange={(e) => {
                  setReviewComment(e.target.value);
                  if (reviewErrors.comment) {
                    setReviewErrors((prev) => ({ ...prev, comment: undefined }));
                  }
                }}
                placeholder="Write a quick note about working together or what stood out in the portfolio..."
                className={`mt-1 w-full rounded-sm border bg-[#091c2c]/80 px-3 py-2 text-[13px] text-white placeholder:text-white/35 focus:outline-none resize-none transition-colors ${
                  reviewErrors.comment
                    ? 'border-red-400 focus:border-red-300'
                    : 'border-white/16 focus:border-[#f6d086]/70'
                }`}
              />
              {reviewErrors.comment && (
                <p role="alert" className="mt-1 text-[11px] text-red-300">
                  {reviewErrors.comment}
                </p>
              )}
            </div>

            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
              <span className="text-[11px] text-[#a9cfe8]/68">
                Shows live in your review stream right after posting.
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  tabIndex={visible ? 0 : -1}
                  onClick={() => {
                    resetComposerFields();
                    setShowReviewComposer(false);
                  }}
                  className="px-3 py-1.5 text-[11.5px] font-medium text-[#cfe6f7]/80 hover:text-white transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  tabIndex={visible ? 0 : -1}
                  data-testid="submit-live-review"
                  className="inline-flex items-center gap-1.5 rounded-sm bg-[#f6d086] px-4 py-1.5 text-[12px] font-bold tracking-[0.04em] text-[#0b1f31] hover:bg-[#fae0aa] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  {editingReviewId ? 'Save changes' : 'Post review'}
                </button>
              </div>
            </div>
          </form>

          {liveReviews.length > 0 && (
            <div
              data-testid="live-review-manager"
              className="mt-4 border-t border-white/12 pt-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#f6d086]">
                  Your posted reviews ({liveReviews.length})
                </span>
                {liveReviews.length > 1 && (
                  <button
                    type="button"
                    tabIndex={visible ? 0 : -1}
                    data-testid="clear-all-live-reviews"
                    onClick={handleClearLiveReviews}
                    className="inline-flex items-center gap-1 rounded-sm border border-red-300/35 bg-red-500/14 px-2 py-0.5 text-[10.5px] font-medium text-red-100 hover:bg-red-500/28 transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    Delete all
                  </button>
                )}
              </div>

              <div className="space-y-2">
                {liveReviews.map((rev) => (
                  <div
                    key={rev.id}
                    data-testid={`panel-live-review-${rev.id}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-white/12 bg-[#091c2c]/65 px-3 py-2 text-[12px]"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-white">
                        {rev.name}
                        {rev.role ? ` · ${rev.role}` : ''} ({rev.rating}★)
                      </p>
                      <p className="truncate text-[11.5px] text-[#dcecf8]/75">
                        &ldquo;{rev.description}&rdquo;
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        tabIndex={visible ? 0 : -1}
                        data-testid={`panel-edit-live-review-${rev.id}`}
                        onClick={() => handleStartEditLiveReview(rev)}
                        className="inline-flex items-center gap-1 rounded-sm border border-white/18 bg-white/[0.06] px-2 py-1 text-[10.5px] font-medium text-white hover:border-[#f6d086]/65 hover:text-[#f6d086] transition-colors cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" aria-hidden="true" />
                        Edit
                      </button>
                      <button
                        type="button"
                        tabIndex={visible ? 0 : -1}
                        data-testid={`panel-delete-live-review-${rev.id}`}
                        onClick={() => handleRemoveLiveReview(rev.id)}
                        className="inline-flex items-center gap-1 rounded-sm border border-red-300/35 bg-red-500/16 px-2 py-1 text-[10.5px] font-medium text-red-100 hover:border-red-300/70 hover:bg-red-500/30 transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          </div>
        )}

        {/* Confirmation Banner After Posting Live Review */}
        {justPostedReview && !showReviewComposer && (
          <div
            data-testid="live-review-posted-banner"
            className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-[#f6d086]/38 bg-[#12334d]/90 px-4 py-2.5 text-[12px] text-[#eef7fe]"
          >
            <div className="flex items-center gap-2">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#f6d086]/20 text-[#f6d086]">
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <span>
                Thanks, <strong className="font-semibold text-white">{justPostedReview.name}</strong>! Your review is now live below.
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                tabIndex={visible ? 0 : -1}
                data-testid="edit-just-posted-review"
                onClick={() => handleStartEditLiveReview(justPostedReview)}
                className="inline-flex items-center gap-1 rounded-sm border border-white/20 bg-white/[0.08] px-2.5 py-1 text-[11px] font-medium text-white hover:border-[#f6d086]/65 hover:text-[#f6d086] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Pencil className="h-3 w-3" aria-hidden="true" />
                Edit
              </button>
              <button
                type="button"
                tabIndex={visible ? 0 : -1}
                data-testid="delete-just-posted-review"
                onClick={() => handleRemoveLiveReview(justPostedReview.id)}
                className="inline-flex items-center gap-1 rounded-sm border border-red-300/35 bg-red-500/16 px-2.5 py-1 text-[11px] font-medium text-red-100 hover:border-red-300/70 hover:bg-red-500/30 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
                Delete
              </button>
              <a
                href={buildReviewGmailUrl(justPostedReview, contacts.email)}
                target="_blank"
                rel="noopener noreferrer"
                tabIndex={visible ? 0 : -1}
                data-testid="send-review-to-rakesh"
                className="inline-flex items-center gap-1.5 rounded-sm border border-white/20 bg-white/[0.08] px-2.5 py-1 text-[11px] font-medium text-white hover:border-[#f6d086]/65 hover:text-[#f6d086] transition-colors whitespace-nowrap"
              >
                <Mail className="h-3 w-3" aria-hidden="true" />
                Send copy to Rakesh
              </a>
              <button
                type="button"
                tabIndex={visible ? 0 : -1}
                onClick={() => setJustPostedReview(null)}
                aria-label="Dismiss confirmation"
                className="p-1 text-white/60 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Confirmation Banner When a Review Is Deleted */}
        {reviewDeletedNotice && !showReviewComposer && !justPostedReview && (
          <div
            data-testid="live-review-deleted-banner"
            className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-sm border border-white/18 bg-[#12334d]/85 px-4 py-2 text-[12px] text-[#dcecf8]"
          >
            <span>Review deleted cleanly.</span>
            <button
              type="button"
              tabIndex={visible ? 0 : -1}
              onClick={() => setReviewDeletedNotice(false)}
              aria-label="Dismiss deleted notice"
              className="p-1 text-white/60 hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* Full-Bleed Client Reviews Stream */}
      <div
        ref={reviewsWrapRef}
        data-testid="clients-reviews-stage"
        className="w-full overflow-hidden px-5 md:px-0"
      >
        <InfiniteMovingCards
          items={allReviews}
          direction="left"
          speed="slow"
          pauseOnHover
          paused={!reviewsInView}
          gap={18}
          showGradientMask
          renderItem={(item) => {
            const starCount = Math.max(0, Math.min(5, Math.round(item.rating ?? 5)));
            const isLiveReview = Boolean(item.isLiveUserReview);
            return (
              <article
                data-testid={isLiveReview ? `live-review-card-${item.id}` : undefined}
                className={`flex w-[min(290px,78vw)] sm:w-[376px] xl:w-[416px] shrink-0 flex-col justify-between rounded-sm border px-4 py-3.5 text-[#eaf4fc] transition-colors duration-200 ${
                  isLiveReview
                    ? 'border-[#f6d086]/45 bg-[#12344f]/95 hover:border-[#f6d086]/70'
                    : 'border-white/12 bg-[#102d44]/85 hover:border-white/22 hover:bg-[#133652]/95'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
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

                    {isLiveReview && (
                      <span className="rounded-sm bg-[#f6d086]/18 px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-[0.08em] text-[#f6d086]">
                        Live review
                      </span>
                    )}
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

                    {isLiveReview && typeof item.id === 'string' && (
                      <button
                        type="button"
                        tabIndex={visible ? 0 : -1}
                        aria-label={`Delete review by ${item.name ?? 'visitor'}`}
                        data-testid={`remove-live-review-${item.id}`}
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => handleRemoveLiveReview(item.id as string)}
                        className="ml-auto inline-flex items-center gap-1 rounded-sm border border-red-300/30 bg-red-500/14 px-2 py-0.5 text-[10px] font-medium text-red-100 hover:border-red-300/65 hover:bg-red-500/28 transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                        Delete
                      </button>
                    )}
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
