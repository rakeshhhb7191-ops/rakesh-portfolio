export type ViewMode = 'hero' | 'case' | 'clients' | 'about' | 'hire' | 'follow';

export interface ViewportSize {
  width: number;
  height: number;
}

export interface CaseUiMetrics {
  ticketHeight: number;
  descHeight: number;
}

export interface FramePose {
  scale: number;
  x: number;
  y: number;
  isMobile: boolean;
  unitN: number;
  glideMs: number;
}

export const FRAME_W = 1440;
export const FRAME_H = 810;
export const MOBILE_BREAKPOINT = 820;

export function computeUnitN(width: number, height: number): number {
  if (width <= MOBILE_BREAKPOINT) {
    return width / 430;
  }
  return Math.min(width / 1440, height / 900);
}

export function computeFramePose(
  mode: ViewMode,
  viewport: ViewportSize,
  metrics: CaseUiMetrics = { ticketHeight: 160, descHeight: 80 }
): FramePose {
  const { width: W, height: H } = viewport;
  const isMobile = W <= MOBILE_BREAKPOINT;
  const u = computeUnitN(W, H);

  if (!isMobile) {
    if (mode === 'hero' || mode === 'clients' || mode === 'about' || mode === 'hire' || mode === 'follow') {
      // Fit the entire 1440x810 hero composition cleanly without cropping subject, wordmark, or studio desk gear
      const fit = Math.min(W / FRAME_W, H / FRAME_H);
      const s = fit;
      const x = (W - FRAME_W * s) / 2;
      const y = H - FRAME_H * s;
      return { scale: s, x, y, isMobile, unitN: u, glideMs: 900 };
    }

    // Desktop case mode: frame the laptop on the left side, leaving a dedicated right column for case details
    const leftPad = 40 * u;
    const gap = 44 * u;
    const rightColumn = 400 * u; // 356px details column + 44px right margin
    const availW = Math.max(320, W - leftPad - gap - rightColumn);
    const topPad = 82 * u;
    const bottomPad = 44 * u;
    const availH = Math.max(240, H - topPad - bottomPad);

    // Laptop bounds inside 1440x810 frame: base x=202..1238 (w=1036, cx=720), y=79..762 (h=683, cy=420.5)
    const s = Math.max(0.35, Math.min(availW / 1036, availH / 683) * 0.96);
    const zoneCenterX = leftPad + availW / 2;
    const zoneCenterY = topPad + availH / 2;
    const x = zoneCenterX - 720 * s;
    const y = zoneCenterY - 420.5 * s;
    return { scale: s, x, y, isMobile, unitN: u, glideMs: 1600 };
  }

  // Mobile & tablet (<= 820px)
  if (mode === 'hero' || mode === 'clients' || mode === 'about' || mode === 'hire' || mode === 'follow') {
    // Fit the full 1440x810 studio plate across narrow viewports so Rakesh, desk laptop, camera, and drone stay unclipped
    const topSafe = W <= 360 || H <= 640 ? 168 : Math.min(240, H * 0.28);
    const availableH = Math.max(150, H - topSafe);
    const s = Math.min((W - 8) / FRAME_W, availableH / FRAME_H);
    const x = (W - FRAME_W * s) / 2;
    const y = H - FRAME_H * s;
    return { scale: s, x, y, isMobile, unitN: u, glideMs: 900 };
  }

  // Mobile case mode: place the full 1036x683 laptop centered in the clear zone beneath ticket & description
  const navH = Math.max(54, 0.022 * H + 44 + 14);
  const topOffset = W <= 380 || H <= 640 ? 52 : 62;
  const descGap = W <= 380 || H <= 640 ? 10 : 14;
  const uiBottom = topOffset + metrics.ticketHeight + descGap + Math.max(46, metrics.descHeight) + 12;
  const availableH = Math.max(120, H - navH - uiBottom);
  const s = Math.max(0.16, Math.min((W - 20) / 1036, availableH / 683));
  const x = W / 2 - 720 * s;
  const zoneCenterY = uiBottom + availableH / 2;
  const y = zoneCenterY - 420.5 * s;
  return { scale: s, x, y, isMobile, unitN: u, glideMs: 1600 };
}

export const PHONE_HERO_MAX_WIDTH = 767;

export interface PhoneHeroLayout {
  active: boolean;
  wordmarkSizePx: number;
  signatureSizePx: number;
  taglineSizePx: number;
  portraitVisibleHeightPx: number;
  portraitImageHeightPx: number;
  headlineGapPx: number;
  bottomScrimHeightPx: number;
}

/**
 * Computes responsive vertical-stack metrics for the redesigned hero below 768px
 * while keeping tablet (>= 768px) and desktop layouts untouched.
 */
export function computePhoneHeroLayout(viewport: ViewportSize): PhoneHeroLayout {
  const { width: W, height: H } = viewport;
  const active = W <= PHONE_HERO_MAX_WIDTH;
  const wordmarkSizePx = Math.round(Math.max(64, Math.min(120, W * 0.235)));
  const signatureSizePx = Math.round(Math.max(25, Math.min(44, wordmarkSizePx * 0.37)));
  const taglineSizePx = Math.round(Math.max(20, Math.min(32, wordmarkSizePx * 0.285)));

  // Target 57%–62% of mobile viewport height for the visible portrait figure
  const heightRatio = H <= 600 ? 0.56 : H <= 700 ? 0.58 : 0.6;
  const portraitVisibleHeightPx = Math.round(
    Math.max(220, Math.min(560, H * heightRatio))
  );
  // rakesh_cutout_nobg.png has ~16% transparent headspace above hair (1 / 0.84 ~= 1.19)
  const portraitImageHeightPx = Math.round(portraitVisibleHeightPx / 0.84);
  const headlineGapPx = Math.round(Math.max(12, Math.min(28, H * 0.026)));
  const bottomScrimHeightPx = Math.round(Math.max(104, Math.min(156, H * 0.17)));

  return {
    active,
    wordmarkSizePx,
    signatureSizePx,
    taglineSizePx,
    portraitVisibleHeightPx,
    portraitImageHeightPx,
    headlineGapPx,
    bottomScrimHeightPx,
  };
}

