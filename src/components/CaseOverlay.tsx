import React from 'react';
import { PortfolioCase } from '../data/cases';
import { formatCaseCounter } from '../utils/portfolioMath';

interface CaseOverlayProps {
  activeCase: PortfolioCase;
  activeIndex: number;
  totalCases: number;
  isCaseMode: boolean;
  ticketRef: React.RefObject<HTMLDivElement | null>;
  descRef: React.RefObject<HTMLDivElement | null>;
  onPrev: () => void;
  onNext: () => void;
}

export const CaseOverlay: React.FC<CaseOverlayProps> = ({
  activeCase,
  activeIndex,
  totalCases,
  isCaseMode,
  ticketRef,
  descRef,
  onPrev,
  onNext,
}) => {
  return (
    <>
      {/* Top-right punched paper ticket card */}
      <article
        ref={ticketRef}
        className="ticket-card"
        style={{
          opacity: isCaseMode ? undefined : 0,
          pointerEvents: isCaseMode ? 'auto' : 'none',
        }}
        aria-hidden={!isCaseMode}
        data-testid="case-ticket"
      >
        <span className="ticket-hole tl" aria-hidden="true" />
        <span className="ticket-hole tr" aria-hidden="true" />
        <span className="ticket-hole bl" aria-hidden="true" />
        <span className="ticket-hole br" aria-hidden="true" />

        <h2
          className={`ticket-title ${
            activeCase.ticketTitle.length > 28
              ? 'ticket-title-wrap'
              : activeCase.ticketTitle.length > 23
                ? 'ticket-title-xl'
                : activeCase.ticketTitle.length > 19
                  ? 'ticket-title-long'
                  : activeCase.ticketTitle.length > 14
                    ? 'ticket-title-compact'
                    : ''
          }`}
        >
          {activeCase.ticketTitle}
        </h2>
        <div className="ticket-rows">
          {activeCase.ticketRows.map((row, idx) => (
            <div key={idx} className="ticket-row">
              {row}
            </div>
          ))}
        </div>
      </article>

      {/* Left case description & counter */}
      <div
        ref={descRef}
        className="case-desc"
        style={{
          opacity: isCaseMode ? 1 : 0,
          pointerEvents: isCaseMode ? 'auto' : 'none',
        }}
        aria-hidden={!isCaseMode}
        data-testid="case-description"
      >
        <div className="case-desc-key">{activeCase.descKey}</div>
        <p className="case-desc-text">{activeCase.descText}</p>
        <div className="case-desc-num">{formatCaseCounter(activeIndex, totalCases)}</div>
      </div>

      {/* Round prev/next case buttons */}
      <button
        type="button"
        className={`nav-case prev ${activeIndex === 0 ? 'dim' : ''}`}
        style={{
          opacity: isCaseMode ? undefined : 0,
          pointerEvents: isCaseMode ? 'auto' : 'none',
        }}
        onClick={onPrev}
        tabIndex={isCaseMode ? 0 : -1}
        aria-label={activeIndex === 0 ? 'Previous case: return to studio hero' : 'Previous case'}
      >
        <span className="nav-case-circle" aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 12H5M11 6l-6 6 6 6" />
          </svg>
        </span>
        <span className="nav-case-label">
          previous <br />
          case
        </span>
      </button>

      <button
        type="button"
        className="nav-case next"
        style={{
          opacity: isCaseMode ? 1 : 0,
          pointerEvents: isCaseMode ? 'auto' : 'none',
        }}
        onClick={onNext}
        tabIndex={isCaseMode ? 0 : -1}
        aria-label={activeIndex >= totalCases - 1 ? 'Continue to Clients showcase' : 'Next case'}
      >
        <span className="nav-case-circle" aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </span>
        <span className="nav-case-label">
          {activeIndex >= totalCases - 1 ? (
            <>
              clients <br />
              showcase
            </>
          ) : (
            <>
              next <br />
              case
            </>
          )}
        </span>
      </button>
    </>
  );
};
