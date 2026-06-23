// ============================================================
// DrawFlow Canvas Types – Core type system for the whiteboard
// ============================================================

export type ToolType =
  | 'select'
  | 'pan'
  | 'pencil'
  | 'pen'
  | 'marker'
  | 'highlighter'
  | 'eraser'
  | 'laser'
  | 'rectangle'
  | 'rounded-rectangle'
  | 'circle'
  | 'ellipse'
  | 'triangle'
  | 'diamond'
  | 'hexagon'
  | 'star'
  | 'arrow'
  | 'line'
  | 'connector-straight'
  | 'connector-curved'
  | 'connector-orthogonal'
  | 'text'
  | 'image'
  | 'frame'
  | 'sticky-note';

export type StrokeStyle = 'solid' | 'dashed' | 'dotted';
export type FillStyle = 'solid' | 'hachure' | 'cross-hatch' | 'none';
export type FontFamily = 'inter' | 'arial' | 'times' | 'courier' | 'georgia';
export type TextAlign = 'left' | 'center' | 'right';
export type VerticalAlign = 'top' | 'middle' | 'bottom';
export type Arrowhead = 'none' | 'arrow' | 'triangle' | 'circle' | 'diamond' | 'bar';
export type ConnectorType = 'straight' | 'curved' | 'orthogonal';
export type LineCap = 'butt' | 'round' | 'square';
export type LineJoin = 'miter' | 'round' | 'bevel';

export interface Point {
  x: number;
  y: number;
}

export interface Dimensions {
  width: number;
  height: number;
}

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface CanvasTransform {
  x: number;
  y: number;
  scale: number;
  rotation: number;
}

export interface CanvasViewport {
  x: number;
  y: number;
  width: number;
  height: number;
  scale: number;
}

export interface GridSettings {
  enabled: boolean;
  type: 'dots' | 'lines' | 'grid';
  size: number;
  color: string;
  opacity: number;
  snap: boolean;
  snapThreshold: number;
}

export interface SnapSettings {
  enabled: boolean;
  snapToGrid: boolean;
  snapToObjects: boolean;
  snapToGuides: boolean;
  threshold: number;
}

// ---- Element Base ----

export type ElementType =
  | 'rectangle'
  | 'rounded-rectangle'
  | 'circle'
  | 'ellipse'
  | 'triangle'
  | 'diamond'
  | 'hexagon'
  | 'star'
  | 'arrow'
  | 'line'
  | 'connector'
  | 'freehand'
  | 'text'
  | 'image'
  | 'frame'
  | 'sticky-note'
  | 'group';

export interface BaseElement {
  id: string;
  type: ElementType;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  isLocked: boolean;
  isVisible: boolean;
  isDeleted: boolean;
  layerId: string;
  groupId: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  updatedBy: string;
  zIndex: number;
  metadata: Record<string, unknown>;
}

// ---- Shape Elements ----

export interface ShapeStyle {
  strokeColor: string;
  strokeWidth: number;
  strokeStyle: StrokeStyle;
  fillColor: string;
  fillStyle: FillStyle;
  roughness: number;
  roundness: number;
}

export interface RectangleElement extends BaseElement {
  type: 'rectangle' | 'rounded-rectangle';
  style: ShapeStyle;
  cornerRadius: number;
}

export interface CircleElement extends BaseElement {
  type: 'circle' | 'ellipse';
  style: ShapeStyle;
  radius: number;
  startAngle: number;
  endAngle: number;
}

export interface TriangleElement extends BaseElement {
  type: 'triangle';
  style: ShapeStyle;
  subtype: 'equilateral' | 'isosceles' | 'right' | 'scalene';
}

export interface DiamondElement extends BaseElement {
  type: 'diamond';
  style: ShapeStyle;
}

export interface HexagonElement extends BaseElement {
  type: 'hexagon';
  style: ShapeStyle;
}

export interface StarElement extends BaseElement {
  type: 'star';
  style: ShapeStyle;
  points: number;
  innerRadiusRatio: number;
}

// ---- Line / Arrow / Connector ----

export interface LineElement extends BaseElement {
  type: 'line' | 'arrow';
  points: Point[];
  style: ShapeStyle;
  startArrowhead: Arrowhead;
  endArrowhead: Arrowhead;
  lineCap: LineCap;
  lineJoin: LineJoin;
}