export function computeHeroOverlayLayout(pose: FramePose, viewport: ViewportSize) {
  const { scale: s, x, y } = pose;
  const { width: W, height: H } = viewport;
  const vr = Math.min(FRAME_W, (W - x) / s);
  const vb = Math.min(FRAME_H, (H - y) / s);
  const pad = 18 / s;

  const badgeWidth = 582;
  const badgeLeft = Math.min(1038, vr - pad - 385);
  const badgeTop = Math.min(-105, vb - 48 / s - 780);

  return {
    badgeLeft,
    badgeTop,
    badgeWidth,
  };
}

export type NavDirection = 'next' | 'prev';

export function stepCaseIndex(
  currentIndex: number,
  direction: NavDirection,
  totalCases: number
): { action: 'hero' } | { action: 'case'; nextIndex: number } {
  if (totalCases <= 0) {
    return { action: 'hero' };
  }
  if (direction === 'prev') {
    if (currentIndex <= 0) {
      return { action: 'hero' };
    }
    return { action: 'case', nextIndex: currentIndex - 1 };
  }
  return { action: 'case', nextIndex: (currentIndex + 1) % totalCases };
}

export function stepPortfolioStage(
  mode: ViewMode,
  currentIndex: number,
  direction: NavDirection,
  totalCases: number
): { mode: ViewMode; nextIndex: number } {
  const lastIdx = Math.max(0, totalCases - 1);
  if (totalCases <= 0) {
    return { mode: 'hero', nextIndex: 0 };
  }
  if (mode === 'hero') {
    return direction === 'next' ? { mode: 'case', nextIndex: 0 } : { mode: 'hero', nextIndex: 0 };
  }
  if (mode === 'clients') {
    return direction === 'prev'
      ? { mode: 'case', nextIndex: lastIdx }
      : { mode: 'about', nextIndex: lastIdx };
  }
  if (mode === 'about') {
    return direction === 'prev'
      ? { mode: 'clients', nextIndex: lastIdx }
      : { mode: 'hire', nextIndex: lastIdx };
  }
  if (mode === 'hire' || mode === 'follow') {
    return direction === 'prev'
      ? { mode: 'about', nextIndex: lastIdx }
      : { mode: 'hire', nextIndex: lastIdx };
  }
  if (direction === 'prev') {
    if (currentIndex <= 0) {
      return { mode: 'hero', nextIndex: 0 };
    }
    return { mode: 'case', nextIndex: currentIndex - 1 };
  }
  if (currentIndex >= lastIdx) {
    return { mode: 'clients', nextIndex: lastIdx };
  }
  return { mode: 'case', nextIndex: currentIndex + 1 };
}

export function formatCaseCounter(index: number, total: number): string {
  const cur = String(Math.max(1, index + 1)).padStart(2, '0');
  const tot = String(Math.max(1, total)).padStart(2, '0');
  return `${cur} / ${tot}`;
}

export interface CaseDescStaggerSpec {
  fromY: number;
  toY: number;
  durationMs: number;
  delayMs: number;
}

export function computeCaseDescStagger(
  elementIndex: number,
  direction: NavDirection,
  phase: 'in' | 'out',
  firstEntry = false
): CaseDescStaggerSpec {
  const idx = Math.max(0, Math.floor(elementIndex));
  if (phase === 'out') {
    return {
      fromY: 0,
      toY: direction === 'next' ? -10 : 10,
      durationMs: 240,
      delayMs: idx * 40,
    };
  }
  const baseDelay = firstEntry ? 210 : 55;
  const distance = idx === 1 ? 16 : 12;
  return {
    fromY: direction === 'next' ? distance : -distance,
    toY: 0,
    durationMs: 540,
    delayMs: baseDelay + idx * 75,
  };
}

export interface ProjectInquiryInput {
  name: string;
  email: string;
  scope: string;
  timeline: string;
  brief: string;
}

export interface InquiryValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof ProjectInquiryInput, string>>;
}

