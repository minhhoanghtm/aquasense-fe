import { memo, useEffect, useRef } from "react";
import { formatMetricValue } from "../utils/formatNumber";

interface AnimatedNumberProps {
  value: number | string;
  className?: string;
}

const FLIP_DURATION_MS = 420;
const FLIP_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";

export const AnimatedNumber = memo(({ value, className = "" }: AnimatedNumberProps) => {
  const numericValue = typeof value === "number" ? value : Number(value);
  const formatted = formatMetricValue(Number.isFinite(numericValue) ? numericValue : null);
  const prevValueRef = useRef<number | null>(null);
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const currentRef = useRef<HTMLSpanElement | null>(null);
  const outgoingRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const prevValue = prevValueRef.current;
    prevValueRef.current = Number.isFinite(numericValue) ? numericValue : null;

    if (
      prevValue === null ||
      !Number.isFinite(prevValue) ||
      !Number.isFinite(numericValue) ||
      prevValue === numericValue
    ) {
      return;
    }

    const direction = numericValue > prevValue ? "up" : "down";
    const containerEl = containerRef.current;
    const currentEl = currentRef.current;
    const outgoingEl = outgoingRef.current;

    if (containerEl) {
      containerEl.dataset.flipDirection = direction;
      containerEl.dataset.flipCount = String(Number(containerEl.dataset.flipCount || "0") + 1);
    }

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion || !currentEl || typeof currentEl.animate !== "function") {
      return;
    }

    const enterFromTransform =
      direction === "up"
        ? "translateY(80%) rotateX(-70deg)"
        : "translateY(-80%) rotateX(70deg)";
    const exitToTransform =
      direction === "up"
        ? "translateY(-80%) rotateX(70deg)"
        : "translateY(80%) rotateX(-70deg)";

    if (outgoingEl) {
      outgoingEl.textContent = formatMetricValue(prevValue);
      outgoingEl.getAnimations?.().forEach((anim) => anim.cancel());
      if (typeof outgoingEl.animate === "function") {
        outgoingEl.animate(
          [
            { transform: "translateY(0%) rotateX(0deg)", opacity: 1 },
            { transform: exitToTransform, opacity: 0 },
          ],
          { duration: FLIP_DURATION_MS, easing: FLIP_EASING, fill: "none" },
        );
      }
    }

    currentEl.getAnimations?.().forEach((anim) => anim.cancel());
    currentEl.animate(
      [
        { transform: enterFromTransform, opacity: 0 },
        { transform: "translateY(0%) rotateX(0deg)", opacity: 1 },
      ],
      { duration: FLIP_DURATION_MS, easing: FLIP_EASING, fill: "none" },
    );
  }, [numericValue]);

  return (
    <span
      ref={containerRef}
      style={{ perspective: "240px" }}
      className={`relative inline-grid overflow-hidden align-bottom tabular-nums ${className}`}
    >
      <span
        ref={outgoingRef}
        aria-hidden="true"
        className="col-start-1 row-start-1 pointer-events-none select-none opacity-0 will-change-transform"
      >
        {formatted}
      </span>
      <span
        ref={currentRef}
        className="col-start-1 row-start-1 inline-block will-change-transform"
      >
        {formatted}
      </span>
    </span>
  );
});

AnimatedNumber.displayName = "AnimatedNumber";

export default AnimatedNumber;
