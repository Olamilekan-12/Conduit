/**
 * Fixed-height windowing: which rows exist in the DOM for a given scroll position. `offsetTop` is
 * where the first rendered row sits inside a spacer of `total` height, so the scrollbar stays honest.
 */
export function computeWindow(scrollTop: number, viewport: number, rowHeight: number, count: number, overscan = 6) {
  const first = Math.floor(scrollTop / rowHeight);
  const last = Math.ceil((scrollTop + viewport) / rowHeight);
  const start = Math.max(0, Math.min(first - overscan, count));
  const end = Math.max(start, Math.min(count, last + overscan));
  return { start, end, offsetTop: start * rowHeight, total: count * rowHeight };
}

/** scrollTop that brings row `index` fully into view with the least movement, or the current one if it already is. */
export function scrollToReveal(index: number, scrollTop: number, viewport: number, rowHeight: number, headerHeight = 0) {
  const top = index * rowHeight;
  const bottom = top + rowHeight;
  if (top < scrollTop + headerHeight) return Math.max(0, top - headerHeight);
  if (bottom > scrollTop + viewport) return bottom - viewport;
  return scrollTop;
}
