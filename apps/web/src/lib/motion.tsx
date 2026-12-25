import { useEffect, useRef, type ReactNode, type Ref } from "react";
import { useLocation } from "react-router-dom";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP, ScrollTrigger);

export { gsap, ScrollTrigger, useGSAP };

/**
 * Motion toolkit for Lighthouse Schools.
 *
 * One source of truth for every GSAP tween in the app. The design brief
 * (AGENTS.md) specifies: state 120ms ease-out, surface enter 200ms
 * cubic-bezier(.2,0,0,1), exit 150ms. We mirror those numbers in JS so the
 * CSS-only surfaces (dialogs, sheets, toasts) and the GSAP surfaces feel
 * like one system.
 */

export const EASE_ENTER = "cubic-bezier(0.2, 0, 0, 1)" as const;
export const EASE_EXIT = "cubic-bezier(0.3, 0, 1, 1)" as const;
export const EASE_STATE = "power2.out" as const;

let cachedReducedMotion: boolean | null = null;
/** Mirrors the CSS `prefers-reduced-motion` media query so JS tweens respect it. */
export function prefersReducedMotion(): boolean {
  if (cachedReducedMotion !== null) return cachedReducedMotion;
  cachedReducedMotion =
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return cachedReducedMotion;
}

/* -------------------------------------------------------------------------- */
/* Global micro-interactions: every button / link gets GSAP hover + press.     */
/* -------------------------------------------------------------------------- */

const INTERACTIVE_SELECTOR = [
  "button:not([data-motion='off'])",
  "[role='button']:not([data-motion='off'])",
  "a[href]:not([data-motion='off'])",
].join(", ");

function isInteractive(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) return null;
  return target.closest(INTERACTIVE_SELECTOR) as HTMLElement | null;
}

/**
 * Attaches one set of delegated listeners that give every button, link and
 * [role=button] in the app the same tactile micro-interaction:
 *  - hover lift (y: -1.5px) on fine pointers only
 *  - press (scale: 0.96) with an elastic release
 * Reduced-motion users get none of it (CSS still handles colour/state).
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (prefersReducedMotion()) return;

    const hoverable = window.matchMedia("(hover: hover)").matches;
    let hovered: HTMLElement | null = null;

    const lifted = new WeakSet<HTMLElement>();

    const setHover = (el: HTMLElement, hovering: boolean) => {
      if (!hoverable) return;
      if (hovering) {
        // Destructive actions stay calm: no playful lift.
        if (el.dataset.motion === "calm") return;
        // Never lift elements that already use a CSS transform for layout
        // (e.g. the -translate-y-1/2 centering on the password toggle) or
        // GSAP's pixel `y` would clobber the percentage offset.
        if (getComputedStyle(el).transform !== "none") return;
        lifted.add(el);
        gsap.to(el, { y: -1.5, duration: 0.16, ease: EASE_STATE, overwrite: "auto" });
      } else {
        if (!lifted.has(el)) return;
        lifted.delete(el);
        gsap.to(el, {
          y: 0,
          duration: 0.16,
          ease: EASE_STATE,
          overwrite: "auto",
          onComplete: () => gsap.set(el, { clearProps: "transform" }),
        });
      }
    };

    const onPointerOver = (event: PointerEvent) => {
      const el = isInteractive(event.target);
      if (!el) return;
      if (hovered && hovered !== el) setHover(hovered, false);
      hovered = el;
      setHover(el, true);
    };

    const onPointerOut = (event: PointerEvent) => {
      const el = isInteractive(event.target);
      const next = isInteractive(event.relatedTarget);
      if (el && next !== el) {
        setHover(el, false);
        if (hovered === el) hovered = null;
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      const el = isInteractive(event.target);
      if (!el) return;
      if (el.getAttribute("aria-disabled") === "true") return;
      gsap.to(el, { scale: 0.96, duration: 0.12, ease: EASE_STATE, overwrite: "auto" });
    };

    const onPointerUp = (event: PointerEvent) => {
      const el = isInteractive(event.target);
      if (!el) return;
      // Destructive actions release without the playful elastic bounce.
      const calm = el.dataset.motion === "calm";
      gsap.to(el, {
        scale: 1,
        duration: calm ? 0.2 : 0.35,
        ease: calm ? EASE_STATE : "back.out(2.5)",
        overwrite: "auto",
        onComplete: () => gsap.set(el, { clearProps: "transform" }),
      });
    };

    document.addEventListener("pointerover", onPointerOver, { passive: true });
    document.addEventListener("pointerout", onPointerOut, { passive: true });
    document.addEventListener("pointerdown", onPointerDown, { passive: true });
    document.addEventListener("pointerup", onPointerUp, { passive: true });
    document.addEventListener("pointercancel", onPointerUp, { passive: true });

    return () => {
      document.removeEventListener("pointerover", onPointerOver);
      document.removeEventListener("pointerout", onPointerOut);
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("pointerup", onPointerUp);
      document.removeEventListener("pointercancel", onPointerUp);
    };
  }, []);

  return <>{children}</>;
}

/* -------------------------------------------------------------------------- */
/* Page transition: staggers every section of a routed page in on entry.       */
/* -------------------------------------------------------------------------- */

