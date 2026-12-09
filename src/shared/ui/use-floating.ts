import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";

const MARGIN = 8;
const GAP = 6;

export interface Placement {
  left: number;
  top: number;
  maxWidth: number;
  maxHeight: number;
}

/**
 * Pure placement: horizontally centered on the trigger but clamped inside the viewport; below the
 * trigger unless there is more room above. Width and height are limited to the available space.
 */
export function computePlacement(
  trigger: { left: number; right: number; top: number; bottom: number },
  size: { width: number; height: number },
  /** Visible area in layout-viewport coordinates; `left/top` are the visual viewport offsets (pinch zoom/pan). */
  viewport: { width: number; height: number; left?: number; top?: number },
  preferredMaxWidth: number,
  /** `center` (tooltips) or `start` (dropdowns: left edge aligned with the trigger). */
  align: "center" | "start" = "center",
): Placement {
  const vLeft = viewport.left ?? 0;
  const vTop = viewport.top ?? 0;
  const maxWidth = Math.max(
    0,
    Math.min(preferredMaxWidth, viewport.width - 2 * MARGIN),
  );
  const width = Math.min(size.width, maxWidth);
  const anchor =
    align === "start"
      ? trigger.left
      : (trigger.left + trigger.right) / 2 - width / 2;
  const left = Math.min(
    Math.max(anchor, vLeft + MARGIN),
    vLeft + viewport.width - MARGIN - width,
  );
  const below = vTop + viewport.height - trigger.bottom - GAP - MARGIN;
  const above = trigger.top - vTop - GAP - MARGIN;
  const useBelow = size.height <= below || below >= above;
  const maxHeight = Math.max(0, useBelow ? below : above);
  const height = Math.min(size.height, maxHeight);
  const top = useBelow ? trigger.bottom + GAP : trigger.top - GAP - height;
  return { left, top, maxWidth, maxHeight };
}

/** Same geometry (sub-pixel noise ignored): applying it again must not re-render. */
export function samePlacement(a: Placement | null, b: Placement | null) {
  if (a === b) return true;
  if (!a || !b) return false;
  const eq = (x: number, y: number) => Math.abs(x - y) < 0.5;
  return (
    eq(a.left, b.left) &&
    eq(a.top, b.top) &&
    eq(a.maxWidth, b.maxWidth) &&
    eq(a.maxHeight, b.maxHeight)
  );
}

/**
 * Keeps a floating element visible: measured after render, repositioned on scroll (any ancestor),
 * resize and visual-viewport changes (zoom). Returns the style to apply; hidden until measured.
 *
 * Idempotent by design (#155): `onOffscreen` is read through a ref, so an inline/unstable callback
 * never changes `update` or re-runs the layout effect, and an equivalent measurement keeps the
 * previous placement object (no state change, no render). A legitimately different geometry,
 * width cap or alignment still re-measures and re-renders.
 */
export function useFloating(
  open: boolean,
  triggerRef: RefObject<HTMLElement | null>,
  floatRef: RefObject<HTMLElement | null>,
  preferredMaxWidth: number,
  /** Called when the trigger scrolls out of view, so the floating element is dismissed. */
  onOffscreen?: () => void,
  align: "center" | "start" = "center",
): CSSProperties {
  const [placement, setPlacement] = useState<Placement | null>(null);
  const offscreenRef = useRef(onOffscreen);
  useLayoutEffect(() => {
    offscreenRef.current = onOffscreen;
  });
  const update = useCallback(() => {
    const trigger = triggerRef.current;
    const floating = floatRef.current;
    if (!trigger || !floating) return;
    const vv = window.visualViewport;
    const viewport = {
      width: vv?.width ?? window.innerWidth,
      height: vv?.height ?? window.innerHeight,
      left: vv?.offsetLeft ?? 0,
      top: vv?.offsetTop ?? 0,
    };
    // Natural size under the width cap (height cap is applied by the result).
    const prev = {
      maxHeight: floating.style.maxHeight,
      maxWidth: floating.style.maxWidth,
    };
    const scrollTop = floating.scrollTop;
    floating.style.maxHeight = "none";
    floating.style.maxWidth = `${Math.min(preferredMaxWidth, viewport.width - 2 * MARGIN)}px`;
    const size = { width: floating.offsetWidth, height: floating.offsetHeight };
    floating.style.maxHeight = prev.maxHeight;
    floating.style.maxWidth = prev.maxWidth;
    floating.scrollTop = scrollTop;
    const rect = trigger.getBoundingClientRect();
    const offscreen =
      rect.bottom <= viewport.top ||
      rect.top >= viewport.top + viewport.height ||
      rect.right <= viewport.left ||
      rect.left >= viewport.left + viewport.width;
    if (offscreen && offscreenRef.current) {
      offscreenRef.current();
      return;
    }
    const next = computePlacement(
      rect,
      size,
      viewport,
      preferredMaxWidth,
      align,
    );
    setPlacement((prev) => (samePlacement(prev, next) ? prev : next));
  }, [triggerRef, floatRef, preferredMaxWidth, align]);

  useLayoutEffect(() => {
    if (!open) {
      setPlacement(null);
      return;
    }
    update();
    // Scrolling INSIDE the floating element (a long option list) must not re-measure it: measuring
    // lifts its height cap for a moment, which would reset the list scroll position.
    const onScroll = (event: Event) => {
      if (!floatRef.current?.contains(event.target as Node)) update();
    };
    // Content/size changes while open (e.g. "custom" adds fields, a search shortens the list) re-measure
    // too. Coalesced per frame; safe from loops because `update` only changes `style` (not observed by
    // the MutationObserver), restores its transient styles synchronously, and an equivalent
    // measurement keeps the previous placement (no state change, no render).
    const floating = floatRef.current;
    let frame = 0;
    const schedule = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        update();
      });
    };
    const resizeObs =
      floating && typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(schedule)
        : null;
    const mutationObs =
      floating && typeof MutationObserver !== "undefined"
        ? new MutationObserver(schedule)
        : null;
    if (floating) {
      resizeObs?.observe(floating);
      mutationObs?.observe(floating, {
        childList: true,
        subtree: true,
        characterData: true,
      });
    }
    window.addEventListener("resize", update);
    window.addEventListener("scroll", onScroll, true);
    window.visualViewport?.addEventListener("resize", update);
    window.visualViewport?.addEventListener("scroll", update);
    return () => {
      cancelAnimationFrame(frame);
      resizeObs?.disconnect();
      mutationObs?.disconnect();
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", onScroll, true);
      window.visualViewport?.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("scroll", update);
    };
  }, [open, update, floatRef]);

  return placement
    ? {
        position: "fixed",
        left: placement.left,
        top: placement.top,
        maxWidth: placement.maxWidth,
        maxHeight: placement.maxHeight,
        overflowY: "auto",
      }
    : { position: "fixed", left: 0, top: 0, visibility: "hidden" };
}