export function validateProjectInquiry(input: ProjectInquiryInput): InquiryValidationResult {
  const errors: Partial<Record<keyof ProjectInquiryInput, string>> = {};
  if (!input.name.trim() || input.name.trim().length < 2) {
    errors.name = 'Please enter your name.';
  }
  const email = input.email.trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Please enter a valid email address.';
  }
  if (!input.brief.trim() || input.brief.trim().length < 10) {
    errors.brief = 'Share a few words about your project (at least 10 characters).';
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export interface InquiryLinksResult {
  subject: string;
  body: string;
  gmailUrl: string;
  mailtoUrl: string;
  whatsappUrl: string;
}

export function buildInquiryLinks(
  input: ProjectInquiryInput,
  config: {
    email: string;
    whatsapp: string;
    greeting?: string;
  }
): InquiryLinksResult {
  const name = input.name.trim();
  const senderEmail = input.email.trim();
  const timeline = input.timeline.trim() || 'Flexible / Not specified';
  const brief = input.brief.trim();
  const greeting =
    config.greeting ?? 'Hi Rakesh, I found your portfolio and want to talk about a project.';

  const subject = input.timeline.trim()
    ? `Project Inquiry: ${input.scope} (${input.timeline.trim()})`
    : `Project Inquiry: ${input.scope}`;

  const body = [
    greeting,
    '',
    `Name: ${name}`,
    `Email: ${senderEmail}`,
    `Deliverable: ${input.scope}`,
    `Timeline: ${timeline}`,
    '',
    'Project Brief:',
    brief,
  ].join('\n');

  const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
    config.email
  )}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  const mailtoUrl = `mailto:${config.email}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(body)}`;

  const whatsappUrl = `https://wa.me/${config.whatsapp}?text=${encodeURIComponent(body)}`;

  return { subject, body, gmailUrl, mailtoUrl, whatsappUrl };
}

export type TransitionKind = 'idle' | 'dive' | 'swap' | 'return';

export interface TransitionProgressInput {
  transition: TransitionKind;
  elapsedMs: number;
  durationMs: number;
  videoLoading: boolean;
}

export interface TransitionProgressResult {
  active: boolean;
  percent: number;
  isBuffering: boolean;
}

export function computeTransitionProgress({
  transition,
  elapsedMs,
  durationMs,
  videoLoading,
}: TransitionProgressInput): TransitionProgressResult {
  if (transition === 'idle') {
    if (videoLoading) {
      return { active: true, percent: 90, isBuffering: true };
    }
    return { active: false, percent: 100, isBuffering: false };
  }

  const safeDuration = Math.max(1, durationMs);
  const linear = Math.min(1, Math.max(0, elapsedMs / safeDuration));
  const eased = 1 - Math.pow(1 - linear, 2.4);

  const waitsForVideo = (transition === 'dive' || transition === 'swap') && videoLoading;
  const maxShare = waitsForVideo ? 90 : 100;
  const percent = Math.round(eased * maxShare);

  return {
    active: true,
    percent,
    isBuffering: waitsForVideo && linear >= 0.95,
  };
}

export type CursorMode = 'default' | 'button' | 'laptop' | 'coverflow';

export function lerpValue(current: number, target: number, factor: number): number {
  return current + (target - current) * factor;
}

export function classifyCursorZone(
  laptopZone: 'none' | 'laptop' | 'coverflow',
  hasInteractiveHit: boolean
): CursorMode {
  if (laptopZone === 'coverflow') return hasInteractiveHit ? 'button' : 'coverflow';
  if (laptopZone === 'laptop') return 'laptop';
  if (hasInteractiveHit) return 'button';
  return 'default';
}

export function computeLaptopTilt(
  normX: number,
  normY: number,
  maxDeg = 2.2
): { rotateX: number; rotateY: number } {
  const cx = Math.max(-0.5, Math.min(0.5, normX));
  const cy = Math.max(-0.5, Math.min(0.5, normY));
  return {
    rotateX: Number((-cy * 2 * maxDeg).toFixed(3)),
    rotateY: Number((cx * 2 * maxDeg).toFixed(3)),
  };
}

export function wrapSlideIndex(index: number, total: number): number {
  if (total <= 0) return 0;
  return ((index % total) + total) % total;
}

export interface CoverTransform {
  translateX: number;
  translateZ: number;
  rotateY: number;
  scale: number;
  opacity: number;
  zIndex: number;
  visible: boolean;
}

export function computeCoverTransform(offset: number): CoverTransform {
  const abs = Math.abs(offset);
  if (abs > 4) {
    return {
      translateX: offset * 120,
      translateZ: -320,
      rotateY: offset > 0 ? -52 : 52,
      scale: 0.6,
      opacity: 0,
      zIndex: 0,
      visible: false,
    };
  }
  if (offset === 0) {
    return {
      translateX: 0,
      translateZ: 40,
      rotateY: 0,
      scale: 1,
      opacity: 1,
      zIndex: 20,
      visible: true,
    };
  }
  const sign = offset > 0 ? 1 : -1;
  const translateX = sign * (208 + (abs - 1) * 96);
  const translateZ = -86 - (abs - 1) * 54;
  const rotateY = -sign * Math.min(54, 42 + (abs - 1) * 5);
  const scale = Math.max(0.66, 0.84 - (abs - 1) * 0.06);
  const opacity = Math.max(0.24, 1 - abs * 0.18);
  const zIndex = 20 - Math.round(abs * 3);

  return {
    translateX,
    translateZ,
    rotateY,
    scale,
    opacity,
    zIndex,
    visible: true,
  };
}

export function computeCircularOffset(
  index: number,
  activeIndex: number,
  total: number,
  loop: boolean
): number {
  const raw = index - activeIndex;
  if (!loop || total <= 1) {
    return raw;
  }
  const half = total / 2;
  let wrapped = ((raw % total) + total) % total;
  if (wrapped > half) {
    wrapped -= total;
  }
  return wrapped;
}

export function shouldPlayCarouselVideo(
  offset: number,
  paused: boolean,
  hasVideo: boolean
): boolean {
  return hasVideo && offset === 0 && !paused;
}

export function wrapArcAngle(rawAngle: number, span: number): number {
  if (span <= 0) return 0;
  const half = span / 2;
  let angle = rawAngle % span;
  if (angle < -half) angle += span;
  else if (angle >= half) angle -= span;
  return angle;
}

