"use client";

import * as React from "react";
import {
  animate,
  cubicBezier,
  motion,
  useMotionValue,
  wrap,
} from "motion/react";
import { cva } from "class-variance-authority";
import { cn } from "@/src/lib/utils";

export type GridVariant = "default" | "masonry" | "polaroid";

const GridVariantContext = React.createContext<GridVariant | undefined>(undefined);
const DragActivityContext = React.createContext<React.RefObject<boolean> | null>(null);

const rowVariants = {
  initial: { opacity: 0, scale: 0.72 },
  animate: (index: number) => ({
    opacity: 1,
    scale: 1,
    transition: {
      delay: Math.min(0.42, (index % 6) * 0.045),
      duration: 0.52,
      ease: cubicBezier(0.18, 0.71, 0.11, 1),
    },
  }),
};

export interface DraggableContainerProps {
  className?: string;
  wrapperClassName?: string;
  children: React.ReactNode;
  variant?: GridVariant;
  disabled?: boolean;
}

export const DraggableContainer = ({
  className,
  wrapperClassName,
  children,
  variant = "masonry",
  disabled = false,
}: DraggableContainerProps) => {
  const viewportRef = React.useRef<HTMLDivElement | null>(null);
  const ref = React.useRef<HTMLDivElement | null>(null);
  const boundsRef = React.useRef({ width: 0, height: 0 });
  const isDraggingRef = React.useRef(false);
  const didDragRef = React.useRef(false);
  const pointerDownPosRef = React.useRef<{ x: number; y: number } | null>(null);

  const x = useMotionValue(0);
  const y = useMotionValue(0);

  React.useEffect(() => {
    const gridEl = ref.current;
    const viewportEl = viewportRef.current;
    if (!gridEl || !viewportEl) return;

    const measure = () => {
      boundsRef.current = {
        width: gridEl.offsetWidth,
        height: gridEl.offsetHeight,
      };
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(gridEl);

    const xDrag = x.on("change", (latest) => {
      const { width } = boundsRef.current;
      if (width <= 0) return;
      const wrappedX = wrap(-(width / 2), 0, latest);
      if (Math.abs(wrappedX - latest) > 0.05) {
        x.set(wrappedX);
      }
    });

    const yDrag = y.on("change", (latest) => {
      const { height } = boundsRef.current;
      if (height <= 0) return;
      const wrappedY = wrap(-(height / 2), 0, latest);
      if (Math.abs(wrappedY - latest) > 0.05) {
        y.set(wrappedY);
      }
    });

    const handleWheelScroll = (event: WheelEvent) => {
      event.preventDefault();
      event.stopPropagation();
      if (disabled || isDraggingRef.current) return;

      const deltaY = event.deltaMode === 1 ? event.deltaY * 18 : event.deltaY;
      const deltaX = event.deltaMode === 1 ? event.deltaX * 18 : event.deltaX;

      if (Math.abs(deltaY) > 0.5) {
        animate(y, y.get() - deltaY * 2.1, {
          type: "tween",
          duration: 0.9,
          ease: cubicBezier(0.18, 0.71, 0.11, 1),
        });
      }
      if (Math.abs(deltaX) > 0.5) {
        animate(x, x.get() - deltaX * 2.1, {
          type: "tween",
          duration: 0.9,
          ease: cubicBezier(0.18, 0.71, 0.11, 1),
        });
      }
    };

    viewportEl.addEventListener("wheel", handleWheelScroll, { passive: false });
    return () => {
      ro.disconnect();
      xDrag();
      yDrag();
      viewportEl.removeEventListener("wheel", handleWheelScroll);
    };
  }, [disabled, x, y]);

  return (
    <GridVariantContext.Provider value={variant}>
      <DragActivityContext.Provider value={didDragRef}>
        <div
          ref={viewportRef}
          className={cn("relative h-full w-full overflow-hidden select-none", wrapperClassName)}
          onPointerDownCapture={(e) => {
            pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
            didDragRef.current = false;
          }}
          onPointerMoveCapture={(e) => {
            if (!pointerDownPosRef.current) return;
            const dx = e.clientX - pointerDownPosRef.current.x;
            const dy = e.clientY - pointerDownPosRef.current.y;
            if (Math.hypot(dx, dy) > 6) {
              didDragRef.current = true;
            }
          }}
          onPointerUpCapture={() => {
            pointerDownPosRef.current = null;
          }}
        >
          <motion.div
            className={cn(
              "grid h-fit w-fit cursor-grab grid-cols-[repeat(2,max-content)] bg-[#141414] active:cursor-grabbing will-change-transform",
              className,
            )}
            drag={!disabled}
            dragMomentum={!disabled}
            dragTransition={{
              timeConstant: 200,
              power: 0.28,
              restDelta: 0,
              bounceStiffness: 0,
            }}
            onDragStart={() => {
              isDraggingRef.current = true;
              didDragRef.current = true;
            }}
            onDragEnd={() => {
              isDraggingRef.current = false;
              window.setTimeout(() => {
                didDragRef.current = false;
              }, 80);
            }}
            style={{ x, y }}
            ref={ref}
          >
            {children}
          </motion.div>
        </div>
      </DragActivityContext.Provider>
    </GridVariantContext.Provider>
  );
};

export interface GridItemProps {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  index?: number;
  onSelect?: () => void;
  ariaLabel?: string;
}

export const GridItem = ({
  children,
  className,
  style,
  index = 0,
  onSelect,
  ariaLabel,
}: GridItemProps) => {
  const variant = React.useContext(GridVariantContext);
  const didDragRef = React.useContext(DragActivityContext);

    const gridItemStyles = cva(
    "overflow-hidden hover:cursor-pointer will-change-transform",
    {
      variants: {
        variant: {
          default: "rounded-md",
          masonry: "rounded-lg",
          polaroid:
            "border-8 border-b-[22px] border-white shadow-xl even:rotate-3 odd:-rotate-2 hover:rotate-0 transition-transform ease-out duration-300",
        },
      },
      defaultVariants: {
        variant: "default",
      },
    },
  );

  return (
    <motion.div
      className={cn(gridItemStyles({ variant, className }))}
      style={style}
      custom={index}
      variants={rowVariants}
      initial="initial"
      animate="animate"
      role={onSelect ? "button" : undefined}
      tabIndex={onSelect ? 0 : undefined}
      aria-label={ariaLabel}
      onClick={(e) => {
        if (!onSelect) return;
        if (didDragRef?.current) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        onSelect();
      }}
      onKeyDown={(e) => {
        if (!onSelect) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.stopPropagation();
          onSelect();
        }
      }}
    >
      {children}
    </motion.div>
  );
};

export const GridBody = React.memo(
  ({
    children,
    className,
  }: {
    children: React.ReactNode;
    className?: string;
  }) => {
    const variant = React.useContext(GridVariantContext);

    const gridBodyStyles = cva(
      "flex items-start h-fit w-fit",
      {
        variants: {
          variant: {
            default: "gap-6 p-3",
            masonry: "gap-5 px-2.5 py-2.5",
            polaroid: "gap-5 px-2.5 py-2.5",
          },
        },
        defaultVariants: {
          variant: "default",
        },
      },
    );

    return (
      <>
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className={cn(gridBodyStyles({ variant, className }))}
          >
            {children}
          </div>
        ))}
      </>
    );
  },
);

GridBody.displayName = "GridBody";
