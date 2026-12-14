import { forwardRef, useRef, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { usePageTransition } from "../hooks/usePageTransition";

interface WaterRippleOverlayProps {
  belowHeader?: boolean;
}

export const WaterRippleOverlay = forwardRef<HTMLDivElement, WaterRippleOverlayProps>(
  function WaterRippleOverlay({ belowHeader = true }, ref) {
    return (
      <div
        ref={ref}
        aria-hidden="true"
        className={`fixed inset-x-0 bottom-0 ${
          belowHeader ? "top-14 sm:top-16" : "top-0"
        } z-30 pointer-events-none overflow-hidden`}
      >
        {/* Sóng nước chính ~~~~~ dâng từ dưới lên và rút xuống dưới thanh header */}
        <svg
          data-wave-layer="primary"
          viewBox="0 0 1600 900"
          preserveAspectRatio="none"
          className="absolute top-0 left-0 w-[160%] h-[112%] opacity-0 will-change-transform"
        >
          <defs>
            <linearGradient id="aquaWaveCurtainPrimary" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgba(45, 212, 195, 0.34)" />
              <stop offset="16%" stopColor="rgba(16, 102, 118, 0.72)" />
              <stop offset="62%" stopColor="rgba(7, 42, 54, 0.92)" />
              <stop offset="100%" stopColor="rgba(4, 21, 28, 0.97)" />
            </linearGradient>
          </defs>
          <path
            d="M0,74 C133,18 267,130 400,74 C533,18 667,130 800,74 C933,18 1067,130 1200,74 C1333,18 1467,130 1600,74 L1600,900 L0,900 Z"
            fill="url(#aquaWaveCurtainPrimary)"
          />
          <path
            d="M0,74 C133,18 267,130 400,74 C533,18 667,130 800,74 C933,18 1067,130 1200,74 C1333,18 1467,130 1600,74"
            fill="none"
            stroke="rgba(103, 232, 249, 0.82)"
            strokeWidth="3.2"
          />
        </svg>

        {/* Sóng nước phụ ~~~~~ lệch pha dâng nối tiếp */}
        <svg
          data-wave-layer="secondary"
          viewBox="0 0 1600 900"
          preserveAspectRatio="none"
          className="absolute top-0 left-0 w-[160%] h-[112%] opacity-0 will-change-transform"
        >
          <defs>
            <linearGradient id="aquaWaveCurtainSecondary" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgba(103, 232, 249, 0.24)" />
              <stop offset="20%" stopColor="rgba(20, 118, 134, 0.48)" />
              <stop offset="68%" stopColor="rgba(6, 36, 46, 0.78)" />
              <stop offset="100%" stopColor="rgba(4, 21, 28, 0.9)" />
            </linearGradient>
          </defs>
          <path
            d="M0,96 C133,152 267,40 400,96 C533,152 667,40 800,96 C933,152 1067,40 1200,96 C1333,152 1467,40 1600,96 L1600,900 L0,900 Z"
            fill="url(#aquaWaveCurtainSecondary)"
          />
          <path
            d="M0,96 C133,152 267,40 400,96 C533,152 667,40 800,96 C933,152 1067,40 1200,96 C1333,152 1467,40 1600,96"
            fill="none"
            stroke="rgba(45, 212, 195, 0.62)"
            strokeWidth="2.4"
          />
        </svg>
      </div>
    );
  },
);

export function PageTransition({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rippleRef = useRef<HTMLDivElement | null>(null);

  usePageTransition(pathname, containerRef, rippleRef);

  return (
    <>
      <WaterRippleOverlay ref={rippleRef} belowHeader={false} />
      <div ref={containerRef} className="w-full min-h-screen flex flex-col">
        {children}
      </div>
    </>
  );
}
