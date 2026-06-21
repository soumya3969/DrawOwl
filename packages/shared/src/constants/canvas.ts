// ============================================================
// DrawFlow Canvas Constants
// ============================================================

export const CANVAS = {
  MIN_SCALE: 0.1,
  MAX_SCALE: 10,
  DEFAULT_SCALE: 1,
  DEFAULT_BACKGROUND_COLOR: '#ffffff',
  GRID_SIZE: 20,
  GRID_COLOR: '#e5e7eb',
  GRID_OPACITY: 0.5,
  SNAP_THRESHOLD: 5,
  MIN_ELEMENT_SIZE: 5,
  MAX_ELEMENT_SIZE: 10000,
  SELECTION_COLOR: '#3b82f6',
  SELECTION_DASH: [5, 5],
  HOVER_COLOR: '#60a5fa',
  GUIDE_COLOR: '#ef4444',
  GUIDE_WIDTH: 1,
} as const;

export const DRAWING = {
  MIN_STROKE_WIDTH: 1,
  MAX_STROKE_WIDTH: 32,
  DEFAULT_STROKE_WIDTH: 2,
  MIN_OPACITY: 0.1,
  MAX_OPACITY: 1,
  DEFAULT_OPACITY: 1,
  SIMPLIFY_TOLERANCE: 1.0,
  SMOOTHING: 0.5,
  PRESSURE_SENSITIVITY: 0.5,
} as const;

export const COLORS = {
  // Default palette
  palette: [
    '#000000', '#ffffff', '#ef4444', '#f97316', '#eab308',
    '#22c55e', '#14b8a6', '#3b82f6', '#6366f1', '#a855f7',
    '#ec4899', '#f43f5e', '#78716c', '#64748b', '#0ea5e9',
  ],
  // User presence colors
  presence: [
    '#ef4444', '#f97316', '#eab308', '#22c55e', '#14b8a6',
    '#3b82f6', '#6366f1', '#a855f7', '#ec4899', '#f43f5e',
  ],
  // Shape fill colors
  fills: [
    'transparent', '#fef2f2', '#fff7ed', '#fefce8', '#f0fdf4',
    '#f0fdfa', '#eff6ff', '#eef2ff', '#faf5ff', '#fdf2f8',
  ],
} as const;

export const FONTS = {
  families: {
    inter: 'Inter, system-ui, sans-serif',
    arial: 'Arial, Helvetica, sans-serif',
    times: 'Times New Roman, Times, serif',
    courier: 'Courier New, Courier, monospace',
    georgia: 'Georgia, serif',
  },
  sizes: [12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 64, 72, 96],
  defaultSize: 16,
  defaultFamily: 'inter' as const,
} as const;

export const SHORTCUTS = {
  select: 'v',
  pan: 'h',
  pencil: 'p',
  pen: 'n',
  marker: 'm',
  highlighter: 'l',
  eraser: 'e',
  rectangle: 'r',
  circle: 'o',
  triangle: 'g',
  diamond: 'd',
  line: 'l',
  arrow: 'a',
  text: 't',
  frame: 'f',
  stickyNote: 's',
  undo: 'mod+z',
  redo: 'mod+shift+z',
  copy: 'mod+c',
  paste: 'mod+v',
  duplicate: 'mod+d',
  delete: 'backspace',
  selectAll: 'mod+a',
  group: 'mod+g',
  ungroup: 'mod+shift+g',
  zoomIn: 'mod+=',
  zoomOut: 'mod+-',
  zoomReset: 'mod+0',
  fitToScreen: 'mod+1',
  moveUp: 'mod+shift+up',
  moveDown: 'mod+shift+down',
  moveToFront: 'mod+shift+]',
  moveToBack: 'mod+shift+[',
  toggleGrid: "mod+'",
  toggleSnap: 'mod+shift+\\',
  export: 'mod+shift+e',
  save: 'mod+s',
} as const;

export const PERFORMANCE = {
  MAX_ELEMENTS: 10000,
  TARGET_FPS: 60,
  BATCH_UPDATE_INTERVAL: 16,
  VIRTUALIZATION_MARGIN: 200,
  DEBOUNCE_MS: 100,
  THROTTLE_MS: 16,
  LAZY_RENDER_THRESHOLD: 1000,
} as const;

export const EXPORT = {
  DEFAULT_SCALE: 2,
  DEFAULT_QUALITY: 0.92,
  DEFAULT_FORMAT: 'png' as const,
  MAX_DIMENSION: 8192,
  PADDING: 20,
  SUPPORTED_FORMATS: ['png', 'jpg', 'svg', 'webp', 'pdf', 'json'] as const,
} as const;

export const STORAGE = {
  DB_NAME: 'drawflow-offline',
  DB_VERSION: 1,
  STORES: {
    BOARDS: 'boards',
    ELEMENTS: 'elements',
    PENDING_CHANGES: 'pendingChanges',
    ASSETS: 'assets',
  },
  MAX_CACHE_SIZE: 50 * 1024 * 1024, // 50MB
} as const;