export interface ArcMetricsInput {
  width: number;
  height: number;
  total: number;
  radiusRatio: number;
  cardRatio: number;
  minCardWidth: number;
  maxCardWidth: number;
  cardAspect: number;
  overlap: number;
  arcOffset: number;
}

export interface ArcMetricsResult {
  radius: number;
  cardWidth: number;
  cardHeight: number;
  step: number;
  centerX: number;
  centerY: number;
  discRadius: number;
  maxAngle: number;
  slotCount: number;
}

export function computeArcMetrics({
  width,
  height,
  total,
  radiusRatio,
  cardRatio,
  minCardWidth,
  maxCardWidth,
  cardAspect,
  overlap,
  arcOffset,
}: ArcMetricsInput): ArcMetricsResult {
  const safeTotal = Math.max(1, total);
  const clampedCardWidth = Math.min(maxCardWidth, Math.max(minCardWidth, width * cardRatio));
  const cardHeight = clampedCardWidth / Math.max(0.2, cardAspect);
  const radius = Math.max(width * radiusRatio, clampedCardWidth * 4.2);
  const clampedOverlap = Math.min(0.85, Math.max(-0.5, overlap));
  const step = (clampedCardWidth * (1 - clampedOverlap)) / radius;
  const centerX = width / 2;
  const centerY = height * arcOffset + radius;
  const discRadius = radius - cardHeight * 0.66;
  const reach = Math.min(1, (width / 2 + clampedCardWidth * 1.2) / radius);
  const maxAngle = Math.asin(reach) + 0.12;
  const needed = Math.ceil((maxAngle * 2) / step) + 2;
  const slotCount = Math.max(safeTotal, Math.ceil(needed / safeTotal) * safeTotal);

  return {
    radius,
    cardWidth: clampedCardWidth,
    cardHeight,
    step,
    centerX,
    centerY,
    discRadius,
    maxAngle,
    slotCount,
  };
}

export function computeArcActiveIndex(currentAngle: number, step: number, total: number): number {
  if (total <= 0 || step <= 0) return 0;
  const rawIndex = Math.round(currentAngle / step);
  return ((rawIndex % total) + total) % total;
}

export interface LaptopOriginTransform {
  dx: number;
  dy: number;
  scale: number;
  originXPercent: number;
  originYPercent: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export const HERO_DESK_LAPTOP_SCREEN_QUAD: readonly [Point2D, Point2D, Point2D, Point2D] = [
  { x: 799, y: 548 }, // top-left
  { x: 1040, y: 556 }, // top-right
  { x: 1021, y: 716 }, // bottom-right
  { x: 777, y: 700 }, // bottom-left
];

export const HERO_DESK_LAPTOP_BOUNDS = {
  centerX: 909,
  centerY: 630,
  width: 242,
} as const;

export const WORK_LAPTOP_BOUNDS = {
  centerX: 720,
  centerY: 420.5,
  width: 972,
} as const;

/**
 * Computes a CSS `matrix3d(...)` string (for `transform-origin: 0 0`) that warps an
 * axis-aligned box `(0,0) .. (width,height)` onto the 4 screen corners `[TL, TR, BR, BL]`.
 */
export function computeQuadMatrix3d(
  width: number,
  height: number,
  quad: readonly [Point2D, Point2D, Point2D, Point2D]
): string {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const src: Point2D[] = [
    { x: 0, y: 0 },
    { x: safeW, y: 0 },
    { x: safeW, y: safeH },
    { x: 0, y: safeH },
  ];

  // Solve 8x8 linear system A * h = b for projective homography parameters
  const A: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const { x: sx, y: sy } = src[i];
    const { x: dx, y: dy } = quad[i];
    A.push([sx, sy, 1, 0, 0, 0, -dx * sx, -dx * sy]);
    b.push(dx);
    A.push([0, 0, 0, sx, sy, 1, -dy * sx, -dy * sy]);
    b.push(dy);
  }

  // Gaussian elimination with partial pivoting
  const n = 8;
  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(A[row][col]) > Math.abs(A[pivotRow][col])) {
        pivotRow = row;
      }
    }
    [A[col], A[pivotRow]] = [A[pivotRow], A[col]];
    [b[col], b[pivotRow]] = [b[pivotRow], b[col]];

    const pivot = A[col][col] || 1e-12;
    for (let j = col; j < n; j++) A[col][j] /= pivot;
    b[col] /= pivot;

    for (let row = 0; row < n; row++) {
      if (row === col) continue;
      const factor = A[row][col];
      for (let j = col; j < n; j++) {
        A[row][j] -= factor * A[col][j];
      }
      b[row] -= factor * b[col];
    }
  }

  const [h11, h12, h13, h21, h22, h23, h31, h32] = b;
  const f = (v: number) => (Math.abs(v) < 1e-9 ? '0' : v.toFixed(6));

  // Column-major 4x4 CSS matrix3d
  return `matrix3d(${f(h11)}, ${f(h21)}, 0, ${f(h31)}, ${f(h12)}, ${f(h22)}, 0, ${f(h32)}, 0, 0, 1, 0, ${f(h13)}, ${f(h23)}, 0, 1)`;
}

