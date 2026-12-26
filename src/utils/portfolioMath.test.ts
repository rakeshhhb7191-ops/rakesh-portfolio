import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildClientReviewRecord,
  buildInquiryLinks,
  buildReviewGmailUrl,
  cardPose,
  clamp01,
  clampDeckPosition,
  clampSeekProgress,
  classifyCursorZone,
  computeAboutToFollowTransition,
  computeArcActiveIndex,
  computeArcMetrics,
  computeCaseDescStagger,
  computeCircularOffset,
  computeCoverTransform,
  computeFramePose,
  computeHeroOverlayLayout,
  computeHeroSubjectMotion,
  computeHeroSubjectPointerTarget,
  computeHeroToWorkLaptopOrigin,
  computeInfiniteWallTileMetrics,
  computeIntroCount,
  computeLaptopTilt,
  computeLocalHoverTilt,
  computeMobileHeroSubjectPointerTarget,
  computePhoneHeroLayout,
  computeQuadMatrix3d,
  computeSocialSlideTransform,
  computeTransitionProgress,
  deckAdvance,
  fallAngle,
  formatCaseCounter,
  formatTimecode,
  HERO_DESK_LAPTOP_SCREEN_QUAD,
  isAutoplayNotAllowedError,
  isDeckCardVisibleIndex,
  lerpValue,
  normalizeMediaVideoUrl,
  parseStoredLiveReviews,
  resolveSocialFolderIndex,
  resolveTumbleVideoMuted,
  shouldPlayCarouselVideo,
  stepCaseIndex,
  stepPortfolioStage,
  stepSocialFolderIndex,
  validateClientReview,
  containsDisallowedReviewContent,
  validateProjectInquiry,
  wrapArcAngle,
  wrapDeckIndex,
  wrapInfiniteGridCoord,
  wrapSlideIndex,
} from './portfolioMath';

test('desktop hero pose fits 1440x810 composition cleanly across 1024-1440px viewports without clipping', () => {
  for (const vp of [
    { width: 1440, height: 900 },
    { width: 1366, height: 768 },
    { width: 1024, height: 768 },
  ]) {
    const pose = computeFramePose('hero', vp);
    assert.equal(pose.isMobile, false);
    assert.ok(pose.x >= -0.01 && pose.x + 1440 * pose.scale <= vp.width + 0.01);
    assert.ok(pose.y >= -0.01 && pose.y + 810 * pose.scale <= vp.height + 0.01);
  }
});

test('desktop case pose fits laptop cleanly on the left side inside 1024x768, 1366x768, and 1440x900', () => {
  for (const vp of [
    { width: 1440, height: 900 },
    { width: 1366, height: 768 },
    { width: 1024, height: 768 },
  ]) {
    const pose = computeFramePose('case', vp);
    assert.equal(pose.isMobile, false);
    const laptopLeftOnScreen = pose.x + 202 * pose.scale;
    const laptopRightOnScreen = pose.x + 1238 * pose.scale;
    const laptopTopOnScreen = pose.y + 79 * pose.scale;
    const laptopBottomOnScreen = pose.y + 762 * pose.scale;
    assert.ok(laptopLeftOnScreen >= 0);
    assert.ok(laptopRightOnScreen <= vp.width);
    assert.ok(laptopTopOnScreen >= 0);
    assert.ok(laptopBottomOnScreen <= vp.height);
  }
});

test('mobile hero and case poses keep full subject, desk, and 1036x683 laptop unclipped at 320px and 375px', () => {
  for (const vp of [
    { width: 320, height: 568 },
    { width: 375, height: 812 },
    { width: 390, height: 844 },
  ]) {
    const hero = computeFramePose('hero', vp);
    assert.equal(hero.isMobile, true);
    assert.ok(hero.x >= 0);
    assert.ok(hero.x + 1440 * hero.scale <= vp.width + 0.01);
    assert.ok(hero.y >= 100);
    assert.ok(Math.abs(hero.y + 810 * hero.scale - vp.height) < 0.5);

    const casePose = computeFramePose('case', vp, { ticketHeight: 150, descHeight: 74 });
    assert.equal(casePose.isMobile, true);
    const laptopLeft = casePose.x + 202 * casePose.scale;
    const laptopRight = casePose.x + 1238 * casePose.scale;
    const laptopTop = casePose.y + 79 * casePose.scale;
    const laptopBottom = casePose.y + 762 * casePose.scale;
    assert.ok(laptopLeft >= 0, `expected laptopLeft >= 0 at ${vp.width}, got ${laptopLeft}`);
    assert.ok(laptopRight <= vp.width + 0.01, `expected laptopRight <= ${vp.width}, got ${laptopRight}`);
    assert.ok(laptopTop >= 250, `expected laptopTop below overlay UI at ${vp.width}, got ${laptopTop}`);
    assert.ok(laptopBottom <= vp.height - 50, `expected laptopBottom above bottom nav at ${vp.width}, got ${laptopBottom}`);
  }
});

