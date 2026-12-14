import { useEffect, useRef, type RefObject } from "react";
import { getInFlightApiCount } from "../services/api";

const WAVE_RISE_MS = 900;
const WAVE_RECEDE_MS = 850;
const API_SETTLE_DEBOUNCE_MS = 120;
const MAX_WAIT_FOR_LOAD_MS = 4500;
const SLOW_WAVE_EASING = "cubic-bezier(0.33, 0, 0.25, 1)";

export function usePageTransition(
  pathname: string,
  containerRef: RefObject<HTMLDivElement | null>,
  rippleOverlayRef?: RefObject<HTMLDivElement | null>,
) {
  const prevPathnameRef = useRef<string | null>(null);

  useEffect(() => {
    const prevPath = prevPathnameRef.current;
    prevPathnameRef.current = pathname;
    const isRouteSwitch = prevPath !== null && prevPath !== pathname;

    const containerEl = containerRef.current;
    if (containerEl) {
      containerEl.dataset.pageTransitionPath = pathname;
      containerEl.dataset.pageTransitionStyle = "bottom-up-load-aware-wave";
      if (isRouteSwitch) {
        containerEl.dataset.pageTransitionCount = String(
          Number(containerEl.dataset.pageTransitionCount || "0") + 1,
        );
      }
    }

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!isRouteSwitch || prefersReducedMotion) {
      if (containerEl) {
        containerEl.style.opacity = "";
        containerEl.dataset.pageRevealed = "true";
      }
      return;
    }

    const rippleHost = rippleOverlayRef?.current;
    if (!rippleHost) {
      if (containerEl) {
        containerEl.style.opacity = "";
        containerEl.dataset.pageRevealed = "true";
      }
      return;
    }

    let cancelled = false;
    let riseFinished = false;
    let recedeStarted = false;
    let revealed = false;

    let idleDebounceTimer: number | null = null;
    let maxWaitTimer: number | null = null;
    let fallbackRecedeTimer: number | null = null;

    let primaryRiseAnim: Animation | null = null;
    let secondaryRiseAnim: Animation | null = null;
    let primaryHoldAnim: Animation | null = null;
    let secondaryHoldAnim: Animation | null = null;
    let primaryRecedeAnim: Animation | null = null;
    let secondaryRecedeAnim: Animation | null = null;
    let contentWipeAnim: Animation | null = null;

    const clearTimers = () => {
      if (idleDebounceTimer !== null) {
        window.clearTimeout(idleDebounceTimer);
        idleDebounceTimer = null;
      }
      if (maxWaitTimer !== null) {
        window.clearTimeout(maxWaitTimer);
        maxWaitTimer = null;
      }
      if (fallbackRecedeTimer !== null) {
        window.clearTimeout(fallbackRecedeTimer);
        fallbackRecedeTimer = null;
      }
    };

    const finishReveal = () => {
      if (cancelled || revealed) return;
      revealed = true;
      clearTimers();
      if (containerEl) {
        containerEl.style.opacity = "";
        containerEl.dataset.pageRevealed = "true";
      }
    };

    const primaryWave = rippleHost.querySelector<HTMLElement>("[data-wave-layer='primary']");
    const secondaryWave = rippleHost.querySelector<HTMLElement>("[data-wave-layer='secondary']");

    const startRecedePhase = () => {
      if (cancelled || recedeStarted) return;
      recedeStarted = true;
      clearTimers();
      primaryHoldAnim?.cancel();
      secondaryHoldAnim?.cancel();

      // Progressively reveal page content from top to bottom right behind the receding wave crest
      if (containerEl) {
        containerEl.getAnimations?.().forEach((anim) => anim.cancel());
        containerEl.dataset.pageRevealed = "receding";
        const supportsInsetClip =
          typeof CSS !== "undefined" &&
          typeof CSS.supports === "function" &&
          CSS.supports("clip-path", "inset(0% 0% 100% 0%)");

        if (supportsInsetClip && typeof containerEl.animate === "function") {
          contentWipeAnim = containerEl.animate(
            [
              { clipPath: "inset(0% 0% 100% 0%)" },
              { clipPath: "inset(0% 0% 48% 0%)", offset: 0.52 },
              { clipPath: "inset(0% 0% 0% 0%)" },
            ],
            { duration: WAVE_RECEDE_MS, easing: SLOW_WAVE_EASING, fill: "none" },
          );
          containerEl.style.opacity = "";
        } else if (typeof containerEl.animate === "function") {
          containerEl.style.opacity = "";
          contentWipeAnim = containerEl.animate(
            [{ opacity: 0 }, { opacity: 1 }],
            { duration: WAVE_RECEDE_MS, easing: SLOW_WAVE_EASING, fill: "none" },
          );
        } else {
          containerEl.style.opacity = "";
        }
      }

      if (primaryWave && typeof primaryWave.animate === "function") {
        primaryWave.getAnimations?.().forEach((anim) => anim.cancel());
        primaryRecedeAnim = primaryWave.animate(
          [
            { transform: "translate3d(-18%, -4%, 0)", opacity: 0.96 },
            { transform: "translate3d(-32%, 50%, 0)", opacity: 0.84, offset: 0.52 },
            { transform: "translate3d(-44%, 106%, 0)", opacity: 0 },
          ],
          { duration: WAVE_RECEDE_MS, easing: SLOW_WAVE_EASING, fill: "none" },
        );
      }

      if (secondaryWave && typeof secondaryWave.animate === "function") {
        secondaryWave.getAnimations?.().forEach((anim) => anim.cancel());
        secondaryRecedeAnim = secondaryWave.animate(
          [
            { transform: "translate3d(-14%, 0%, 0)", opacity: 0.9 },
            { transform: "translate3d(-4%, 54%, 0)", opacity: 0.74, offset: 0.54 },
            { transform: "translate3d(6%, 108%, 0)", opacity: 0 },
          ],
          { duration: WAVE_RECEDE_MS + 60, delay: 40, easing: SLOW_WAVE_EASING, fill: "none" },
        );
      }

      const endAnim = secondaryRecedeAnim ?? primaryRecedeAnim ?? contentWipeAnim;
      if (endAnim) {
        endAnim.onfinish = finishReveal;
      }
      fallbackRecedeTimer = window.setTimeout(finishReveal, WAVE_RECEDE_MS + 180);
    };

    const startGentleHoldUndulation = () => {
      if (cancelled || recedeStarted) return;
      if (primaryWave && typeof primaryWave.animate === "function") {
        primaryHoldAnim = primaryWave.animate(
          [
            { transform: "translate3d(-18%, 0%, 0)", opacity: 0.96 },
            { transform: "translate3d(-24%, 2%, 0)", opacity: 0.96 },
            { transform: "translate3d(-18%, 0%, 0)", opacity: 0.96 },
          ],
          { duration: 1300, iterations: Infinity, easing: "ease-in-out" },
        );
      }
      if (secondaryWave && typeof secondaryWave.animate === "function") {
        secondaryHoldAnim = secondaryWave.animate(
          [
            { transform: "translate3d(-14%, 4%, 0)", opacity: 0.9 },
            { transform: "translate3d(-8%, 2%, 0)", opacity: 0.9 },
            { transform: "translate3d(-14%, 4%, 0)", opacity: 0.9 },
          ],
          { duration: 1450, iterations: Infinity, easing: "ease-in-out" },
        );
      }
    };

    const scheduleCompletionIfLoaded = () => {
      if (cancelled || !riseFinished || recedeStarted) return;
      if (idleDebounceTimer !== null) {
        window.clearTimeout(idleDebounceTimer);
        idleDebounceTimer = null;
      }
      if (getInFlightApiCount() === 0) {
        idleDebounceTimer = window.setTimeout(() => {
          if (!cancelled && !recedeStarted && getInFlightApiCount() === 0) {
            startRecedePhase();
          }
        }, API_SETTLE_DEBOUNCE_MS);
      }
    };

    const handleApiActivity = () => {
      scheduleCompletionIfLoaded();
    };

    window.addEventListener("api-activity", handleApiActivity);

    // Hide page content until slow bottom-to-top rise + page load + downward recede finish
    if (containerEl) {
      containerEl.getAnimations?.().forEach((anim) => anim.cancel());
      containerEl.style.opacity = "0";
      containerEl.dataset.pageRevealed = "false";
    }

    if (primaryWave && typeof primaryWave.animate === "function") {
      primaryWave.getAnimations?.().forEach((anim) => anim.cancel());
      primaryRiseAnim = primaryWave.animate(
        [
          { transform: "translate3d(0%, 104%, 0)", opacity: 0.92 },
          { transform: "translate3d(-10%, 44%, 0)", opacity: 0.98, offset: 0.52 },
          { transform: "translate3d(-18%, 0%, 0)", opacity: 0.96 },
        ],
        { duration: WAVE_RISE_MS, easing: SLOW_WAVE_EASING, fill: "forwards" },
      );
    }

    if (secondaryWave && typeof secondaryWave.animate === "function") {
      secondaryWave.getAnimations?.().forEach((anim) => anim.cancel());
      secondaryRiseAnim = secondaryWave.animate(
        [
          { transform: "translate3d(-32%, 108%, 0)", opacity: 0.84 },
          { transform: "translate3d(-22%, 48%, 0)", opacity: 0.92, offset: 0.54 },
          { transform: "translate3d(-14%, 4%, 0)", opacity: 0.9 },
        ],
        { duration: WAVE_RISE_MS + 60, delay: 60, easing: SLOW_WAVE_EASING, fill: "forwards" },
      );
    }

    const riseCompleteAnim = secondaryRiseAnim ?? primaryRiseAnim;
    const onRiseFinished = () => {
      if (cancelled || riseFinished) return;
      riseFinished = true;
      if (getInFlightApiCount() > 0) {
        startGentleHoldUndulation();
      }
      scheduleCompletionIfLoaded();
    };

    if (riseCompleteAnim) {
      riseCompleteAnim.onfinish = onRiseFinished;
    } else {
      onRiseFinished();
    }

    maxWaitTimer = window.setTimeout(() => {
      if (!cancelled && !recedeStarted) {
        riseFinished = true;
        startRecedePhase();
      }
    }, MAX_WAIT_FOR_LOAD_MS);

    return () => {
      cancelled = true;
      clearTimers();
      window.removeEventListener("api-activity", handleApiActivity);
      primaryRiseAnim?.cancel();
      secondaryRiseAnim?.cancel();
      primaryHoldAnim?.cancel();
      secondaryHoldAnim?.cancel();
      primaryRecedeAnim?.cancel();
      secondaryRecedeAnim?.cancel();
      contentWipeAnim?.cancel();
      if (containerEl) {
        containerEl.style.opacity = "";
      }
    };
  }, [pathname, containerRef, rippleOverlayRef]);
}