/**
 * Wrap an <Outlet/>. On every pathname change it re-runs and staggers the
 * page's top-level sections in with a fade + rise. Rendered with
 * `display: contents` so it never alters layout.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const location = useLocation();

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      const wrapper = ref.current;
      if (!wrapper) return;

      // A page normally renders a single root (e.g. `<div class="space-y-5">`).
      // Stagger that root's direct children; fall back to the wrapper's own
      // children when a page renders a fragment.
      const pageRoot = wrapper.firstElementChild;
      const items = Array.from(pageRoot ? pageRoot.children : wrapper.children);
      if (items.length === 0) return;

      gsap.fromTo(
        items,
        { autoAlpha: 0, y: 16 },
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.5,
          ease: EASE_ENTER,
          stagger: 0.07,
          clearProps: "all",
        },
      );
    },
    { scope: ref, dependencies: [location.pathname] },
  );

  return (
    <div ref={ref} className="contents">
      {children}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Reveal on scroll (for below-the-fold content).                              */
/* -------------------------------------------------------------------------- */

interface RevealProps {
  children: ReactNode;
  className?: string;
  /** Stagger delay between children in seconds. */
  stagger?: number;
  as?: "div" | "section" | "ul" | "ol" | "li" | "span";
}

/** Reveals its children with a stagger the first time they enter the viewport. */
export function Reveal({ children, className, stagger = 0.06, as: Tag = "div" }: RevealProps) {
  const ref = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      const scope = ref.current;
      if (!scope) return;
      const items = Array.from(scope.children);
      if (items.length === 0) return;
      gsap.fromTo(
        items,
        { autoAlpha: 0, y: 14 },
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.5,
          ease: EASE_ENTER,
          stagger,
          clearProps: "all",
          scrollTrigger: {
            trigger: scope,
            start: "top 88%",
            once: true,
          },
        },
      );
    },
    { scope: ref },
  );

  const TagComponent = Tag as "div";
  return (
    <TagComponent ref={ref as Ref<HTMLDivElement>} className={className}>
      {children}
    </TagComponent>
  );
}

/* -------------------------------------------------------------------------- */
/* Magnetic hover (subtle, desktop nav).                                       */
/* -------------------------------------------------------------------------- */

/**
 * Makes a nav target gently follow the cursor. Returns a ref to spread onto an
 * element that already handles its own pointer move/leave events.
 */
export function useMagnetic<T extends HTMLElement>(strength = 0.3, maxShift = 8) {
  const ref = useRef<T | null>(null);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const el = ref.current;
    if (!el) return;
    if (!window.matchMedia("(hover: hover)").matches) return;

    const onMove = (event: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      const dx = event.clientX - (rect.left + rect.width / 2);
      const dy = event.clientY - (rect.top + rect.height / 2);
      const shiftX = Math.max(-maxShift, Math.min(maxShift, dx * strength));
      const shiftY = Math.max(-maxShift, Math.min(maxShift, dy * strength));
      gsap.to(el, { x: shiftX, y: shiftY, duration: 0.35, ease: EASE_STATE, overwrite: "auto" });
    };
    const onLeave = () => {
      gsap.to(el, { x: 0, y: 0, duration: 0.45, ease: "back.out(1.6)", overwrite: "auto" });
    };

    el.addEventListener("pointermove", onMove, { passive: true });
    el.addEventListener("pointerleave", onLeave, { passive: true });
    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
    };
  }, [strength, maxShift]);

  return ref;
}