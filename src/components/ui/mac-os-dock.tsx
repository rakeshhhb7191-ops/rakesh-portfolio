'use client';

import React, { useState, useRef, useCallback, useEffect } from 'react';
import gsap from 'gsap';

export interface DockApp {
  id: string;
  name: string;
  icon?: string;
  iconNode?: React.ReactNode;
  bgGradient?: string;
  accentColor?: string;
}

export interface MacOSDockProps {
  apps: DockApp[];
  onAppClick: (appId: string) => void;
  openApps?: string[];
  className?: string;
  ariaLabel?: string;
  embedded?: boolean;
  tone?: 'dark' | 'light';
}

export const MacOSDock: React.FC<MacOSDockProps> = ({
  apps,
  onAppClick,
  openApps = [],
  className = '',
  ariaLabel = 'Skills navigation dock',
  embedded = false,
  tone = 'dark',
}) => {
  const [mouseX, setMouseX] = useState<number | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [currentScales, setCurrentScales] = useState<number[]>(() => apps.map(() => 1));
  const [currentPositions, setCurrentPositions] = useState<number[]>([]);
  const scalesRef = useRef<number[]>(apps.map(() => 1));
  const positionsRef = useRef<number[]>([]);
  const dockRef = useRef<HTMLDivElement>(null);
  const iconRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const animationFrameRef = useRef<number | undefined>(undefined);
  const lastMouseMoveTime = useRef<number>(0);

  // Responsive size calculations based on viewport (or constant virtual size when embedded inside the 920x598 laptop screen)
  const getResponsiveConfig = useCallback(() => {
    if (embedded) {
      return {
        baseIconSize: 38,
        maxScale: 1.48,
        effectWidth: 165,
      };
    }

    if (typeof window === 'undefined') {
      return { baseIconSize: 52, maxScale: 1.54, effectWidth: 210 };
    }

    const smallerDimension = Math.min(window.innerWidth, window.innerHeight);

    if (smallerDimension < 480) {
      return {
        baseIconSize: 34,
        maxScale: 1.38,
        effectWidth: 135,
      };
    } else if (smallerDimension < 768) {
      return {
        baseIconSize: 44,
        maxScale: 1.46,
        effectWidth: 175,
      };
    } else if (smallerDimension < 980) {
      return {
        baseIconSize: 50,
        maxScale: 1.54,
        effectWidth: 200,
      };
    } else {
      return {
        baseIconSize: 54,
        maxScale: 1.58,
        effectWidth: 220,
      };
    }
  }, [embedded]);

  const [config, setConfig] = useState(getResponsiveConfig);
  const { baseIconSize, maxScale, effectWidth } = config;
  const minScale = 1.0;
  const baseSpacing = embedded ? 7 : Math.max(4, Math.round(baseIconSize * 0.14));

  useEffect(() => {
    setConfig(getResponsiveConfig());
    const handleResize = () => {
      setConfig(getResponsiveConfig());
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [getResponsiveConfig]);

  // Authentic macOS cosine magnification formula
  const calculateTargetMagnification = useCallback(
    (mousePosition: number | null) => {
      if (mousePosition === null) {
        return apps.map(() => minScale);
      }

      return apps.map((_, index) => {
        const normalIconCenter =
          index * (baseIconSize + baseSpacing) + baseIconSize / 2;
        const minX = mousePosition - effectWidth / 2;
        const maxX = mousePosition + effectWidth / 2;

        if (normalIconCenter < minX || normalIconCenter > maxX) {
          return minScale;
        }

        const theta = ((normalIconCenter - minX) / effectWidth) * 2 * Math.PI;
        const capped = Math.min(Math.max(theta, 0), 2 * Math.PI);
        const scaleFactor = (1 - Math.cos(capped)) / 2;

        return minScale + scaleFactor * (maxScale - minScale);
      });
    },
    [apps, baseIconSize, baseSpacing, effectWidth, maxScale, minScale]
  );

  // Position calculation based on dynamic scaled widths
  const calculatePositions = useCallback(
    (scales: number[]) => {
      let currentX = 0;

      return scales.map((scale) => {
        const scaledWidth = baseIconSize * scale;
        const centerX = currentX + scaledWidth / 2;
        currentX += scaledWidth + baseSpacing;
        return centerX;
      });
    },
    [baseIconSize, baseSpacing]
  );

  // Initialize positions cleanly
  useEffect(() => {
    const initialScales = apps.map(() => minScale);
    const initialPositions = calculatePositions(initialScales);
    scalesRef.current = initialScales;
    positionsRef.current = initialPositions;
    setCurrentScales(initialScales);
    setCurrentPositions(initialPositions);
  }, [apps, calculatePositions, minScale]);

  const animateToTarget = useCallback(() => {
    const targetScales = calculateTargetMagnification(mouseX);
    const targetPositions = calculatePositions(targetScales);
    const lerpFactor = mouseX !== null ? 0.22 : 0.14;

    const prevScales =
      scalesRef.current.length === apps.length
        ? scalesRef.current
        : apps.map(() => minScale);
    const prevPositions =
      positionsRef.current.length === apps.length
        ? positionsRef.current
        : targetPositions;

    let scalesChanged = false;
    let scalesNeedMore = false;
    const nextScales = prevScales.map((currentScale, index) => {
      const diff = targetScales[index] - currentScale;
      const next =
        Math.abs(diff) < 0.001
          ? targetScales[index]
          : currentScale + diff * lerpFactor;
      if (next !== currentScale) scalesChanged = true;
      if (Math.abs(next - targetScales[index]) > 0.002) scalesNeedMore = true;
      return next;
    });

    let positionsChanged = false;
    let positionsNeedMore = false;
    const nextPositions = prevPositions.map((currentPos, index) => {
      const diff = targetPositions[index] - currentPos;
      const next =
        Math.abs(diff) < 0.05
          ? targetPositions[index]
          : currentPos + diff * lerpFactor;
      if (next !== currentPos) positionsChanged = true;
      if (Math.abs(next - targetPositions[index]) > 0.1) positionsNeedMore = true;
      return next;
    });

    if (scalesChanged) {
      scalesRef.current = nextScales;
      setCurrentScales(nextScales);
    }
    if (positionsChanged) {
      positionsRef.current = nextPositions;
      setCurrentPositions(nextPositions);
    }

    if (scalesNeedMore || positionsNeedMore) {
      animationFrameRef.current = requestAnimationFrame(animateToTarget);
    } else {
      animationFrameRef.current = undefined;
    }
  }, [
    apps,
    mouseX,
    minScale,
    calculateTargetMagnification,
    calculatePositions,
  ]);

  useEffect(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }
    animationFrameRef.current = requestAnimationFrame(animateToTarget);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [animateToTarget]);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === 'touch') return;
      const now = performance.now();
      if (now - lastMouseMoveTime.current < 16) return;
      lastMouseMoveTime.current = now;

      if (dockRef.current) {
        const rect = dockRef.current.getBoundingClientRect();
        const scaleFactor =
          dockRef.current.offsetWidth > 0 ? rect.width / dockRef.current.offsetWidth : 1;
        const padding = embedded ? 7 : Math.max(10, baseIconSize * 0.22);
        const localX = (e.clientX - rect.left) / Math.max(0.05, scaleFactor);
        setMouseX(localX - padding);
      }
    },
    [baseIconSize, embedded]
  );

  const handlePointerLeave = useCallback(() => {
    setMouseX(null);
    setHoveredId(null);
  }, []);

  const createBounceAnimation = (element: HTMLElement) => {
    try {
      gsap.fromTo(
        element,
        { y: 0 },
        {
          y: -Math.max(8, baseIconSize * 0.24),
          duration: 0.22,
          ease: 'power2.out',
          yoyo: true,
          repeat: 1,
          clearProps: 'y',
        }
      );
    } catch {
      element.style.transition =
        'transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1)';
      element.style.transform = `translateY(${-Math.max(8, baseIconSize * 0.24)}px)`;
      setTimeout(() => {
        element.style.transform = 'translateY(0px)';
      }, 200);
    }
  };

  const handleAppClick = (appId: string, index: number) => {
    const iconEl = iconRefs.current[index];
    if (iconEl) {
      createBounceAnimation(iconEl);
    }
    onAppClick(appId);
  };

  const contentWidth =
    currentPositions.length > 0
      ? Math.max(
          ...currentPositions.map((pos, index) => {
            const scale = currentScales[index] ?? minScale;
            return pos + (baseIconSize * scale) / 2;
          })
        )
      : apps.length * (baseIconSize + baseSpacing) - baseSpacing;

  const padding = embedded ? 7 : Math.max(10, Math.round(baseIconSize * 0.22));
  const hoveredIndex = hoveredId
    ? apps.findIndex((app) => app.id === hoveredId)
    : -1;
  const hoveredCenter =
    hoveredIndex >= 0 ? (currentPositions[hoveredIndex] ?? 0) : 0;

  const isLight = tone === 'light';

  return (
    <div
      ref={dockRef}
      role="toolbar"
      aria-label={ariaLabel}
      className={`relative backdrop-blur-xl rounded-2xl ${className}`}
      style={{
        width: `${Math.max(contentWidth + padding * 2, baseIconSize + padding * 2)}px`,
        background: isLight
          ? 'linear-gradient(180deg, rgba(255, 255, 255, 0.78) 0%, rgba(232, 238, 245, 0.88) 100%)'
          : 'linear-gradient(180deg, rgba(20, 48, 70, 0.7) 0%, rgba(9, 24, 38, 0.84) 100%)',
        borderRadius: `${embedded ? 14 : Math.max(14, baseIconSize * 0.34)}px`,
        border: isLight
          ? '1px solid rgba(15, 28, 41, 0.14)'
          : '1px solid rgba(204, 232, 250, 0.22)',
        boxShadow: isLight
          ? '0 8px 22px rgba(15, 28, 41, 0.14), 0 1px 4px rgba(15, 28, 41, 0.1), inset 0 1px 0 rgba(255, 255, 255, 0.9)'
          : `0 ${Math.max(8, baseIconSize * 0.16)}px ${Math.max(24, baseIconSize * 0.5)}px rgba(2, 12, 24, 0.48), 0 2px 6px rgba(2, 12, 24, 0.32), inset 0 1px 0 rgba(255, 255, 255, 0.22), inset 0 -1px 0 rgba(0, 0, 0, 0.25)`,
        padding: `${padding}px ${padding + 2}px`,
        transition: 'width 80ms linear',
      }}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      {/* Floating hovered skill tooltip */}
      {hoveredIndex >= 0 && apps[hoveredIndex] && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-30 whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-semibold tracking-tight text-white shadow-lg"
          style={{
            left: `${padding + 2 + hoveredCenter}px`,
            bottom: `${baseIconSize * maxScale + padding + 11}px`,
            transform: 'translateX(-50%)',
            background: 'rgba(9, 24, 38, 0.94)',
            border: '1px solid rgba(204, 232, 250, 0.28)',
            boxShadow: '0 8px 20px rgba(0, 0, 0, 0.42)',
          }}
        >
          {apps[hoveredIndex].name}
          <span
            className="absolute left-1/2 top-full -translate-x-1/2"
            style={{
              width: 0,
              height: 0,
              borderLeft: '5px solid transparent',
              borderRight: '5px solid transparent',
              borderTop: '5px solid rgba(9, 24, 38, 0.94)',
            }}
          />
        </div>
      )}

      <div
        className="relative flex items-end"
        style={{
          height: `${baseIconSize}px`,
          width: '100%',
        }}
      >
        {apps.map((app, index) => {
          const scale = currentScales[index] ?? 1;
          const position =
            currentPositions[index] ??
            index * (baseIconSize + baseSpacing) + baseIconSize / 2;
          const scaledSize = baseIconSize * scale;
          const isOpen = openApps.includes(app.id);

          return (
            <button
              key={app.id}
              type="button"
              ref={(el) => {
                iconRefs.current[index] = el;
              }}
              aria-label={app.name}
              aria-pressed={isOpen}
              className="absolute bottom-0 flex flex-col items-center justify-end cursor-pointer border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-sky-300 focus-visible:outline-offset-2 rounded-xl"
              style={{
                left: `${position - scaledSize / 2}px`,
                width: `${scaledSize}px`,
                height: `${scaledSize}px`,
                transformOrigin: 'bottom center',
                zIndex: Math.round(scale * 10),
              }}
              onClick={() => handleAppClick(app.id, index)}
              onMouseEnter={() => setHoveredId(app.id)}
              onFocus={() => setHoveredId(app.id)}
              onBlur={() => setHoveredId((prev) => (prev === app.id ? null : prev))}
            >
              {app.iconNode ? (
                <div
                  className="w-full h-full flex items-center justify-center relative overflow-hidden"
                  style={{
                    borderRadius: `${Math.max(10, scaledSize * 0.24)}px`,
                    background:
                      app.bgGradient ||
                      'linear-gradient(145deg, #274a66 0%, #102537 100%)',
                    boxShadow: isOpen
                      ? `0 ${scaledSize * 0.08}px ${scaledSize * 0.22}px rgba(0,0,0,0.42), 0 0 0 1.5px ${app.accentColor || '#cce8fa'}, inset 0 1px 1px rgba(255,255,255,0.42)`
                      : `0 ${scaledSize * 0.06}px ${scaledSize * 0.16}px rgba(0,0,0,0.34), inset 0 1px 1px rgba(255,255,255,0.34), inset 0 -2px 4px rgba(0,0,0,0.3)`,
                    transform: `scale(${scale > 1.05 ? 1 : 0.98})`,
                  }}
                >
                  {/* Glossy macOS top bevel reflection */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-[46%]"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0.04) 70%, transparent 100%)',
                    }}
                  />
                  <div
                    className="relative z-10 flex items-center justify-center w-full h-full"
                    style={{
                      transform: `scale(${
                        (scaledSize / baseIconSize) * (baseIconSize < 44 ? 0.74 : 1)
                      })`,
                    }}
                  >
                    {app.iconNode}
                  </div>
                </div>
              ) : (
                <img
                  src={app.icon}
                  alt={app.name}
                  width={scaledSize}
                  height={scaledSize}
                  className="w-full h-full object-contain"
                  style={{
                    filter: `drop-shadow(0 ${
                      scale > 1.2
                        ? Math.max(2, baseIconSize * 0.05)
                        : Math.max(1, baseIconSize * 0.03)
                    }px ${
                      scale > 1.2
                        ? Math.max(4, baseIconSize * 0.1)
                        : Math.max(2, baseIconSize * 0.06)
                    }px rgba(0,0,0,${0.22 + (scale - 1) * 0.16}))`,
                  }}
                  draggable={false}
                />
              )}

              {/* Active app indicator dot */}
              {isOpen && (
                <span
                  aria-hidden="true"
                  className="absolute rounded-full"
                  style={{
                    bottom: `${Math.max(-7, -baseIconSize * 0.13)}px`,
                    left: '50%',
                    transform: 'translateX(-50%)',
                    width: `${Math.max(4, baseIconSize * 0.085)}px`,
                    height: `${Math.max(4, baseIconSize * 0.085)}px`,
                    backgroundColor: app.accentColor || '#cce8fa',
                    boxShadow: `0 0 8px ${app.accentColor || 'rgba(204, 232, 250, 0.9)'}`,
                  }}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default MacOSDock;
