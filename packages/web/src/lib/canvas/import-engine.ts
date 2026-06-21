// ============================================================
// DrawFlow Canvas Import Engine
// Imports JSON, SVG, and Excalidraw files
// ============================================================

import type { CanvasElement, ImportOptions, ImportFormat, Point } from '@drawflow/shared';
import { generateId } from '@drawflow/shared';

interface DrawFlowImportData {
  version: string;
  type: string;
  elements: CanvasElement[];
}

// ---- Import from JSON ----

export function importFromJSON(
  jsonString: string,
  options: ImportOptions,
): CanvasElement[] {
  const data: DrawFlowImportData = JSON.parse(jsonString);

  if (!data.elements || !Array.isArray(data.elements)) {
    throw new Error('Invalid DrawFlow JSON: missing elements array');
  }

  const { position, preserveIds } = options;

  return data.elements.map((el) => {
    const id = preserveIds ? el.id : generateId();
    const offsetX = position.x - (data.elements[0]?.x || 0);
    const offsetY = position.y - (data.elements[0]?.y || 0);

    return {
      ...el,
      id,
      x: el.x + offsetX,
      y: el.y + offsetY,
      createdAt: preserveIds ? el.createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  });
}

// ---- Import from SVG ----

export function importFromSVG(
  svgString: string,
  options: ImportOptions,
): CanvasElement[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgString, 'image/svg+xml');
  const svg = doc.documentElement;

  if (!svg || svg.tagName !== 'svg') {
    throw new Error('Invalid SVG file');
  }

  const elements: CanvasElement[] = [];
  const { position } = options;

  // Parse SVG elements
  const svgElements = svg.querySelectorAll('rect, circle, ellipse, path, text, line, polyline, polygon');

  svgElements.forEach((svgEl) => {
    const element = parseSVGElement(svgEl, position);
    if (element) elements.push(element);
  });

  return elements;
}