export interface ConnectorElement extends BaseElement {
  type: 'connector';
  points: Point[];
  style: ShapeStyle;
  connectorType: ConnectorType;
  startArrowhead: Arrowhead;
  endArrowhead: Arrowhead;
  startElementId: string | null;
  endElementId: string | null;
}

// ---- Freehand Drawing ----

export interface FreehandElement extends BaseElement {
  type: 'freehand';
  points: Point[];
  pressures: number[];
  style: {
    strokeColor: string;
    strokeWidth: number;
    opacity: number;
    tool: 'pencil' | 'pen' | 'marker' | 'highlighter';
  };
  isClosed: boolean;
  simplifyTolerance: number;
}

// ---- Text ----

export interface TextStyle {
  fontFamily: FontFamily;
  fontSize: number;
  fontWeight: number;
  fontStyle: 'normal' | 'italic';
  textAlign: TextAlign;
  verticalAlign: VerticalAlign;
  color: string;
  backgroundColor: string;
  lineHeight: number;
  letterSpacing: number;
  textDecoration: 'none' | 'underline' | 'line-through';
}

export interface TextElement extends BaseElement {
  type: 'text';
  text: string;
  style: TextStyle;
  autoResize: boolean;
  isEditing: boolean;
}

// ---- Image ----

export interface ImageElement extends BaseElement {
  type: 'image';
  src: string;
  originalWidth: number;
  originalHeight: number;
  crop: { x: number; y: number; width: number; height: number } | null;
  filters: {
    brightness: number;
    contrast: number;
    saturation: number;
    blur: number;
  };
}

// ---- Frame ----

export interface FrameElement extends BaseElement {
  type: 'frame';
  title: string;
  backgroundColor: string;
  borderColor: string;
  borderWidth: number;
}

// ---- Sticky Note ----

export interface StickyNoteElement extends BaseElement {
  type: 'sticky-note';
  text: string;
  style: TextStyle;
  backgroundColor: string;
  borderColor: string;
}

// ---- Group ----

export interface GroupElement extends BaseElement {
  type: 'group';
  childrenIds: string[];
  expanded: boolean;
}

// ---- Union ----

export type CanvasElement =
  | RectangleElement
  | CircleElement
  | TriangleElement
  | DiamondElement
  | HexagonElement
  | StarElement
  | LineElement
  | ConnectorElement
  | FreehandElement
  | TextElement
  | ImageElement
  | FrameElement
  | StickyNoteElement
  | GroupElement;

// ---- Layers ----

export interface Layer {
  id: string;
  name: string;
  isVisible: boolean;
  isLocked: boolean;
  zIndex: number;
  elementIds: string[];
  parentId: string | null;
  createdAt: string;
  updatedAt: string;
}

// ---- Canvas State ----

export interface CanvasState {
  elements: CanvasElement[];
  layers: Layer[];
  selectedElementIds: string[];
  activeLayerId: string;
  transform: CanvasTransform;
  viewport: CanvasViewport;
  grid: GridSettings;
  snap: SnapSettings;
  backgroundColor: string;
}

// ---- History ----

export interface HistoryEntry {
  id: string;
  timestamp: string;
  userId: string;
  action: string;
  snapshot: CanvasState;
  elementIds: string[];
}

// ---- Drawing Tool State ----

export interface DrawingToolState {
  activeTool: ToolType;
  color: string;
  strokeWidth: number;
  opacity: number;
  strokeStyle: StrokeStyle;
  fillColor: string;
  fillStyle: FillStyle;
  fontFamily: FontFamily;
  fontSize: number;
  roughness: number;
  roundness: number;
}

// ---- Alignment ----

export type AlignmentType =
  | 'align-left'
  | 'align-center-h'
  | 'align-right'
  | 'align-top'
  | 'align-center-v'
  | 'align-bottom'
  | 'distribute-h'
  | 'distribute-v';

// ---- Export ----

export type ExportFormat = 'png' | 'jpg' | 'svg' | 'webp' | 'pdf' | 'json';

export interface ExportOptions {
  format: ExportFormat;
  quality?: number;
  scale?: number;
  backgroundColor?: string;
  transparent?: boolean;
  selectedOnly?: boolean;
  selectedElementIds?: string[];
  padding?: number;
  cropToContent?: boolean;
}

// ---- Import ----

export type ImportFormat = 'json' | 'svg' | 'excalidraw';

export interface ImportOptions {
  format: ImportFormat;
  position: Point;
  preserveIds: boolean;
}