export function computeHeroToWorkLaptopOrigin(
  viewport: ViewportSize,
  metrics: CaseUiMetrics = { ticketHeight: 160, descHeight: 80 }
): LaptopOriginTransform {
  const heroPose = computeFramePose('hero', viewport, metrics);
  const casePose = computeFramePose('case', viewport, metrics);

  const heroScreenX = heroPose.x + HERO_DESK_LAPTOP_BOUNDS.centerX * heroPose.scale;
  const heroScreenY = heroPose.y + HERO_DESK_LAPTOP_BOUNDS.centerY * heroPose.scale;

  const caseScreenX = casePose.x + WORK_LAPTOP_BOUNDS.centerX * casePose.scale;
  const caseScreenY = casePose.y + WORK_LAPTOP_BOUNDS.centerY * casePose.scale;

  const dx = (heroScreenX - caseScreenX) / Math.max(0.1, casePose.scale);
  const dy = (heroScreenY - caseScreenY) / Math.max(0.1, casePose.scale);
  const rawScale =
    (HERO_DESK_LAPTOP_BOUNDS.width * heroPose.scale) /
    Math.max(1, WORK_LAPTOP_BOUNDS.width * casePose.scale);

  return {
    dx: Number(dx.toFixed(2)),
    dy: Number(dy.toFixed(2)),
    scale: Number(Math.max(0.16, Math.min(0.85, rawScale)).toFixed(4)),
    originXPercent: Number(((HERO_DESK_LAPTOP_BOUNDS.centerX / FRAME_W) * 100).toFixed(2)),
    originYPercent: Number(((HERO_DESK_LAPTOP_BOUNDS.centerY / FRAME_H) * 100).toFixed(2)),
  };
}

export function computeIntroCount(elapsedMs: number, durationMs = 1250): number {
  if (durationMs <= 0) return 100;
  const t = Math.max(0, Math.min(1, elapsedMs / durationMs));
  // Smooth ease-out-quart studio counter with crisp lock at 100
  const eased = 1 - Math.pow(1 - t, 3.2);
  return Math.min(100, Math.max(0, Math.round(eased * 100)));
}

export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

export const wrapDeckIndex = (k: number, n: number): number => (n ? ((k % n) + n) % n : 0);

/**
 * Hinge angle (deg, CSS rotateX) of a card `t` of the way through its fall.
 * 0 stands upright, -90 lies flat towards the viewer.
 */
export function fallAngle(t: number): number {
  const u = clamp01(t);
  const land = 0.78;
  if (u <= land) {
    const k = u / land;
    return -90 * k * k * k;
  }
  const k = (u - land) / (1 - land);
  return -90 + 6 * Math.sin(Math.PI * k) * (1 - k);
}

/** How far the deck has slid forward, in card gaps, at deck position `pos`. */
export function deckAdvance(pos: number): number {
  const i = Math.floor(pos);
  const f = pos - i;
  const k = clamp01((f - 0.28) / 0.6);
  return i + k * k * (3 - 2 * k);
}

export interface TumblePose {
  angle: number;
  z: number;
  lift: number;
  opacity: number;
  flat: boolean;
}

export function clampDeckPosition(pos: number, total: number): number {
  const maxPos = Math.max(0, total - 1);
  if (!Number.isFinite(pos)) return 0;
  return Math.max(0, Math.min(maxPos, pos));
}

export function isDeckCardVisibleIndex(k: number, total: number): boolean {
  return total > 0 && k >= 0 && k < total;
}

/**
 * Pose of virtual card `k` when the deck is at `pos` (card k is at the front when pos = k).
 */
export function cardPose(k: number, pos: number, depth: number): TumblePose {
  const t = pos - k;
  const lift = (k - Math.floor(pos) + 3) * 0.6;
  if (t >= 1) {
    return { angle: -90, z: 0, lift, opacity: 0, flat: true };
  }
  if (t > 0) {
    const exitOpacity = clamp01(1 - Math.pow(t / 0.65, 1.35));
    return { angle: fallAngle(t), z: 0, lift, opacity: exitOpacity, flat: false };
  }
  const rel = k - deckAdvance(pos);
  const opacity = clamp01(depth + 1 - rel);
  const z = rel > 0 ? -rel : 0;
  return { angle: 0, z, lift: 0, opacity, flat: false };
}

/**
 * Normalizes direct or Google Drive share video links into playable URLs.
 */
export function normalizeMediaVideoUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;

  // Match https://drive.google.com/file/d/<ID>/view...
  const fileMatch = trimmed.match(/https?:\/\/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i);
  if (fileMatch?.[1]) {
    return `https://drive.google.com/uc?export=download&id=${fileMatch[1]}`;
  }

  // Match https://drive.google.com/open?id=<ID> or uc?id=<ID>
  const idMatch = trimmed.match(/https?:\/\/drive\.google\.com\/(?:open|uc)\?[^#]*\bid=([a-zA-Z0-9_-]+)/i);
  if (idMatch?.[1]) {
    return `https://drive.google.com/uc?export=download&id=${idMatch[1]}`;
  }

  return trimmed;
}

/**
 * Determines whether the front video should be muted so both audio and non-audio videos autoplay cleanly.
 */
export function resolveTumbleVideoMuted(
  hasAudio: boolean | undefined,
  userMutedPreference: boolean,
  autoplayBlockedAudio: boolean
): boolean {
  if (hasAudio === false) return true;
  if (autoplayBlockedAudio) return true;
  return userMutedPreference;
}

/**
 * Distinguishes browser NotAllowedError (unmuted autoplay policy block) from harmless AbortError.
 */
export function isAutoplayNotAllowedError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  return (err as { name?: unknown }).name === 'NotAllowedError';
}

