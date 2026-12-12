import React from 'react';
import { cn } from '@/src/lib/utils';

export interface SocialItem {
  id?: string;
  href?: string;
  onClick?: () => void;
  ariaLabel: string;
  tooltip: string;
  svgUrl?: string;
  icon?: React.ReactNode;
  color: string;
  preserveColor?: boolean;
  imgClassName?: string;
}

export interface SocialTooltipProps
  extends Omit<React.HTMLAttributes<HTMLUListElement>, 'onSelect'> {
  items: SocialItem[];
  activeId?: string | null;
  onSelectItem?: (item: SocialItem, index: number) => void;
  itemTabIndex?: number;
}

const SocialTooltip = React.forwardRef<HTMLUListElement, SocialTooltipProps>(
  ({ className, items, activeId, onSelectItem, itemTabIndex = 0, ...props }, ref) => {
    const baseIconStyles =
      'relative flex items-center justify-center w-11 h-11 min-[370px]:w-13 min-[370px]:h-13 sm:w-14 sm:h-14 rounded-full bg-white text-[#0b1929] shadow-[0_10px_28px_rgba(2,12,32,0.28)] overflow-hidden transition-all duration-300 ease-in-out group-hover:shadow-lg group-hover:-translate-y-0.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6d086]';
    const baseFilledStyles =
      'absolute bottom-0 left-0 w-full transition-all duration-300 ease-in-out';
    const baseTooltipStyles =
      'hidden sm:block pointer-events-none absolute -bottom-10 left-1/2 -translate-x-1/2 px-2.5 py-1 text-xs font-semibold tracking-wide text-white whitespace-nowrap rounded-md shadow-md opacity-0 invisible transition-all duration-300 ease-in-out group-hover:opacity-100 group-hover:visible group-hover:-bottom-11 z-20';

    return (
      <ul
        ref={ref}
        className={cn('flex flex-wrap items-center justify-center gap-2.5 min-[370px]:gap-4 sm:gap-5', className)}
        {...props}
      >
        {items.map((item, index) => {
          const key = item.id ?? `${item.ariaLabel}-${index}`;
          const isActive = Boolean(activeId && item.id === activeId);
          const hasClickHandler = Boolean(item.onClick || onSelectItem);
          const isDirectLink = Boolean(item.href) && !hasClickHandler;
          const keepColor = Boolean(item.preserveColor || item.svgUrl);

          const content = (
            <>
              <span
                aria-hidden="true"
                className={cn(
                  baseFilledStyles,
                  isActive ? 'h-full' : 'h-0 group-hover:h-full'
                )}
                style={{ backgroundColor: item.color }}
              />
              {keepColor && (
                <span
                  aria-hidden="true"
                  className={cn(
                    'absolute rounded-full bg-white transition-all duration-300 ease-in-out',
                    isActive
                      ? 'inset-[3px]'
                      : 'inset-0 group-hover:inset-[3px]'
                  )}
                />
              )}
              {item.icon ? (
                <span
                  aria-hidden="true"
                  className={cn(
                    'relative z-10 flex items-center justify-center transition-all duration-300 ease-in-out',
                    item.imgClassName ?? 'w-6 h-6',
                    keepColor
                      ? 'group-hover:scale-105'
                      : isActive
                        ? 'text-white'
                        : 'text-[#0b1929] group-hover:text-white'
                  )}
                >
                  {item.icon}
                </span>
              ) : item.svgUrl ? (
                <img
                  src={item.svgUrl}
                  alt={item.ariaLabel}
                  referrerPolicy="no-referrer"
                  draggable={false}
                  className={cn(
                    'relative z-10 object-contain transition-transform duration-300 ease-in-out group-hover:scale-105',
                    item.imgClassName ?? 'w-8 h-8 min-[370px]:w-9 min-[370px]:h-9 sm:w-10 sm:h-10',
                    isActive && 'scale-105',
                    !keepColor &&
                      (isActive
                        ? 'brightness-0 invert'
                        : 'group-hover:brightness-0 group-hover:invert')
                  )}
                />
              ) : null}
            </>
          );

          return (
            <li key={key} className="relative group">
              {isDirectLink ? (
                <a
                  href={item.href}
                  aria-label={item.ariaLabel}
                  data-testid={item.id ? `social-tooltip-${item.id}` : undefined}
                  tabIndex={itemTabIndex}
                  className={baseIconStyles}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {content}
                </a>
              ) : (
                <button
                  type="button"
                  aria-label={item.ariaLabel}
                  aria-expanded={isActive}
                  data-testid={item.id ? `social-tooltip-${item.id}` : undefined}
                  tabIndex={itemTabIndex}
                  onClick={() => {
                    if (item.onClick) item.onClick();
                    else if (onSelectItem) onSelectItem(item, index);
                  }}
                  className={cn(
                    baseIconStyles,
                    isActive && 'ring-2 ring-[#f6d086] scale-105 shadow-[0_12px_28px_rgba(2,12,32,0.34)]'
                  )}
                >
                  {content}
                </button>
              )}

              <div
                aria-hidden="true"
                className={baseTooltipStyles}
                style={{ backgroundColor: item.color }}
              >
                {item.tooltip}
              </div>
            </li>
          );
        })}
      </ul>
    );
  }
);

SocialTooltip.displayName = 'SocialTooltip';

export { SocialTooltip };

export default SocialTooltip;
