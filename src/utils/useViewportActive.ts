import { useEffect, useState, useSyncExternalStore } from 'react';

const preloadedImageUrls = new Set<string>();

function subscribeTabVisibility(callback: () => void): () => void {
  if (typeof document === 'undefined') return () => {};
  document.addEventListener('visibilitychange', callback);
  return () => document.removeEventListener('visibilitychange', callback);
}

function getTabHiddenSnapshot(): boolean {
  return typeof document === 'undefined' ? false : Boolean(document.hidden);
}

/** Returns true while the browser tab is hidden so background audio/loops pause automatically. */
export function useIsTabHidden(): boolean {
  return useSyncExternalStore(subscribeTabVisibility, getTabHiddenSnapshot, () => false);
}

/**
 * Tracks whether a section is near the active viewport (respecting custom scroll containers and tab visibility).
 */
export function useIsNearViewport(
  targetRef: React.RefObject<HTMLElement | null>,
  enabled: boolean,
  scrollRootRef?: React.RefObject<HTMLElement | null>,
  rootMargin = '160px 0px'
): boolean {
  const tabHidden = useIsTabHidden();
  const [inViewport, setInViewport] = useState(true);

  useEffect(() => {
    if (!enabled) {
      setInViewport(false);
      return;
    }

    const target = targetRef.current;
    if (!target || typeof IntersectionObserver === 'undefined') {
      setInViewport(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setInViewport(entry.isIntersecting);
        }
      },
      {
        root: scrollRootRef?.current ?? null,
        rootMargin,
        threshold: 0,
      }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [enabled, rootMargin, scrollRootRef, targetRef]);

  return enabled && !tabHidden && inViewport;
}

/** Warm-decodes adjacent carousel image URLs once per session so step transitions stay instant. */
export function preloadMediaImages(urls: Array<string | undefined | null>): void {
  if (typeof Image === 'undefined') return;
  for (const raw of urls) {
    if (!raw) continue;
    const url = raw.trim();
    if (!url || preloadedImageUrls.has(url)) continue;
    if (preloadedImageUrls.size > 160) {
      preloadedImageUrls.clear();
    }
    preloadedImageUrls.add(url);
    const img = new Image();
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    img.src = url;
  }
}

/** Stops playback and releases a video decoder slot when a showcase unmounts or switches away. */
export function releaseVideoElement(vid: HTMLVideoElement | null): void {
  if (!vid) return;
  try {
    if (!vid.paused) vid.pause();
    vid.muted = true;
    if (vid.hasAttribute('src')) {
      vid.removeAttribute('src');
      vid.load();
    }
  } catch {
    // Ignore media teardown errors in synthetic/headless environments
  }
}
