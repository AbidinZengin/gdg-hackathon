export const BRAND = {
  name: 'Jelly',
  tagline: 'Smart Study Studio',
  description:
    'Brings handwritten notes, PDF study materials, and deterministic AI feedback together in one calm workspace.',
  version: 'v1.0',
} as const;

/** Backend API Contract — Page Geometry (do not modify) */
export const PAGE_GEOMETRY = {
  WIDTH: 1000,
  HEIGHT: 1414,
  LINE_HEIGHT: 40,
  LINE_COUNT: 36,
} as const;

/** PDF upload limits */
export const PDF_LIMITS = {
  MAX_SIZE_BYTES: 20 * 1024 * 1024, // 20 MB
  MAX_SIZE_LABEL: '20 MB',
  MAX_PAGES: 100,
} as const;

export function yToLine(y: number): number {
  return Math.max(1, Math.min(PAGE_GEOMETRY.LINE_COUNT, Math.floor(y / PAGE_GEOMETRY.LINE_HEIGHT) + 1));
}

export function lineToY(line: number): number {
  return (Math.max(1, Math.min(PAGE_GEOMETRY.LINE_COUNT, line)) - 1) * PAGE_GEOMETRY.LINE_HEIGHT;
}