function parseSVGElement(svgEl: Element, offset: Point): CanvasElement | null {
  const id = generateId();
  const baseProps = {
    id,
    name: svgEl.tagName,
    rotation: 0,
    opacity: parseFloat(svgEl.getAttribute('opacity') || '1'),
    isLocked: false,
    isVisible: true,
    isDeleted: false,
    layerId: 'default-layer',
    groupId: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdBy: 'import',
    updatedBy: 'import',
    zIndex: 0,
    metadata: { imported: true },
  };

  const tag = svgEl.tagName.toLowerCase();

  try {
    switch (tag) {
      case 'rect': {
        const x = parseFloat(svgEl.getAttribute('x') || '0') + offset.x;
        const y = parseFloat(svgEl.getAttribute('y') || '0') + offset.y;
        const width = parseFloat(svgEl.getAttribute('width') || '100');
        const height = parseFloat(svgEl.getAttribute('height') || '100');
        const rx = parseFloat(svgEl.getAttribute('rx') || '0');
        return {
          ...baseProps,
          type: rx > 0 ? 'rounded-rectangle' : 'rectangle',
          x, y, width, height,
          style: {
            strokeColor: svgEl.getAttribute('stroke') || '#000000',
            strokeWidth: parseFloat(svgEl.getAttribute('stroke-width') || '2'),
            strokeStyle: 'solid',
            fillColor: svgEl.getAttribute('fill') || 'transparent',
            fillStyle: 'none',
            roughness: 0,
            roundness: 0,
          },
          cornerRadius: rx,
        } as any;
      }
      case 'circle': {
        const cx = parseFloat(svgEl.getAttribute('cx') || '0') + offset.x;
        const cy = parseFloat(svgEl.getAttribute('cy') || '0') + offset.y;
        const r = parseFloat(svgEl.getAttribute('r') || '50');
        return {
          ...baseProps,
          type: 'circle',
          name: 'Circle',
          x: cx - r,
          y: cy - r,
          width: r * 2,
          height: r * 2,
          style: {
            strokeColor: svgEl.getAttribute('stroke') || '#000000',
            strokeWidth: parseFloat(svgEl.getAttribute('stroke-width') || '2'),
            strokeStyle: 'solid',
            fillColor: svgEl.getAttribute('fill') || 'transparent',
            fillStyle: 'none',
            roughness: 0,
            roundness: 0,
          },
        } as any;
      }
      case 'ellipse': {
        const cx = parseFloat(svgEl.getAttribute('cx') || '0') + offset.x;
        const cy = parseFloat(svgEl.getAttribute('cy') || '0') + offset.y;
        const rx = parseFloat(svgEl.getAttribute('rx') || '50');
        const ry = parseFloat(svgEl.getAttribute('ry') || '30');
        return {
          ...baseProps,
          type: 'ellipse',
          name: 'Ellipse',
          x: cx - rx,
          y: cy - ry,
          width: rx * 2,
          height: ry * 2,
          style: {
            strokeColor: svgEl.getAttribute('stroke') || '#000000',
            strokeWidth: parseFloat(svgEl.getAttribute('stroke-width') || '2'),
            strokeStyle: 'solid',
            fillColor: svgEl.getAttribute('fill') || 'transparent',
            fillStyle: 'none',
            roughness: 0,
            roundness: 0,
          },
        } as any;
      }
      case 'text': {
        const x = parseFloat(svgEl.getAttribute('x') || '0') + offset.x;
        const y = parseFloat(svgEl.getAttribute('y') || '0') + offset.y;
        const fontSize = parseFloat(svgEl.getAttribute('font-size') || '16');
        const textContent = svgEl.textContent || '';
        return {
          ...baseProps,
          type: 'text',
          name: 'Text',
          x, y,
          width: Math.max(textContent.length * fontSize * 0.6, 100),
          height: fontSize * 1.5,
          text: textContent,
          style: {
            fontFamily: 'inter',
            fontSize,
            fontWeight: 400,
            fontStyle: 'normal',
            textAlign: 'left',
            verticalAlign: 'top',
            color: svgEl.getAttribute('fill') || '#000000',
            backgroundColor: 'transparent',
            lineHeight: 1.4,
            letterSpacing: 0,
            textDecoration: 'none',
          },
          autoResize: true,
          isEditing: false,
        } as any;
      }
      case 'path': {
        const d = svgEl.getAttribute('d') || '';
        const points = parseSVGPath(d);
        if (points.length < 2) return null;

        const bounds = points.reduce(
          (acc, p) => ({
            minX: Math.min(acc.minX, p.x),
            minY: Math.min(acc.minY, p.y),
            maxX: Math.max(acc.maxX, p.x),
            maxY: Math.max(acc.maxY, p.y),
          }),
          { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity },
        );

        return {
          ...baseProps,
          type: 'freehand',
          name: 'Path',
          x: bounds.minX + offset.x,
          y: bounds.minY + offset.y,
          width: bounds.maxX - bounds.minX,
          height: bounds.maxY - bounds.minY,
          points: points.map((p) => ({ x: p.x + offset.x, y: p.y + offset.y })),
          pressures: points.map(() => 1),
          style: {
            strokeColor: svgEl.getAttribute('stroke') || '#000000',
            strokeWidth: parseFloat(svgEl.getAttribute('stroke-width') || '2'),
            opacity: 1,
            tool: 'pen',
          },
          isClosed: d.endsWith('Z') || d.endsWith('z'),
          simplifyTolerance: 1,
        } as any;
      }
      default:
        return null;
    }
  } catch {
    return null;
  }
}

function parseSVGPath(d: string): Point[] {
  const points: Point[] = [];
  const commands = d.match(/[MLHVCSQTAZ][^MLHVCSQTAZ]*/gi) || [];

  let currentX = 0;
  let currentY = 0;

  for (const cmd of commands) {
    const type = cmd[0].toUpperCase();
    const args = cmd.substring(1).trim().split(/[\s,]+/).map(parseFloat).filter((n) => !isNaN(n));

    switch (type) {
      case 'M':
      case 'L':
        if (args.length >= 2) {
          currentX = args[0];
          currentY = args[1];
          points.push({ x: currentX, y: currentY });
        }
        break;
      case 'H':
        if (args.length >= 1) {
          currentX = args[0];
          points.push({ x: currentX, y: currentY });
        }
        break;
      case 'V':
        if (args.length >= 1) {
          currentY = args[0];
          points.push({ x: currentX, y: currentY });
        }
        break;
      case 'C':
      case 'Q':
        // Approximate curves with points
        for (let i = 0; i < args.length; i += 2) {
          if (i + 1 < args.length) {
            currentX = args[i];
            currentY = args[i + 1];
            points.push({ x: currentX, y: currentY });
          }
        }
        break;
    }
  }

  return points;
}

// ---- Import from Excalidraw ----