export function formatTimecode(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const whole = Math.floor(seconds);
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function clampSeekProgress(ratio: number): number {
  if (!Number.isFinite(ratio)) return 0;
  return clamp01(ratio);
}

export type MediaOrientation = 'vertical' | 'horizontal';

export interface WallTileMetrics {
  width: number;
  height: number;
  aspectRatio: number;
}

export function computeInfiniteWallTileMetrics(
  orientation: MediaOrientation,
  explicitAspect?: number
): WallTileMetrics {
  if (orientation === 'horizontal') {
    const aspect =
      explicitAspect && Number.isFinite(explicitAspect) && explicitAspect > 1
        ? explicitAspect
        : 16 / 9;
    const width = 312;
    return {
      width,
      height: Math.round(width / aspect),
      aspectRatio: aspect,
    };
  }
  const aspect =
    explicitAspect && Number.isFinite(explicitAspect) && explicitAspect > 0 && explicitAspect < 1
      ? explicitAspect
      : 9 / 16;
  const width = 184;
  return {
    width,
    height: Math.round(width / aspect),
    aspectRatio: aspect,
  };
}

export function wrapInfiniteGridCoord(value: number, totalSpan: number, copies = 2): number {
  if (!Number.isFinite(value) || !Number.isFinite(totalSpan) || totalSpan <= 0) return 0;
  const safeCopies = Math.max(1, Math.round(copies));
  const blockSpan = totalSpan / safeCopies;
  const mod = ((value % blockSpan) + blockSpan) % blockSpan;
  return mod === 0 ? 0 : mod - blockSpan;
}

export interface HeroSubjectMotion {
  shiftX: number;
  shiftY: number;
  bgShiftX: number;
  bgShiftY: number;
  rotateX: number;
  rotateY: number;
  auraX: number;
  auraY: number;
  glowOpacity: number;
  scale: number;
}

export interface HeroSubjectPointerTarget {
  active: boolean;
  normX: number;
  normY: number;
  proximity: number;
}

export function computeHeroSubjectPointerTarget(
  relX: number,
  relY: number,
  blockedByUi = false
): HeroSubjectPointerTarget {
  if (
    blockedByUi ||
    !Number.isFinite(relX) ||
    !Number.isFinite(relY) ||
    relX < 0.14 ||
    relX > 0.68 ||
    relY < 0.12 ||
    relY > 0.99
  ) {
    return { active: false, normX: 0, normY: 0, proximity: 0 };
  }

  const normX = Math.max(-0.5, Math.min(0.5, (relX - 0.41) / 0.54));
  const normY = Math.max(-0.5, Math.min(0.5, (relY - 0.55) / 0.86));
  return {
    active: true,
    normX: Number(normX.toFixed(4)),
    normY: Number(normY.toFixed(4)),
    proximity: 1,
  };
}

export function computeMobileHeroSubjectPointerTarget(
  relX: number,
  relY: number,
  blockedByUi = false
): HeroSubjectPointerTarget {
  if (
    blockedByUi ||
    !Number.isFinite(relX) ||
    !Number.isFinite(relY) ||
    relX < 0.14 ||
    relX > 0.86 ||
    relY < 0.02 ||
    relY > 0.99
  ) {
    return { active: false, normX: 0, normY: 0, proximity: 0 };
  }

  const normX = Math.max(-0.5, Math.min(0.5, (relX - 0.5) / 0.72));
  const normY = Math.max(-0.5, Math.min(0.5, (relY - 0.48) / 0.96));
  return {
    active: true,
    normX: Number(normX.toFixed(4)),
    normY: Number(normY.toFixed(4)),
    proximity: 1,
  };
}

export function computeHeroSubjectMotion(
  normX: number,
  normY: number,
  proximity: number
): HeroSubjectMotion {
  const cx = Number.isFinite(normX) ? Math.max(-0.5, Math.min(0.5, normX)) : 0;
  const cy = Number.isFinite(normY) ? Math.max(-0.5, Math.min(0.5, normY)) : 0;
  const prox = Number.isFinite(proximity) ? clamp01(proximity) : 0;

  return {
    shiftX: Number((cx * (22 + prox * 10)).toFixed(2)),
    shiftY: Number((cy * (14 + prox * 6)).toFixed(2)),
    bgShiftX: Number((-cx * 8).toFixed(2)),
    bgShiftY: Number((-cy * 5).toFixed(2)),
    rotateX: Number((-cy * (4 + prox * 2.5)).toFixed(2)),
    rotateY: Number((cx * (6.5 + prox * 3.5)).toFixed(2)),
    auraX: Number((-cx * (2.5 + prox * 1.5)).toFixed(2)),
    auraY: Number((-cy * (1.8 + prox * 1.2)).toFixed(2)),
    glowOpacity: Number((0.58 + prox * 0.36).toFixed(3)),
    scale: Number((1 + prox * 0.025).toFixed(4)),
  };
}

export interface LocalHoverTilt {
  shiftX: number;
  shiftY: number;
  rotateX: number;
  rotateY: number;
}

export function computeLocalHoverTilt(
  relX: number,
  relY: number,
  maxDeg = 7,
  maxShift = 5
): LocalHoverTilt {
  const cx = Number.isFinite(relX) ? Math.max(-0.5, Math.min(0.5, relX - 0.5)) : 0;
  const cy = Number.isFinite(relY) ? Math.max(-0.5, Math.min(0.5, relY - 0.5)) : 0;

  return {
    shiftX: Number((cx * 2 * maxShift).toFixed(2)),
    shiftY: Number((cy * 2 * maxShift).toFixed(2)),
    rotateX: Number((-cy * 2 * maxDeg).toFixed(2)),
    rotateY: Number((cx * 2 * maxDeg).toFixed(2)),
  };
}

export function resolveSocialFolderIndex<T extends { id: string }>(
  folders: readonly T[],
  selectedId: string | null | undefined
): number {
  if (!selectedId || !Array.isArray(folders) || folders.length === 0) return -1;
  return folders.findIndex((folder) => folder.id === selectedId);
}

export function stepSocialFolderIndex(
  currentIndex: number,
  delta: number,
  total: number
): number {
  if (total <= 0) return -1;
  if (currentIndex < 0) return delta >= 0 ? 0 : total - 1;
  return wrapSlideIndex(currentIndex + delta, total);
}

export type SocialSlideOrientation = 'portrait' | 'landscape';

export interface SocialSlideTransform {
  width: number;
  height: number;
  translateX: number;
  translateZ: number;
  rotateY: number;
  scale: number;
  brightness: number;
}

export function computeSocialSlideTransform(
  offset: number,
  activeOrientation: SocialSlideOrientation = 'portrait',
  slideOrientation: SocialSlideOrientation = 'portrait',
  reducedMotion = false
): SocialSlideTransform {
  const abs = Math.abs(offset);
  const width = slideOrientation === 'landscape' ? 624 : 276;
  const height = slideOrientation === 'landscape' ? 368 : 368;

  if (offset === 0) {
    return {
      width,
      height,
      translateX: 0,
      translateZ: 0,
      rotateY: 0,
      scale: 1,
      brightness: 1,
    };
  }

  const sign = offset > 0 ? 1 : -1;
  const baseSpread =
    activeOrientation === 'landscape'
      ? slideOrientation === 'landscape'
        ? 416
        : 364
      : slideOrientation === 'landscape'
        ? 312
        : 214;
  const translateX = sign * (baseSpread + (abs - 1) * 144);
  const translateZ = reducedMotion ? 0 : -abs * 110;
  const rotateY = reducedMotion ? 0 : -offset * 18;
  const scale =
    activeOrientation === 'landscape'
      ? Math.max(0.62, 0.74 - (abs - 1) * 0.1)
      : Math.max(0.72, 0.86 - (abs - 1) * 0.1);
  const brightness = Math.max(0.68, 1 - abs * 0.15);

  return {
    width,
    height,
    translateX,
    translateZ,
    rotateY,
    scale,
    brightness,
  };
}

export interface AboutToFollowInput {
  boundaryY: number;
  containerHeight: number;
  remainingScroll?: number;
  reducedMotion?: boolean;
  forceSettled?: boolean;
}

export interface FollowStageLayerState {
  opacity: number;
  translateY: number;
  scale: number;
}

export interface AboutToFollowTransitionState {
  progress: number;
  aboutOpacity: number;
  aboutScale: number;
  aboutTranslateY: number;
  dividerOpacity: number;
  dividerScaleX: number;
  auraOpacity: number;
  auraScale: number;
  layers: FollowStageLayerState[];
}

const FOLLOW_STAGE_LAYER_SPECS = [
  { start: 0.06, end: 0.56, offsetY: 28, startScale: 1 },
  { start: 0.14, end: 0.68, offsetY: 42, startScale: 0.955 },
  { start: 0.24, end: 0.78, offsetY: 36, startScale: 1 },
  { start: 0.34, end: 0.86, offsetY: 32, startScale: 0.93 },
  { start: 0.42, end: 0.94, offsetY: 34, startScale: 0.96 },
  { start: 0.48, end: 0.98, offsetY: 24, startScale: 1 },
] as const;

const easeOutCubic = (t: number): number => 1 - Math.pow(1 - clamp01(t), 3);

/**
 * Computes coordinated GPU-friendly exit/reveal curves for scrolling from About
 * (`#about-section`) into Follow & Hire Me (`#follow-section`).
 */
export function computeAboutToFollowTransition({
  boundaryY,
  containerHeight,
  remainingScroll,
  reducedMotion = false,
  forceSettled = false,
}: AboutToFollowInput): AboutToFollowTransitionState {
  if (reducedMotion || forceSettled || containerHeight <= 0) {
    return {
      progress: 1,
      aboutOpacity: 1,
      aboutScale: 1,
      aboutTranslateY: 0,
      dividerOpacity: 1,
      dividerScaleX: 1,
      auraOpacity: 1,
      auraScale: 1,
      layers: FOLLOW_STAGE_LAYER_SPECS.map(() => ({
        opacity: 1,
        translateY: 0,
        scale: 1,
      })),
    };
  }

  const startY = containerHeight * 0.92;
  const endY = containerHeight * 0.26;
  const rawProgress = clamp01((startY - boundaryY) / Math.max(1, startY - endY));
  const atScrollEnd = typeof remainingScroll === 'number' && remainingScroll <= 14;
  const progress = atScrollEnd ? 1 : rawProgress;

  // Keep About at full contrast until Follow rises past the lower quarter
  const exitT = easeOutCubic(clamp01((progress - 0.22) / 0.56));
  const aboutOpacity = Number((1 - 0.56 * exitT).toFixed(4));
  const aboutScale = Number((1 - 0.032 * exitT).toFixed(4));
  const aboutTranslateY = Number((-20 * exitT).toFixed(2));

  const dividerT = easeOutCubic(clamp01(progress / 0.48));
  const dividerOpacity = Number((0.14 + 0.86 * dividerT).toFixed(4));
  const dividerScaleX = Number((0.12 + 0.88 * dividerT).toFixed(4));

  const auraT = easeOutCubic(clamp01((progress - 0.04) / 0.62));
  const auraOpacity = Number(auraT.toFixed(4));
  const auraScale = Number((0.82 + 0.18 * auraT).toFixed(4));

  const layers = FOLLOW_STAGE_LAYER_SPECS.map((spec) => {
    const layerT = easeOutCubic(clamp01((progress - spec.start) / (spec.end - spec.start)));
    return {
      opacity: Number(layerT.toFixed(4)),
      translateY: Number(((1 - layerT) * spec.offsetY).toFixed(2)),
      scale: Number((spec.startScale + (1 - spec.startScale) * layerT).toFixed(4)),
    };
  });

  return {
    progress: Number(progress.toFixed(4)),
    aboutOpacity,
    aboutScale,
    aboutTranslateY,
    dividerOpacity,
    dividerScaleX,
    auraOpacity,
    auraScale,
    layers,
  };
}

export interface ClientReviewInput {
  name: string;
  role: string;
  rating: number;
  comment: string;
}

export interface ClientReviewValidationResult {
  valid: boolean;
  errors: Partial<Record<'name' | 'comment', string>>;
}

export interface LiveClientReviewItem {
  id: string;
  title: string;
  description: string;
  name: string;
  role: string;
  rating: number;
  isLiveUserReview: true;
}

export const MAX_LIVE_REVIEW_LENGTH = 320;

const DISALLOWED_REVIEW_PATTERN =
  /(https?:\/\/|\bwww\.|\b(?:fuck(?:ing|ed|er)?|shit(?:ty)?|bitch(?:es)?|asshole|bastard|cunt|dickhead|whore|slut|motherfucker|bullshit)\b)/i;

export function containsDisallowedReviewContent(text: string): boolean {
  return DISALLOWED_REVIEW_PATTERN.test(text);
}

export function validateClientReview(input: ClientReviewInput): ClientReviewValidationResult {
  const errors: Partial<Record<'name' | 'comment', string>> = {};
  const trimmedName = input.name.trim();
  const trimmedRole = input.role.trim();
  const trimmedComment = input.comment.trim();

  if (trimmedName.length < 2) {
    errors.name = 'Enter your name (at least 2 characters).';
  } else if (containsDisallowedReviewContent(trimmedName)) {
    errors.name = 'Please avoid links or offensive language in your name.';
  }
  if (trimmedComment.length < 10) {
    errors.comment = 'Write at least 10 characters for your review.';
  } else if (trimmedComment.length > MAX_LIVE_REVIEW_LENGTH) {
    errors.comment = `Please keep your review under ${MAX_LIVE_REVIEW_LENGTH} characters.`;
  } else if (
    containsDisallowedReviewContent(trimmedComment) ||
    containsDisallowedReviewContent(trimmedRole)
  ) {
    errors.comment = 'Please keep your review respectful without links or offensive language.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function buildClientReviewRecord(
  input: ClientReviewInput,
  timestampMs = Date.now()
): LiveClientReviewItem {
  const clampedRating = Math.max(1, Math.min(5, Math.round(Number(input.rating) || 5)));
  const cleanRole = input.role.trim();
  return {
    id: `live-review-${timestampMs}`,
    title: cleanRole || 'Client Review',
    description: input.comment.trim(),
    name: input.name.trim(),
    role: cleanRole,
    rating: clampedRating,
    isLiveUserReview: true,
  };
}

export function parseStoredLiveReviews(rawJson: string | null): LiveClientReviewItem[] {
  if (!rawJson) return [];
  try {
    const parsed = JSON.parse(rawJson);
    if (!Array.isArray(parsed)) return [];
    const results: LiveClientReviewItem[] = [];
    for (const entry of parsed) {
      if (!entry || typeof entry !== 'object') continue;
      const obj = entry as Record<string, unknown>;
      const name = typeof obj.name === 'string' ? obj.name.trim() : '';
      const description = typeof obj.description === 'string' ? obj.description.trim() : '';
      if (name.length < 2 || description.length < 10) continue;
      const id =
        typeof obj.id === 'string' && obj.id.trim()
          ? obj.id.trim()
          : `live-review-${results.length + 1}`;
      const role = typeof obj.role === 'string' ? obj.role.trim() : '';
      if (
        containsDisallowedReviewContent(name) ||
        containsDisallowedReviewContent(description) ||
        containsDisallowedReviewContent(role)
      ) {
        continue;
      }
      const ratingRaw = typeof obj.rating === 'number' ? obj.rating : 5;
      const rating = Math.max(1, Math.min(5, Math.round(ratingRaw)));
      results.push({
        id,
        title: role || 'Client Review',
        description,
        name,
        role,
        rating,
        isLiveUserReview: true,
      });
    }
    return results;
  } catch {
    return [];
  }
}

export function buildReviewGmailUrl(
  review: Pick<LiveClientReviewItem, 'name' | 'role' | 'rating' | 'description'>,
  recipientEmail: string
): string {
  const subject = `Portfolio Review from ${review.name} (${review.rating}/5★)`;
  const bodyLines = [
    'Hi Rakesh,',
    '',
    `Here is my review after viewing your portfolio:`,
    `"${review.description}"`,
    '',
    `Name: ${review.name}`,
    review.role ? `Project / Role: ${review.role}` : null,
    `Rating: ${review.rating} / 5`,
  ].filter(Boolean);
  return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
    recipientEmail
  )}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyLines.join('\n'))}`;
}

