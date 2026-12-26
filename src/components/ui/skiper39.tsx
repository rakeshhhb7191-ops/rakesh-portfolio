"use client";

import { gsap } from "gsap";
import React, { useEffect, useRef } from "react";
import { cn } from "@/src/lib/utils";

export interface CrowdCanvasProps {
  src: string;
  rows?: number;
  cols?: number;
  className?: string;
  paused?: boolean;
}

const CrowdCanvas = ({
  src,
  rows = 15,
  cols = 7,
  className,
  paused = false,
}: CrowdCanvasProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pausedRef = useRef(paused);
  const syncPauseRef = useRef<((isPaused: boolean) => void) | null>(null);

  useEffect(() => {
    pausedRef.current = paused;
    syncPauseRef.current?.(paused);
  }, [paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let disposed = false;
    let tickerAttached = false;

    const config = {
      src,
      rows,
      cols,
    };

    const randomRange = (min: number, max: number) =>
      min + Math.random() * (max - min);
    const randomIndex = (array: unknown[]) => randomRange(0, array.length) | 0;
    const removeFromArray = <T,>(array: T[], i: number) =>
      array.splice(i, 1)[0];
    const removeItemFromArray = <T,>(array: T[], item: T) => {
      const idx = array.indexOf(item);
      if (idx !== -1) removeFromArray(array, idx);
    };
    const removeRandomFromArray = <T,>(array: T[]) =>
      removeFromArray(array, randomIndex(array));
    const getRandomFromArray = <T,>(array: T[]) =>
      array[randomIndex(array) | 0];

    type Peep = {
      image: HTMLImageElement;
      rect: number[];
      width: number;
      height: number;
      x: number;
      y: number;
      anchorY: number;
      scaleX: number;
      walk: gsap.core.Timeline | null;
      setRect: (rect: number[]) => void;
      render: (context: CanvasRenderingContext2D) => void;
    };

    const stage = {
      width: 0,
      height: 0,
    };

    const resetPeep = ({
      stage: s,
      peep,
    }: {
      stage: { width: number; height: number };
      peep: Peep;
    }) => {
      const direction = Math.random() > 0.5 ? 1 : -1;
      const rawW = peep.rect[2] || 1;
      const rawH = peep.rect[3] || 1;
      const mobileMaxH = Math.min(138, Math.max(105, s.height * 0.64));
      const drawScale = s.width < 640 ? Math.min(0.65, mobileMaxH / rawH) : 1;
      peep.width = rawW * drawScale;
      peep.height = rawH * drawScale;

      const yBase = s.width < 640 ? Math.min(18, s.height * 0.08) : 100;
      const ySpan = s.width < 640 ? Math.min(64, s.height * 0.24) : 250;
      const offsetY = yBase - ySpan * gsap.parseEase("power2.in")(Math.random());
      const startY =
        s.width < 640
          ? Math.max(6, s.height - peep.height + offsetY)
          : s.height - peep.height + offsetY;
      let startX: number;
      let endX: number;

      if (direction === 1) {
        startX = -peep.width;
        endX = s.width;
        peep.scaleX = 1;
      } else {
        startX = s.width + peep.width;
        endX = 0;
        peep.scaleX = -1;
      }

      peep.x = startX;
      peep.y = startY;
      peep.anchorY = startY;

      return {
        startX,
        startY,
        endX,
      };
    };

    const normalWalk = ({
      peep,
      props,
    }: {
      peep: Peep;
      props: { startX: number; startY: number; endX: number };
    }) => {
      const { startY, endX } = props;
      const xDuration = 16;
      const yDuration = 0.36;

      const tl = gsap.timeline();
      tl.timeScale(randomRange(0.55, 1.05));
      tl.to(
        peep,
        {
          duration: xDuration,
          x: endX,
          ease: "none",
        },
        0,
      );
      tl.to(
        peep,
        {
          duration: yDuration,
          repeat: Math.floor(xDuration / yDuration),
          yoyo: true,
          y: startY - 8,
        },
        0,
      );

      return tl;
    };

    const walks = [normalWalk];

    const createPeep = ({
      image,
      rect,
    }: {
      image: HTMLImageElement;
      rect: number[];
    }): Peep => {
      const peep: Peep = {
        image,
        rect: [],
        width: 0,
        height: 0,
        x: 0,
        y: 0,
        anchorY: 0,
        scaleX: 1,
        walk: null,
        setRect: (nextRect: number[]) => {
          peep.rect = nextRect;
          peep.width = nextRect[2];
          peep.height = nextRect[3];
        },
        render: (context: CanvasRenderingContext2D) => {
          context.save();
          context.translate(peep.x, peep.y);
          context.scale(peep.scaleX, 1);
          context.drawImage(
            peep.image,
            peep.rect[0],
            peep.rect[1],
            peep.rect[2],
            peep.rect[3],
            0,
            0,
            peep.width,
            peep.height,
          );
          context.restore();
        },
      };

      peep.setRect(rect);
      return peep;
    };

    const img = document.createElement("img");
    const allPeeps: Peep[] = [];
    const availablePeeps: Peep[] = [];
    const crowd: Peep[] = [];

    const createPeeps = () => {
      const { rows: r, cols: c } = config;
      const { naturalWidth: width, naturalHeight: height } = img;
      if (!width || !height) return;

      const total = r * c;
      const rectWidth = width / r;
      const rectHeight = height / c;

      for (let i = 0; i < total; i++) {
        allPeeps.push(
          createPeep({
            image: img,
            rect: [
              (i % r) * rectWidth,
              ((i / r) | 0) * rectHeight,
              rectWidth,
              rectHeight,
            ],
          }),
        );
      }
    };

    const removePeepFromCrowd = (peep: Peep) => {
      removeItemFromArray(crowd, peep);
      availablePeeps.push(peep);
    };

    const addPeepToCrowd = () => {
      const peep = removeRandomFromArray(availablePeeps);
      const walk = getRandomFromArray(walks)({
        peep,
        props: resetPeep({
          peep,
          stage,
        }),
      }).eventCallback("onComplete", () => {
        if (disposed) return;
        removePeepFromCrowd(peep);
        addPeepToCrowd();
      });

      if (pausedRef.current) {
        walk.pause();
      }
      peep.walk = walk;

      crowd.push(peep);
      crowd.sort((a, b) => a.anchorY - b.anchorY);

      return peep;
    };

    const initCrowd = () => {
      while (availablePeeps.length) {
        addPeepToCrowd().walk?.progress(Math.random());
      }
    };

    const render = () => {
      if (disposed || pausedRef.current) return;
      if (!stage.width || !stage.height) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.scale(dpr, dpr);

      crowd.forEach((peep) => {
        peep.render(ctx);
      });

      ctx.restore();
    };

    const resize = () => {
      if (disposed || !canvas || !allPeeps.length) return;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || !h) return;
      if (w === stage.width && h === stage.height) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      stage.width = w;
      stage.height = h;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);

      crowd.forEach((peep) => {
        peep.walk?.kill();
      });

      crowd.length = 0;
      availablePeeps.length = 0;
      availablePeeps.push(...allPeeps);

      initCrowd();
      render();
    };

    let initialized = false;
    const init = () => {
      if (disposed || initialized) return;
      initialized = true;
      createPeeps();
      resize();
      if (!pausedRef.current && !tickerAttached) {
        gsap.ticker.add(render);
        tickerAttached = true;
      }
    };

    syncPauseRef.current = (isPaused: boolean) => {
      if (disposed) return;
      if (isPaused) {
        if (tickerAttached) {
          gsap.ticker.remove(render);
          tickerAttached = false;
        }
        crowd.forEach((peep) => {
          peep.walk?.pause();
        });
      } else {
        crowd.forEach((peep) => {
          peep.walk?.resume();
        });
        if (initialized && !tickerAttached) {
          gsap.ticker.add(render);
          tickerAttached = true;
          render();
        }
      }
    };

    img.onload = init;
    img.onerror = () => {
      // Fail gracefully without throwing uncaught ticker errors if asset fails
    };
    img.src = config.src;

    if (img.complete && img.naturalWidth > 0) {
      init();
    }

    const handleResize = () => resize();
    window.addEventListener("resize", handleResize);

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => resize())
        : null;
    resizeObserver?.observe(canvas);

    return () => {
      disposed = true;
      syncPauseRef.current = null;
      img.onload = null;
      img.onerror = null;
      window.removeEventListener("resize", handleResize);
      resizeObserver?.disconnect();
      if (tickerAttached) {
        gsap.ticker.remove(render);
      }
      crowd.forEach((peep) => {
        peep.walk?.kill();
      });
    };
  }, [src, rows, cols]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={cn("absolute bottom-0 h-[90vh] w-full", className)}
    />
  );
};

const Skiper39 = () => {
  return (
    <div className="relative h-full w-full bg-white text-black">
      <div className="top-22 absolute left-1/2 grid -translate-x-1/2 content-start justify-items-center gap-6 text-center text-black">
        <span className="relative max-w-[12ch] text-xs uppercase leading-tight opacity-40 after:absolute after:left-1/2 after:top-full after:h-16 after:w-px after:bg-gradient-to-b after:from-white after:to-black after:content-['']">
          Crowd Canvas
        </span>
      </div>
      <div className="absolute bottom-0 h-full w-screen">
        <CrowdCanvas src="/assets/open-peeps-sheet.png" rows={15} cols={7} />
      </div>
    </div>
  );
};

export { CrowdCanvas, Skiper39 };
export default Skiper39;
