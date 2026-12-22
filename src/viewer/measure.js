// viewer/measure.js — the exact size of a box. clientWidth is rounded: on a phone
// 411.43 px wide, each page of a flyer stood half a pixel further aside than the
// one before it.

export function sizeOf(node) {
  const { width, height } = getComputedStyle(node);
  return {
    w: Math.max(1, parseFloat(width) || node.clientWidth),
    h: Math.max(1, parseFloat(height) || node.clientHeight),
  };
}
