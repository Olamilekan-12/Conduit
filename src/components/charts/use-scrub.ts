"use client";

import { useState } from "react";

/**
 * Shared hover and keyboard model: the pointer snaps to the nearest data position, arrow keys step
 * through the same positions. One tab stop per chart, so thirty bars do not mean thirty tab stops.
 */
export function useScrub(count: number, locate: (x: number) => number) {
  const [index, setIndex] = useState<number | null>(null);
  const clamp = (i: number) => Math.min(count - 1, Math.max(0, i));

  return {
    index,
    clear: () => setIndex(null),
    pointer: {
      onPointerMove: (e: React.PointerEvent<SVGRectElement>) => {
        const svg = e.currentTarget.ownerSVGElement;
        if (!svg) return;
        setIndex(clamp(locate(e.clientX - svg.getBoundingClientRect().left)));
      },
      onPointerLeave: () => setIndex(null),
    },
    keyboard: {
      onFocus: () => setIndex((i) => i ?? count - 1),
      onBlur: () => setIndex(null),
      onKeyDown: (e: React.KeyboardEvent) => {
        const step: Record<string, (i: number) => number> = {
          ArrowLeft: (i) => i - 1,
          ArrowRight: (i) => i + 1,
          Home: () => 0,
          End: () => count - 1,
        };
        const fn = step[e.key];
        if (!fn) return;
        e.preventDefault();
        setIndex((i) => clamp(fn(i ?? count - 1)));
      },
    },
  };
}