test('hero overlay layout keeps badge inside visible frame bounds', () => {
  const pose = computeFramePose('hero', { width: 1440, height: 900 });
  const layout = computeHeroOverlayLayout(pose, { width: 1440, height: 900 });
  assert.ok(layout.badgeLeft <= 1038);
  assert.ok(layout.badgeTop <= -105);
});

test('stepCaseIndex handles hero return on prev from first case and wraps on next', () => {
  assert.deepEqual(stepCaseIndex(0, 'prev', 3), { action: 'hero' });
  assert.deepEqual(stepCaseIndex(1, 'prev', 3), { action: 'case', nextIndex: 0 });
  assert.deepEqual(stepCaseIndex(0, 'next', 3), { action: 'case', nextIndex: 1 });
  assert.deepEqual(stepCaseIndex(2, 'next', 3), { action: 'case', nextIndex: 0 });
});

test('formatCaseCounter formats zero-padded indices', () => {
  assert.equal(formatCaseCounter(0, 3), '01 / 03');
  assert.equal(formatCaseCounter(2, 3), '03 / 03');
});

test('validateProjectInquiry rejects invalid fields and accepts complete inquiry', () => {
  const bad = validateProjectInquiry({
    name: 'A',
    email: 'not-an-email',
    scope: 'Motion Design',
    timeline: '2–4 weeks',
    brief: 'hi',
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.name);
  assert.ok(bad.errors.email);
  assert.ok(bad.errors.brief);

  const good = validateProjectInquiry({
    name: 'Aarav Mehta',
    email: 'aarav@studio.co',
    scope: '3D Product Film',
    timeline: '2–4 weeks',
    brief: 'Looking for a 30-second launch film with tactile lighting.',
  });
  assert.equal(good.valid, true);
  assert.deepEqual(good.errors, {});
});

test('buildInquiryLinks formats encoded Gmail compose, mailto fallback, and WhatsApp links', () => {
  const links = buildInquiryLinks(
    {
      name: 'Rohan Nair',
      email: 'rohan@agency.in',
      scope: 'Web & Motion Design',
      timeline: '',
      brief: 'Need an interactive launch site with custom 3D hero motion.',
    },
    {
      email: 'rakeshhh.b7191@gmail.com',
      whatsapp: '918951747191',
    }
  );
  assert.equal(links.subject, 'Project Inquiry: Web & Motion Design');
  assert.ok(links.body.includes('Name: Rohan Nair'));
  assert.ok(links.body.includes('Email: rohan@agency.in'));
  assert.ok(links.body.includes('Deliverable: Web & Motion Design'));
  assert.ok(links.body.includes('Timeline: Flexible / Not specified'));
  assert.ok(
    links.gmailUrl.startsWith(
      'https://mail.google.com/mail/?view=cm&fs=1&to=rakeshhh.b7191%40gmail.com&su='
    )
  );
  assert.ok(
    links.mailtoUrl.startsWith(
      'mailto:rakeshhh.b7191@gmail.com?subject=Project%20Inquiry%3A%20Web%20%26%20Motion%20Design&body='
    )
  );
  assert.ok(links.whatsappUrl.startsWith('https://wa.me/918951747191?text='));
});

test('computeTransitionProgress tracks dive, video buffering hold, return, and idle completion', () => {
  const idle = computeTransitionProgress({
    transition: 'idle',
    elapsedMs: 0,
    durationMs: 1000,
    videoLoading: false,
  });
  assert.deepEqual(idle, { active: false, percent: 100, isBuffering: false });

  const divingWithLoad = computeTransitionProgress({
    transition: 'dive',
    elapsedMs: 1880,
    durationMs: 1880,
    videoLoading: true,
  });
  assert.deepEqual(divingWithLoad, { active: true, percent: 90, isBuffering: true });

  const bufferingAfterDive = computeTransitionProgress({
    transition: 'idle',
    elapsedMs: 0,
    durationMs: 1880,
    videoLoading: true,
  });
  assert.deepEqual(bufferingAfterDive, { active: true, percent: 90, isBuffering: true });

  const returning = computeTransitionProgress({
    transition: 'return',
    elapsedMs: 1290,
    durationMs: 1290,
    videoLoading: true,
  });
  assert.deepEqual(returning, { active: true, percent: 100, isBuffering: false });
});

test('cursor helpers classify zones, lerp smoothly, and clamp laptop tilt', () => {
  assert.equal(classifyCursorZone('laptop', true), 'laptop');
  assert.equal(classifyCursorZone('coverflow', false), 'coverflow');
  assert.equal(classifyCursorZone('coverflow', true), 'button');
  assert.equal(classifyCursorZone('none', true), 'button');
  assert.equal(classifyCursorZone('none', false), 'default');
  assert.equal(lerpValue(0, 100, 0.25), 25);

  const centered = computeLaptopTilt(0, 0, 2.2);
  assert.deepEqual(centered, { rotateX: 0, rotateY: 0 });

  const clamped = computeLaptopTilt(2, -2, 2.2);
  assert.deepEqual(clamped, { rotateX: 2.2, rotateY: 2.2 });
});

test('CoverFlow helpers wrap 20 slides and compute symmetric 3D transforms', () => {
  assert.equal(wrapSlideIndex(-1, 20), 19);
  assert.equal(wrapSlideIndex(20, 20), 0);
  assert.equal(wrapSlideIndex(5, 20), 5);

  const center = computeCoverTransform(0);
  assert.equal(center.scale, 1);
  assert.equal(center.rotateY, 0);
  assert.equal(center.zIndex, 20);

  const left1 = computeCoverTransform(-1);
  const right1 = computeCoverTransform(1);
  assert.equal(left1.translateX, -right1.translateX);
  assert.equal(left1.rotateY, -right1.rotateY);
  assert.ok(left1.zIndex < center.zIndex);

  const far = computeCoverTransform(5);
  assert.equal(far.visible, false);
  assert.equal(far.opacity, 0);
});

test('CoverflowCarousel circular offset and center-only video playback', () => {
  // Active index 0 on 6-slide loop wraps slides 4 and 5 onto the left side (-2, -1)
  assert.equal(computeCircularOffset(0, 0, 6, true), 0);
  assert.equal(computeCircularOffset(1, 0, 6, true), 1);
  assert.equal(computeCircularOffset(2, 0, 6, true), 2);
  assert.equal(computeCircularOffset(4, 0, 6, true), -2);
  assert.equal(computeCircularOffset(5, 0, 6, true), -1);

  // Active index 5 wraps 0 and 1 onto the right side (+1, +2)
  assert.equal(computeCircularOffset(0, 5, 6, true), 1);
  assert.equal(computeCircularOffset(1, 5, 6, true), 2);
  assert.equal(computeCircularOffset(4, 5, 6, true), -1);

  // Active index 0 on 5-slide loop places all 5 cards symmetrically (-2..+2)
  assert.equal(computeCircularOffset(0, 0, 5, true), 0);
  assert.equal(computeCircularOffset(1, 0, 5, true), 1);
  assert.equal(computeCircularOffset(2, 0, 5, true), 2);
  assert.equal(computeCircularOffset(3, 0, 5, true), -2);
  assert.equal(computeCircularOffset(4, 0, 5, true), -1);

  // Non-looped retains linear offset
  assert.equal(computeCircularOffset(5, 0, 6, false), 5);

  // Center video plays muted only when offset === 0 and not externally paused
  assert.equal(shouldPlayCarouselVideo(0, false, true), true);
  assert.equal(shouldPlayCarouselVideo(1, false, true), false);
  assert.equal(shouldPlayCarouselVideo(-1, false, true), false);
  assert.equal(shouldPlayCarouselVideo(0, true, true), false);
  assert.equal(shouldPlayCarouselVideo(0, false, false), false);
});

test('ArcFlowCarousel geometry, angle wrapping, active index, and 4-case stepping', () => {
  const metrics = computeArcMetrics({
    width: 920,
    height: 598,
    total: 8,
    radiusRatio: 0.85,
    cardRatio: 0.22,
    minCardWidth: 150,
    maxCardWidth: 240,
    cardAspect: 0.66,
    overlap: -0.04,
    arcOffset: 0.54,
  });

  assert.ok(metrics.cardWidth >= 150 && metrics.cardWidth <= 240);
  assert.ok(metrics.cardHeight > metrics.cardWidth);
  assert.ok(metrics.radius >= metrics.cardWidth * 4.2);
  assert.equal(metrics.slotCount % 8, 0);
  assert.ok(metrics.slotCount >= 8);

  const span = metrics.slotCount * metrics.step;
  assert.ok(Math.abs(wrapArcAngle(span + 0.1, span) - 0.1) < 1e-9);
  assert.ok(Math.abs(wrapArcAngle(-span - 0.1, span) - -0.1) < 1e-9);
  assert.ok(wrapArcAngle(span * 0.75, span) < 0);

  assert.equal(computeArcActiveIndex(0, metrics.step, 8), 0);
  assert.equal(computeArcActiveIndex(metrics.step * 2, metrics.step, 8), 2);
  assert.equal(computeArcActiveIndex(-metrics.step, metrics.step, 8), 7);
  assert.equal(computeArcActiveIndex(metrics.step * 9, metrics.step, 8), 1);

  // 4-case portfolio cycle: 0 -> 1 -> 2 -> 3 -> 0
  assert.deepEqual(stepCaseIndex(2, 'next', 4), { action: 'case', nextIndex: 3 });
  assert.deepEqual(stepCaseIndex(3, 'next', 4), { action: 'case', nextIndex: 0 });
  assert.deepEqual(stepCaseIndex(3, 'prev', 4), { action: 'case', nextIndex: 2 });
  assert.equal(formatCaseCounter(2, 4), '03 / 04');
  assert.equal(formatCaseCounter(3, 4), '04 / 04');
});

test('computeHeroToWorkLaptopOrigin maps desk laptop screen position into work showcase transform', () => {
  const desktop = computeHeroToWorkLaptopOrigin({ width: 1440, height: 900 });
  assert.ok(desktop.dx > 200, `expected positive dx from right desk into left work laptop, got ${desktop.dx}`);
  assert.ok(desktop.dy > 100, `expected positive dy from lower desk into center laptop, got ${desktop.dy}`);
  assert.ok(desktop.scale >= 0.22 && desktop.scale <= 0.5);
  assert.ok(desktop.originXPercent > 56 && desktop.originXPercent < 70);
  assert.ok(desktop.originYPercent > 70 && desktop.originYPercent < 84);
});

test('computeQuadMatrix3d returns valid CSS matrix3d for projective screen warp', () => {
  const matrix = computeQuadMatrix3d(320, 200, HERO_DESK_LAPTOP_SCREEN_QUAD);
  assert.ok(matrix.startsWith('matrix3d(') && matrix.endsWith(')'));
  const parts = matrix.slice(9, -1).split(',');
  assert.equal(parts.length, 16);
  for (const val of parts) {
    assert.ok(Number.isFinite(Number(val.trim())), `expected finite matrix value, got ${val}`);
  }
});

test('computeIntroCount eases smoothly and clamps strictly between 0 and 100', () => {
  assert.equal(computeIntroCount(-100, 1250), 0);
  assert.equal(computeIntroCount(0, 1250), 0);
  const mid = computeIntroCount(500, 1250);
  assert.ok(mid > 50 && mid < 95, `expected eased progress >50 at 40% elapsed, got ${mid}`);
  assert.equal(computeIntroCount(1250, 1250), 100);
  assert.equal(computeIntroCount(2400, 1250), 100);
  assert.equal(computeIntroCount(0, 0), 100);
});

test('TumbleDeck pose math wraps indices, computes fall/advance/floor poses accurately', () => {
  assert.equal(clamp01(-0.5), 0);
  assert.equal(clamp01(1.5), 1);
  assert.equal(wrapDeckIndex(-1, 8), 7);
  assert.equal(wrapDeckIndex(9, 8), 1);
  assert.equal(wrapDeckIndex(0, 0), 0);

  assert.equal(fallAngle(0), -0);
  assert.equal(fallAngle(1), -90);
  assert.ok(fallAngle(0.5) < 0 && fallAngle(0.5) > -90);

  assert.equal(deckAdvance(2), 2);
  assert.equal(deckAdvance(2.2), 2);
  assert.ok(deckAdvance(2.6) > 2 && deckAdvance(2.6) < 3);

  const front = cardPose(2, 2, 5);
  assert.deepEqual(front, { angle: 0, z: 0, lift: 0, opacity: 1, flat: false });

  const falling = cardPose(2, 2.35, 5);
  assert.equal(falling.flat, false);
  assert.ok(falling.angle < 0 && falling.angle > -90);
  assert.ok(falling.opacity > 0 && falling.opacity < 1);

  const recentFloor = cardPose(1, 2.2, 5);
  assert.equal(recentFloor.flat, true);
  assert.equal(recentFloor.angle, -90);
  assert.equal(recentFloor.opacity, 0);

  const oldFloor = cardPose(0, 3.2, 5);
  assert.equal(oldFloor.flat, true);
  assert.equal(oldFloor.opacity, 0);

  const backFade = cardPose(7, 2, 5);
  assert.equal(backFade.z, -5);
  assert.equal(backFade.opacity, 1);

  const farBack = cardPose(8, 2, 5);
  assert.equal(farBack.opacity, 0);

  // Bounded 7-card deck never exposes slid cards again in the back stack or phantom negative floor cards
  assert.equal(clampDeckPosition(-2, 7), 0);
  assert.equal(clampDeckPosition(3.5, 7), 3.5);
  assert.equal(clampDeckPosition(9, 7), 6);
  assert.equal(isDeckCardVisibleIndex(-1, 7), false);
  assert.equal(isDeckCardVisibleIndex(0, 7), true);
  assert.equal(isDeckCardVisibleIndex(6, 7), true);
  assert.equal(isDeckCardVisibleIndex(7, 7), false);
});

test('normalizeMediaVideoUrl and resolveTumbleVideoMuted support Drive share links, audio, and silent clips', () => {
  assert.equal(
    normalizeMediaVideoUrl('https://drive.google.com/file/d/1AbCdEfGhIjK/view?usp=sharing'),
    'https://drive.google.com/uc?export=download&id=1AbCdEfGhIjK'
  );
  assert.equal(
    normalizeMediaVideoUrl('https://drive.google.com/open?id=9XyZ_123'),
    'https://drive.google.com/uc?export=download&id=9XyZ_123'
  );
  assert.equal(normalizeMediaVideoUrl('/assets/aerial/drone-01.mp4'), '/assets/aerial/drone-01.mp4');
  assert.equal(normalizeMediaVideoUrl('   '), undefined);

  // Silent clip stays muted regardless of preference
  assert.equal(resolveTumbleVideoMuted(false, false, false), true);
  // Audio clip plays unmuted when unblocked and not manually muted
  assert.equal(resolveTumbleVideoMuted(true, false, false), false);
  // Audio clip falls back to muted automatically if browser blocks unmuted autoplay
  assert.equal(resolveTumbleVideoMuted(true, false, true), true);
  // Respects user mute toggle
  assert.equal(resolveTumbleVideoMuted(true, true, false), true);

  // Only NotAllowedError marks autoplay audio as blocked; AbortError does not
  assert.equal(isAutoplayNotAllowedError({ name: 'NotAllowedError' }), true);
  assert.equal(isAutoplayNotAllowedError({ name: 'AbortError' }), false);
  assert.equal(isAutoplayNotAllowedError(null), false);
});

test('7-case navigation stepping and video timeline timecode helpers', () => {
  assert.equal(formatCaseCounter(4, 7), '05 / 07');
  assert.equal(formatCaseCounter(5, 7), '06 / 07');
  assert.equal(formatCaseCounter(6, 7), '07 / 07');
  assert.deepEqual(stepCaseIndex(3, 'next', 7), { action: 'case', nextIndex: 4 });
  assert.deepEqual(stepCaseIndex(6, 'next', 7), { action: 'case', nextIndex: 0 });
  assert.deepEqual(stepCaseIndex(4, 'prev', 7), { action: 'case', nextIndex: 3 });

  assert.equal(formatTimecode(0), '00:00');
  assert.equal(formatTimecode(18.7), '00:18');
  assert.equal(formatTimecode(65), '01:05');
  assert.equal(formatTimecode(NaN), '00:00');
  assert.equal(clampSeekProgress(-0.2), 0);
  assert.equal(clampSeekProgress(0.45), 0.45);
  assert.equal(clampSeekProgress(1.6), 1);
});

test('infinite drag wall supports horizontal and vertical aspect metrics and seamless wrapping', () => {
  const horiz = computeInfiniteWallTileMetrics('horizontal');
  assert.ok(horiz.width > horiz.height);
  assert.equal(horiz.width, 312);
  assert.equal(horiz.height, 176);

  const horiz43 = computeInfiniteWallTileMetrics('horizontal', 4 / 3);
  assert.equal(horiz43.width, 312);
  assert.equal(horiz43.height, 234);

  const vert = computeInfiniteWallTileMetrics('vertical');
  assert.ok(vert.height > vert.width);
  assert.equal(vert.width, 184);
  assert.equal(vert.height, 327);

  const vert916 = computeInfiniteWallTileMetrics('vertical', 9 / 16);
  assert.equal(vert916.width, 184);
  assert.equal(vert916.height, 327);

  assert.equal(wrapInfiniteGridCoord(0, 1000), 0);
  assert.equal(wrapInfiniteGridCoord(-250, 1000), -250);
  assert.equal(wrapInfiniteGridCoord(-500, 1000), 0);
  assert.equal(wrapInfiniteGridCoord(-550, 1000), -50);
  assert.equal(wrapInfiniteGridCoord(50, 1000), -450);
  assert.equal(wrapInfiniteGridCoord(-400, 1500, 3), -400);
  assert.equal(wrapInfiniteGridCoord(-520, 1500, 3), -20);
});

test('computeHeroSubjectMotion and pointer target only activate inside subject hover zone', () => {
  const neutral = computeHeroSubjectMotion(0, 0, 0);
  assert.deepEqual(neutral, {
    shiftX: 0,
    shiftY: 0,
    bgShiftX: 0,
    bgShiftY: 0,
    rotateX: 0,
    rotateY: 0,
    auraX: 0,
    auraY: 0,
    glowOpacity: 0.58,
    scale: 1,
  });

  const activeRight = computeHeroSubjectMotion(0.5, -0.5, 1);
  assert.equal(activeRight.shiftX, 16);
  assert.equal(activeRight.shiftY, -10);
  assert.equal(activeRight.bgShiftX, -4);
  assert.equal(activeRight.bgShiftY, 2.5);
  assert.equal(activeRight.rotateX, 3.25);
  assert.equal(activeRight.rotateY, 5);
  assert.equal(activeRight.auraX, -2);
  assert.equal(activeRight.auraY, 1.5);
  assert.equal(activeRight.glowOpacity, 0.94);
  assert.equal(activeRight.scale, 1.025);

  // Opposing directions subtly separate subject, brushed yellow border, and background studio plate
  assert.ok(activeRight.shiftX > 0 && activeRight.bgShiftX < 0 && activeRight.auraX < 0);
  assert.ok(activeRight.glowOpacity > neutral.glowOpacity && activeRight.glowOpacity <= 0.96);

  // Out-of-range inputs clamp strictly to [-0.5, 0.5] and proximity [0, 1]
  const clamped = computeHeroSubjectMotion(4, -4, 5);
  assert.deepEqual(clamped, activeRight);

  // Non-finite inputs fall back safely to neutral
  const safeFallback = computeHeroSubjectMotion(Number.NaN, Number.POSITIVE_INFINITY, Number.NaN);
  assert.deepEqual(safeFallback, neutral);

  // Pointer target stays completely inactive outside Rakesh's cutout zone or when over UI controls
  assert.deepEqual(computeHeroSubjectPointerTarget(0.85, 0.5), {
    active: false,
    normX: 0,
    normY: 0,
    proximity: 0,
  });
  assert.deepEqual(computeHeroSubjectPointerTarget(0.41, 0.05), {
    active: false,
    normX: 0,
    normY: 0,
    proximity: 0,
  });
  assert.deepEqual(computeHeroSubjectPointerTarget(0.41, 0.55, true), {
    active: false,
    normX: 0,
    normY: 0,
    proximity: 0,
  });

  // Inside Rakesh's cutout zone activates smoothly with centered coordinates
  const centeredHover = computeHeroSubjectPointerTarget(0.41, 0.55, false);
  assert.deepEqual(centeredHover, { active: true, normX: 0, normY: 0, proximity: 1 });

  const leftShoulderHover = computeHeroSubjectPointerTarget(0.2, 0.35, false);
  assert.equal(leftShoulderHover.active, true);
  assert.ok(leftShoulderHover.normX < 0 && leftShoulderHover.normY < 0);
  assert.equal(leftShoulderHover.proximity, 1);

  assert.deepEqual(computeLocalHoverTilt(0.5, 0.5, 7, 5), {
    shiftX: 0,
    shiftY: 0,
    rotateX: 0,
    rotateY: 0,
  });
  assert.deepEqual(computeLocalHoverTilt(1.5, -0.5, 7, 5), {
    shiftX: 5,
    shiftY: -5,
    rotateX: 7,
    rotateY: 7,
  });
  assert.deepEqual(computeLocalHoverTilt(Number.NaN, 0.5, 7, 5), {
    shiftX: 0,
    shiftY: 0,
    rotateX: 0,
    rotateY: 0,
  });

  const folders = [
    { id: 'praanaartbeats' },
    { id: 'focal-flux' },
    { id: 'rakeshexplains' },
  ];
  assert.equal(resolveSocialFolderIndex(folders, null), -1);
  assert.equal(resolveSocialFolderIndex(folders, 'unknown'), -1);
  assert.equal(resolveSocialFolderIndex(folders, 'praanaartbeats'), 0);
  assert.equal(resolveSocialFolderIndex(folders, 'focal-flux'), 1);
  assert.equal(resolveSocialFolderIndex(folders, 'rakeshexplains'), 2);
  assert.equal(stepSocialFolderIndex(-1, 1, 3), 0);
  assert.equal(stepSocialFolderIndex(-1, -1, 3), 2);
  assert.equal(stepSocialFolderIndex(2, 1, 3), 0);
  assert.equal(stepSocialFolderIndex(0, -1, 3), 2);

  const landscapeCenter = computeSocialSlideTransform(0, 'landscape', 'landscape', false);
  assert.equal(landscapeCenter.width, 624);
  assert.equal(landscapeCenter.height, 368);
  assert.equal(landscapeCenter.translateX, 0);
  assert.equal(landscapeCenter.scale, 1);

  const portraitBesideLandscape = computeSocialSlideTransform(1, 'landscape', 'portrait', false);
  assert.equal(portraitBesideLandscape.width, 276);
  assert.ok(portraitBesideLandscape.translateX > 320);
  assert.ok(portraitBesideLandscape.scale < 0.8);

  const portraitReduced = computeSocialSlideTransform(-1, 'portrait', 'portrait', true);
  assert.equal(portraitReduced.rotateY, 0);
  assert.equal(portraitReduced.translateZ, 0);
  assert.equal(portraitReduced.translateX, -214);
});

test('stepPortfolioStage transitions past Case 07 to Clients, About, and unified Hire Me stage, and returns cleanly on prev', () => {
  assert.deepEqual(stepPortfolioStage('hero', 0, 'next', 7), { mode: 'case', nextIndex: 0 });
  assert.deepEqual(stepPortfolioStage('hero', 0, 'prev', 7), { mode: 'hero', nextIndex: 0 });
  assert.deepEqual(stepPortfolioStage('case', 0, 'prev', 7), { mode: 'hero', nextIndex: 0 });
  assert.deepEqual(stepPortfolioStage('case', 5, 'next', 7), { mode: 'case', nextIndex: 6 });
  assert.deepEqual(stepPortfolioStage('case', 6, 'next', 7), { mode: 'clients', nextIndex: 6 });
  assert.deepEqual(stepPortfolioStage('clients', 6, 'prev', 7), { mode: 'case', nextIndex: 6 });
  assert.deepEqual(stepPortfolioStage('clients', 6, 'next', 7), { mode: 'about', nextIndex: 6 });
  assert.deepEqual(stepPortfolioStage('about', 6, 'next', 7), { mode: 'hire', nextIndex: 6 });
  assert.deepEqual(stepPortfolioStage('about', 6, 'prev', 7), { mode: 'clients', nextIndex: 6 });
  assert.deepEqual(stepPortfolioStage('hire', 6, 'next', 7), { mode: 'hire', nextIndex: 6 });
  assert.deepEqual(stepPortfolioStage('hire', 6, 'prev', 7), { mode: 'about', nextIndex: 6 });
  assert.deepEqual(stepPortfolioStage('case', 0, 'next', 0), { mode: 'hero', nextIndex: 0 });
});

test('computeFramePose treats clients, about, hire, and follow modes identically to hero for viewport scaling', () => {
  const desktopHero = computeFramePose('hero', { width: 1440, height: 900 });
  const desktopClients = computeFramePose('clients', { width: 1440, height: 900 });
  const desktopAbout = computeFramePose('about', { width: 1440, height: 900 });
  const desktopHire = computeFramePose('hire', { width: 1440, height: 900 });
  const desktopFollow = computeFramePose('follow', { width: 1440, height: 900 });
  assert.deepEqual(desktopClients, desktopHero);
  assert.deepEqual(desktopAbout, desktopHero);
  assert.deepEqual(desktopHire, desktopHero);
  assert.deepEqual(desktopFollow, desktopHero);

  const mobileHero = computeFramePose('hero', { width: 390, height: 844 });
  const mobileClients = computeFramePose('clients', { width: 390, height: 844 });
  const mobileAbout = computeFramePose('about', { width: 390, height: 844 });
  const mobileHire = computeFramePose('hire', { width: 390, height: 844 });
  const mobileFollow = computeFramePose('follow', { width: 390, height: 844 });
  assert.deepEqual(mobileClients, mobileHero);
  assert.deepEqual(mobileAbout, mobileHero);
  assert.deepEqual(mobileHire, mobileHero);
  assert.deepEqual(mobileFollow, mobileHero);
});

test('computeCaseDescStagger computes directional staggered slide-fade timings for case switches', () => {
  const nextOut0 = computeCaseDescStagger(0, 'next', 'out');
  const nextOut1 = computeCaseDescStagger(1, 'next', 'out');
  assert.equal(nextOut0.fromY, 0);
  assert.equal(nextOut0.toY, -10);
  assert.ok(nextOut1.delayMs > nextOut0.delayMs);

  const nextIn0 = computeCaseDescStagger(0, 'next', 'in', false);
  const nextIn1 = computeCaseDescStagger(1, 'next', 'in', false);
  const nextIn2 = computeCaseDescStagger(2, 'next', 'in', false);
  assert.equal(nextIn0.fromY, 12);
  assert.equal(nextIn1.fromY, 16);
  assert.equal(nextIn2.fromY, 12);
  assert.equal(nextIn0.toY, 0);
  assert.ok(nextIn0.delayMs < nextIn1.delayMs && nextIn1.delayMs < nextIn2.delayMs);

  const prevOut0 = computeCaseDescStagger(0, 'prev', 'out');
  const prevIn1 = computeCaseDescStagger(1, 'prev', 'in', false);
  assert.equal(prevOut0.toY, 10);
  assert.equal(prevIn1.fromY, -16);
  assert.equal(prevIn1.toY, 0);

  const firstEntryIn0 = computeCaseDescStagger(0, 'next', 'in', true);
  assert.ok(firstEntryIn0.delayMs > nextIn0.delayMs);
});

test('computePhoneHeroLayout activates strictly below 768px with 55-65% portrait height and full-width wordmark', () => {
  for (const vp of [
    { width: 320, height: 568 },
    { width: 375, height: 667 },
    { width: 390, height: 844 },
    { width: 430, height: 932 },
    { width: 767, height: 900 },
  ]) {
    const layout = computePhoneHeroLayout(vp);
    assert.equal(layout.active, true);
    const ratio = layout.portraitVisibleHeightPx / vp.height;
    assert.ok(
      ratio >= 0.55 && ratio <= 0.65,
      `expected visible portrait ratio in [0.55, 0.65] at ${vp.width}x${vp.height}, got ${ratio}`
    );
    assert.ok(layout.portraitImageHeightPx > layout.portraitVisibleHeightPx);
    assert.ok(layout.wordmarkSizePx >= 60);
    assert.ok(layout.headlineGapPx >= 12 && layout.headlineGapPx <= 28);
    assert.ok(layout.bottomScrimHeightPx >= 104);
  }

  for (const vp of [
    { width: 768, height: 1024 },
    { width: 820, height: 1180 },
    { width: 1440, height: 900 },
  ]) {
    assert.equal(computePhoneHeroLayout(vp).active, false);
  }
});

test('computeMobileHeroSubjectPointerTarget activates centered portrait cursor hover and respects bounds', () => {
  assert.deepEqual(computeMobileHeroSubjectPointerTarget(0.5, 0.48, false), {
    active: true,
    normX: 0,
    normY: 0,
    proximity: 1,
  });

  const rightTilt = computeMobileHeroSubjectPointerTarget(0.75, 0.25, false);
  assert.equal(rightTilt.active, true);
  assert.ok(rightTilt.normX > 0 && rightTilt.normY < 0);
  assert.equal(rightTilt.proximity, 1);

  assert.deepEqual(computeMobileHeroSubjectPointerTarget(0.05, 0.5, false), {
    active: false,
    normX: 0,
    normY: 0,
    proximity: 0,
  });

  assert.deepEqual(computeMobileHeroSubjectPointerTarget(0.5, 0.5, true), {
    active: false,
    normX: 0,
    normY: 0,
    proximity: 0,
  });
});

test('computeAboutToFollowTransition orchestrates scroll progress from About into Follow across states', () => {
  // Follow completely below fold -> progress 0 and About stays 100% crisp
  const beforeFold = computeAboutToFollowTransition({
    boundaryY: 920,
    containerHeight: 900,
    remainingScroll: 700,
  });
  assert.equal(beforeFold.progress, 0);
  assert.equal(beforeFold.aboutOpacity, 1);
  assert.equal(beforeFold.aboutScale, 1);
  assert.equal(beforeFold.aboutTranslateY, 0);
  assert.equal(beforeFold.layers[0].opacity, 0);
  assert.equal(beforeFold.layers[4].opacity, 0);

  // Mid-scroll -> divider and earlier Follow layers lead later layers while About recedes gently
  const midScroll = computeAboutToFollowTransition({
    boundaryY: 460,
    containerHeight: 900,
    remainingScroll: 300,
  });
  assert.ok(midScroll.progress > 0.45 && midScroll.progress < 0.75);
  assert.ok(midScroll.aboutOpacity < 1 && midScroll.aboutOpacity >= 0.44);
  assert.ok(midScroll.aboutScale < 1 && midScroll.aboutTranslateY < 0);
  assert.ok(midScroll.dividerScaleX > 0.9);
  assert.ok(midScroll.layers[0].opacity > midScroll.layers[4].opacity);
  assert.ok(midScroll.layers[1].translateY >= 0 && midScroll.layers[1].scale <= 1);

  // Reached Follow section / bottom of scroll -> everything settled crisp at 1
  const settledAtBottom = computeAboutToFollowTransition({
    boundaryY: 360,
    containerHeight: 900,
    remainingScroll: 8,
  });
  assert.equal(settledAtBottom.progress, 1);
  assert.equal(settledAtBottom.dividerOpacity, 1);
  assert.equal(settledAtBottom.dividerScaleX, 1);
  settledAtBottom.layers.forEach((layer) => {
    assert.equal(layer.opacity, 1);
    assert.equal(layer.translateY, 0);
    assert.equal(layer.scale, 1);
  });

  // Reduced motion or forced settled ticket state -> no partial opacity or offset
  const reduced = computeAboutToFollowTransition({
    boundaryY: 600,
    containerHeight: 900,
    reducedMotion: true,
  });
  assert.equal(reduced.aboutOpacity, 1);
  assert.equal(reduced.aboutScale, 1);
  reduced.layers.forEach((layer) => {
    assert.equal(layer.opacity, 1);
    assert.equal(layer.translateY, 0);
    assert.equal(layer.scale, 1);
  });
});

test('validateClientReview, buildClientReviewRecord, and parseStoredLiveReviews handle live reviews safely', () => {
  const invalid = validateClientReview({ name: 'A', role: '', rating: 5, comment: 'Too short' });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.name);
  assert.ok(invalid.errors.comment);

  const valid = validateClientReview({
    name: '  Kiran Shetty  ',
    role: '  FPV Film  ',
    rating: 6,
    comment: '  Loved the pacing and aerial transitions across the whole reel!  ',
  });
  assert.equal(valid.valid, true);

  const built = buildClientReviewRecord(
    {
      name: '  Kiran Shetty  ',
      role: '  FPV Film  ',
      rating: 6,
      comment: '  Loved the pacing and aerial transitions across the whole reel!  ',
    },
    1700000000000
  );
  assert.equal(built.id, 'live-review-1700000000000');
  assert.equal(built.name, 'Kiran Shetty');
  assert.equal(built.role, 'FPV Film');
  assert.equal(built.rating, 5);
  assert.equal(built.isLiveUserReview, true);

  assert.deepEqual(parseStoredLiveReviews('not-json'), []);
  const restored = parseStoredLiveReviews(JSON.stringify([built, { name: 'x', description: 'bad' }]));
  assert.equal(restored.length, 1);
  assert.equal(restored[0].name, 'Kiran Shetty');

  const gmail = buildReviewGmailUrl(built, 'rakeshhh.b7191@gmail.com');
  assert.ok(gmail.includes('to=rakeshhh.b7191%40gmail.com'));
  assert.ok(gmail.includes('Kiran%20Shetty'));

  assert.equal(containsDisallowedReviewContent('Great 3D logo work!'), false);
  const spamReview = validateClientReview({
    name: 'Visitor',
    role: '',
    rating: 5,
    comment: 'Check out my website https://spam-site.example right now!',
  });
  assert.equal(spamReview.valid, false);
  assert.ok(spamReview.errors.comment);
});