export function importFromExcalidraw(
  jsonString: string,
  options: ImportOptions,
): CanvasElement[] {
  const data = JSON.parse(jsonString);

  if (!data.elements || !Array.isArray(data.elements)) {
    throw new Error('Invalid Excalidraw file: missing elements array');
  }

  const { position } = options;

  return data.elements
    .filter((el: any) => !el.isDeleted)
    .map((el: any) => {
      const id = generateId();
      const baseProps = {
        id,
        name: el.type || 'element',
        rotation: el.rotation || 0,
        opacity: el.opacity !== undefined ? el.opacity : 1,
        isLocked: el.locked || false,
        isVisible: true,
        isDeleted: false,
        layerId: 'default-layer',
        groupId: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        createdBy: 'import',
        updatedBy: 'import',
        zIndex: 0,
        metadata: { importedFrom: 'excalidraw' },
      };

      const offsetX = position.x - (data.elements[0]?.x || 0);
      const offsetY = position.y - (data.elements[0]?.y || 0);

      switch (el.type) {
        case 'rectangle':
        case 'diamond':
        case 'ellipse':
          return {
            ...baseProps,
            type: el.type === 'diamond' ? 'diamond' : el.type === 'ellipse' ? 'ellipse' : 'rectangle',
            x: (el.x || 0) + offsetX,
            y: (el.y || 0) + offsetY,
            width: el.width || 100,
            height: el.height || 100,
            style: {
              strokeColor: el.strokeColor || '#000000',
              strokeWidth: el.strokeWidth || 2,
              strokeStyle: el.strokeStyle || 'solid',
              fillColor: el.backgroundColor || 'transparent',
              fillStyle: el.fillStyle || 'none',
              roughness: el.roughness || 0,
              roundness: el.roundness || 0,
            },
          } as any;

        case 'text':
          return {
            ...baseProps,
            type: 'text',
            name: 'Text',
            x: (el.x || 0) + offsetX,
            y: (el.y || 0) + offsetY,
            width: el.width || 100,
            height: el.height || 24,
            text: el.text || '',
            style: {
              fontFamily: 'inter',
              fontSize: el.fontSize || 16,
              fontWeight: 400,
              fontStyle: 'normal',
              textAlign: (el.textAlign as any) || 'left',
              verticalAlign: 'top',
              color: el.strokeColor || '#000000',
              backgroundColor: 'transparent',
              lineHeight: 1.4,
              letterSpacing: 0,
              textDecoration: 'none',
            },
            autoResize: true,
            isEditing: false,
          } as any;

        case 'freedraw':
        case 'line':
        case 'arrow': {
          const points = (el.points || []).map((p: number[]) => ({
            x: (p[0] || 0) + offsetX,
            y: (p[1] || 0) + offsetY,
          }));
          return {
            ...baseProps,
            type: el.type === 'freedraw' ? 'freehand' : el.type === 'arrow' ? 'arrow' : 'line',
            name: el.type,
            x: (el.x || 0) + offsetX,
            y: (el.y || 0) + offsetY,
            width: el.width || 100,
            height: el.height || 100,
            points,
            pressures: points.map(() => 1),
            style: {
              strokeColor: el.strokeColor || '#000000',
              strokeWidth: el.strokeWidth || 2,
              opacity: 1,
              tool: el.type === 'freedraw' ? 'pen' : 'pencil',
            },
            isClosed: false,
            simplifyTolerance: 1,
            startArrowhead: el.type === 'arrow' ? 'arrow' : 'none',
            endArrowhead: el.type === 'arrow' ? 'arrow' : 'none',
          } as any;
        }

        default:
          return null;
      }
    })
    .filter(Boolean) as CanvasElement[];
}

// ---- Main import function ----

export async function importFile(
  file: File,
  options: ImportOptions,
): Promise<CanvasElement[]> {
  const content = await file.text();
  const format = options.format || detectImportFormat(file.name, file.type);

  switch (format) {
    case 'json':
      return importFromJSON(content, options);
    case 'svg':
      return importFromSVG(content, options);
    case 'excalidraw':
      return importFromExcalidraw(content, options);
    default:
      throw new Error(`Unsupported import format: ${format}`);
  }
}

function detectImportFormat(fileName: string, mimeType: string): ImportFormat {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';

  if (ext === 'json' || mimeType === 'application/json') {
    // Check if it's an Excalidraw file
    if (fileName.toLowerCase().includes('excalidraw')) {
      return 'excalidraw';
    }
    return 'json';
  }

  if (ext === 'svg' || mimeType === 'image/svg+xml') {
    return 'svg';
  }

  if (excalidrawExtensions.includes(ext)) {
    return 'excalidraw';
  }

  throw new Error(`Cannot detect import format for file: ${fileName}`);
}

const excalidrawExtensions = ['excalidraw'];
