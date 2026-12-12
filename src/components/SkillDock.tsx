import React, { useMemo } from 'react';
import {
  Box,
  Camera,
  Clapperboard,
  Compass,
  Globe,
  PenTool,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { PortfolioCase } from '../data/cases';
import { DockApp, MacOSDock } from './ui/mac-os-dock';

interface SkillDockProps {
  cases: PortfolioCase[];
  activeCaseId: string;
  visible?: boolean;
  embedded?: boolean;
  tone?: 'dark' | 'light';
  onSelectCase: (index: number) => void;
}

const SKILL_ICON_META: Record<
  string,
  {
    shortName: string;
    bgGradient: string;
    accentColor: string;
    renderIcon: () => React.ReactNode;
  }
> = {
  photography: {
    shortName: 'Photography',
    bgGradient: 'linear-gradient(145deg, #255a4f 0%, #0f2923 100%)',
    accentColor: '#d3ecfc',
    renderIcon: () => (
      <div className="relative flex items-center justify-center">
        <Camera className="w-[24px] h-[24px] text-[#eef8ff]" strokeWidth={1.9} />
        <span
          aria-hidden="true"
          className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#f6d086] shadow-[0_0_6px_#f6d086]"
        />
      </div>
    ),
  },
  'web-motion-design': {
    shortName: 'Web & Motion',
    bgGradient: 'linear-gradient(145deg, #265985 0%, #10253a 100%)',
    accentColor: '#f4d38d',
    renderIcon: () => (
      <div className="relative flex items-center justify-center">
        <Globe className="w-[23px] h-[23px] text-[#e6f4fd]" strokeWidth={1.85} />
        <Sparkles
          className="w-[12px] h-[12px] text-[#f4d38d] absolute -top-1 -right-1.5"
          strokeWidth={2.2}
        />
      </div>
    ),
  },
  'graphic-design': {
    shortName: 'Graphic Design',
    bgGradient: 'linear-gradient(145deg, #423220 0%, #18130e 100%)',
    accentColor: '#f7d89c',
    renderIcon: () => (
      <div className="relative flex items-center justify-center">
        <PenTool
          className="w-[23px] h-[23px] text-[#fff6e3] -rotate-12"
          strokeWidth={1.9}
        />
        <span
          aria-hidden="true"
          className="absolute -bottom-1.5 flex items-center gap-[3px]"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-[#f7cf6d]" />
          <span className="w-1.5 h-1.5 rounded-full bg-[#f87171]" />
          <span className="w-1.5 h-1.5 rounded-full bg-[#8cd0fa]" />
        </span>
      </div>
    ),
  },
  'aerial-videography': {
    shortName: 'Aerial Cinema',
    bgGradient: 'linear-gradient(145deg, #246d9c 0%, #0d2a42 100%)',
    accentColor: '#8cd0fa',
    renderIcon: () => (
      <div className="relative flex items-center justify-center w-8 h-8">
        <span
          aria-hidden="true"
          className="absolute top-0.5 left-0.5 w-2 h-2 rounded-full border border-[#8cd0fa]/85"
        />
        <span
          aria-hidden="true"
          className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full border border-[#8cd0fa]/85"
        />
        <span
          aria-hidden="true"
          className="absolute bottom-0.5 left-0.5 w-2 h-2 rounded-full border border-[#8cd0fa]/85"
        />
        <span
          aria-hidden="true"
          className="absolute bottom-0.5 right-0.5 w-2 h-2 rounded-full border border-[#8cd0fa]/85"
        />
        <Compass className="w-[19px] h-[19px] text-white" strokeWidth={2} />
      </div>
    ),
  },
  'videography-editing': {
    shortName: 'Videography',
    bgGradient: 'linear-gradient(145deg, #632934 0%, #1d1016 100%)',
    accentColor: '#fca5a5',
    renderIcon: () => (
      <div className="relative flex items-center justify-center">
        <Clapperboard className="w-[23px] h-[23px] text-[#fff1f2]" strokeWidth={1.9} />
        <span
          aria-hidden="true"
          className="absolute -bottom-1.5 w-5 h-[2.5px] rounded-full bg-gradient-to-r from-[#f6d086] via-[#f87171] to-[#8cd0fa]"
        />
      </div>
    ),
  },
  'social-media-managing': {
    shortName: 'Social Media',
    bgGradient: 'linear-gradient(145deg, #4b3978 0%, #1d1435 100%)',
    accentColor: '#f6d086',
    renderIcon: () => (
      <div className="relative flex items-center justify-center">
        <TrendingUp className="w-[23px] h-[23px] text-[#f4ecff]" strokeWidth={2} />
        <span
          aria-hidden="true"
          className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#f6d086] shadow-[0_0_6px_#f6d086]"
        />
      </div>
    ),
  },
  'motion-graphics-explainer': {
    shortName: '3D & Motion FX',
    bgGradient: 'linear-gradient(145deg, #1a4f75 0%, #081521 100%)',
    accentColor: '#8cd0fa',
    renderIcon: () => (
      <div className="relative flex items-center justify-center">
        <Box className="w-[23px] h-[23px] text-[#e0f2fe]" strokeWidth={1.9} />
        <span
          aria-hidden="true"
          className="absolute -top-1 -right-1 w-2 h-2 rotate-45 bg-[#f6d086] shadow-[0_0_6px_#f6d086]"
        />
      </div>
    ),
  },
};

export const SkillDock: React.FC<SkillDockProps> = ({
  cases,
  activeCaseId,
  visible = true,
  embedded = false,
  tone = 'dark',
  onSelectCase,
}) => {
  const dockApps: DockApp[] = useMemo(
    () =>
      cases.map((item) => {
        const meta = SKILL_ICON_META[item.id];
        return {
          id: item.id,
          name: meta?.shortName ?? item.ticketTitle,
          bgGradient: meta?.bgGradient,
          accentColor:
            tone === 'light'
              ? '#13344d'
              : (meta?.accentColor ?? item.accentHex),
          iconNode: meta?.renderIcon() ?? (
            <Sparkles className="w-6 h-6 text-white" strokeWidth={1.9} />
          ),
        };
      }),
    [cases, tone]
  );

  const handleAppClick = (appId: string) => {
    const idx = cases.findIndex((item) => item.id === appId);
    if (idx >= 0) {
      onSelectCase(idx);
    }
  };

  if (embedded) {
    return (
      <div data-testid="skill-dock-wrap" className="relative flex items-center justify-center">
        <MacOSDock
          apps={dockApps}
          openApps={activeCaseId ? [activeCaseId] : []}
          onAppClick={handleAppClick}
          ariaLabel="Portfolio skills dock"
          embedded
          tone={tone}
        />
      </div>
    );
  }

  return (
    <div
      className={`skill-dock-wrap ${visible ? 'is-visible' : ''}`}
      data-testid="skill-dock-wrap"
      aria-hidden={!visible}
    >
      <MacOSDock
        apps={dockApps}
        openApps={activeCaseId ? [activeCaseId] : []}
        onAppClick={handleAppClick}
        ariaLabel="Portfolio skills dock"
        tone={tone}
      />
    </div>
  );
};
