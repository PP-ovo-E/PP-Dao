import { useCallback, useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import { clamp } from "../../utils/number";

/**
 * Moves the liquid-glass highlight with the pointer, easing towards the target
 * so the glass feels like it has weight. The highlight only exists while the
 * pointer is over the island, and entering from an edge starts at the cursor
 * instead of sliding across the surface.
 */
export function useGlassPointer(isLiquidGlass: boolean) {
  const frameRef = useRef<number | null>(null);
  const target = useRef({ x: 50, y: 18 });
  const current = useRef({ x: 50, y: 18 });
  const element = useRef<HTMLElement | null>(null);
  const active = useRef(false);

  const stop = useCallback(() => {
    if (frameRef.current !== null) {
      window.cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
  }, []);

  const tick = useCallback(() => {
    const node = element.current;
    if (!node) {
      frameRef.current = null;
      return;
    }
    current.current = {
      x: current.current.x + (target.current.x - current.current.x) * 0.22,
      y: current.current.y + (target.current.y - current.current.y) * 0.22,
    };
    node.style.setProperty("--glass-pointer-x", `${current.current.x.toFixed(2)}%`);
    node.style.setProperty("--glass-pointer-y", `${current.current.y.toFixed(2)}%`);

    const settled =
      Math.abs(target.current.x - current.current.x) < 0.15 &&
      Math.abs(target.current.y - current.current.y) < 0.15;

    frameRef.current = settled ? null : window.requestAnimationFrame(tick);
  }, []);

  useEffect(() => stop, [stop]);

  const handleGlassPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (
        !isLiquidGlass ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        return;
      }
      element.current = event.currentTarget;
      const entering = !active.current;
      active.current = true;
      event.currentTarget.style.setProperty("--glass-pointer-strength", "1");

      const rect = event.currentTarget.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        return;
      }
      const next = {
        x: clamp((event.clientX - rect.left) / rect.width, 0, 1) * 100,
        y: clamp((event.clientY - rect.top) / rect.height, 0, 1) * 100,
      };
      if (entering) {
        current.current = { ...next };
        event.currentTarget.style.setProperty("--glass-pointer-x", `${next.x.toFixed(2)}%`);
        event.currentTarget.style.setProperty("--glass-pointer-y", `${next.y.toFixed(2)}%`);
      }
      // Directional sheen: the light band crosses the glass from the pointer side.
      const angle = (Math.atan2(next.y - 50, next.x - 50) * 180) / Math.PI + 90;
      event.currentTarget.style.setProperty("--glass-light-angle", `${angle.toFixed(1)}deg`);
      target.current = next;
      if (frameRef.current === null) {
        frameRef.current = window.requestAnimationFrame(tick);
      }
    },
    [isLiquidGlass, tick],
  );

  const resetGlassPointer = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (!isLiquidGlass) {
        return;
      }
      element.current = event.currentTarget;
      active.current = false;
      event.currentTarget.style.setProperty("--glass-pointer-strength", "0");
      target.current = { x: 50, y: 18 };
      if (frameRef.current === null) {
        frameRef.current = window.requestAnimationFrame(tick);
      }
    },
    [isLiquidGlass, tick],
  );

  return { handleGlassPointerMove, resetGlassPointer };
}
