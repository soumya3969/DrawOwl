// ============================================================
// DrawFlow Canvas Export Engine
// Exports canvas content to PNG, JPG, SVG, PDF, JSON, WEBP
// ============================================================

import Konva from 'konva';
import type { CanvasElement, ExportOptions, ExportFormat } from '@drawflow/shared';
import { EXPORT } from '@drawflow/shared';
import { getBounds, getBoundsFromPoints } from '@drawflow/shared';

// ---- Export to Data URL (PNG, JPG, WEBP) ----

export function exportToDataURL(
  stage: Konva.Stage,
  options: ExportOptions,
): string {
  const {
    format,
    quality = EXPORT.DEFAULT_QUALITY,
    scale = EXPORT.DEFAULT_SCALE,
    backgroundColor,
    transparent = false,
    selectedOnly = false,
    padding = EXPORT.PADDING,
    cropToContent = false,
  } = options;

  // Determine the region to export
  let x = 0;
  let y = 0;
  let width = stage.width();
  let height = stage.height();

  if (selectedOnly) {
    // Get selected elements bounds
    const selected = stage.find('.selected');
    if (selected.length > 0) {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      selected.forEach((node) => {
        const box = node.getClientRect();
        minX = Math.min(minX, box.x);
        minY = Math.min(minY, box.y);
        maxX = Math.max(maxX, box.x + box.width);
        maxY = Math.max(maxY, box.y + box.height);
      });
      x = minX - padding;
      y = minY - padding;
      width = maxX - minX + padding * 2;
      height = maxY - minY + padding * 2;
    }
  } else if (cropToContent) {
    // Auto-crop to content
    const children = stage.getChildren()[0]?.getChildren() || [];
    if (children.length > 0) {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      children.forEach((node) => {
        if (node.isVisible()) {
          const box = node.getClientRect();
          minX = Math.min(minX, box.x);
          minY = Math.min(minY, box.y);
          maxX = Math.max(maxX, box.x + box.width);
          maxY = Math.max(maxY, box.y + box.height);
        }
      });
      if (isFinite(minX)) {
        x = minX - padding;
        y = minY - padding;
        width = maxX - minX + padding * 2;
        height = maxY - minY + padding * 2;
      }
    }
  }

  const mimeType = format === 'jpg' ? 'image/jpeg'
    : format === 'webp' ? 'image/webp'
    : 'image/png';

  return stage.toDataURL({
    x,
    y,
    width,
    height,
    pixelRatio: scale,
    mimeType,
    quality: transparent ? 1 : quality,
    backgroundColor: transparent ? undefined : (backgroundColor || '#ffffff'),
  } as any);
}

// ---- Export to Blob ----

export async function exportToBlob(
  stage: Konva.Stage,
  options: ExportOptions,
): Promise<Blob> {
  const dataUrl = exportToDataURL(stage, options);

  const response = await fetch(dataUrl);
  return response.blob();
}

// ---- Export to SVG ----

export function exportToSVG(
  elements: CanvasElement[],
  options: ExportOptions,
): string {
  const {
    backgroundColor = '#ffffff',
    transparent = false,
    padding = EXPORT.PADDING,
    selectedOnly = false,
  } = options;

  let targetElements = elements;
  if (selectedOnly && options.selectedElementIds?.length) {
    const idSet = new Set(options.selectedElementIds);
    targetElements = elements.filter((el) => idSet.has(el.id));
  }

  // Calculate bounds
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const el of targetElements) {
    if (el.isDeleted || !el.isVisible) continue;
    const b = getBounds(el);
    minX = Math.min(minX, b.minX);
    minY = Math.min(minY, b.minY);
    maxX = Math.max(maxX, b.maxX);
    maxY = Math.max(maxY, b.maxY);
  }

  if (!isFinite(minX)) {
    minX = 0; minY = 0; maxX = 800; maxY = 600;
  }

  const width = maxX - minX + padding * 2;
  const height = maxY - minY + padding * 2;
  const offsetX = -minX + padding;
  const offsetY = -minY + padding;

  let svg = `<?xml version="1.0" encoding="UTF-8"?>\n`;
  svg += `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">\n`;

  if (!transparent) {
    svg += `  <rect width="${width}" height="${height}" fill="${backgroundColor}"/>\n`;
  }

  svg += `  <g transform="translate(${offsetX}, ${offsetY})">\n`;

  for (const el of targetElements) {
    if (el.isDeleted || !el.isVisible) continue;
    svg += elementToSVG(el);
  }

  svg += `  </g>\n</svg>`;

  return svg;
}

function elementToSVG(element: CanvasElement): string {
  const { x, y, width, height, rotation, opacity, type } = element;
  const style = (element as any).style || {};
  const transform = rotation ? ` transform="rotate(${rotation * 180 / Math.PI} ${x + width / 2} ${y + height / 2})"` : '';
  const opacityAttr = opacity < 1 ? ` opacity="${opacity}"` : '';

  switch (type) {
    case 'rectangle':
    case 'rounded-rectangle': {
      const radius = (element as any).cornerRadius || 0;
      return `    <rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${radius}" fill="${style.fillColor || 'none'}" stroke="${style.strokeColor || '#000'}" stroke-width="${style.strokeWidth || 2}"${transform}${opacityAttr}/>\n`;
    }
    case 'circle': {
      const cx = x + width / 2;
      const cy = y + height / 2;
      const r = Math.min(width, height) / 2;
      return `    <circle cx="${cx}" cy="${cy}" r="${r}" fill="${style.fillColor || 'none'}" stroke="${style.strokeColor || '#000'}" stroke-width="${style.strokeWidth || 2}"${transform}${opacityAttr}/>\n`;
    }
    case 'ellipse': {
      const cx = x + width / 2;
      const cy = y + height / 2;
      return `    <ellipse cx="${cx}" cy="${cy}" rx="${width / 2}" ry="${height / 2}" fill="${style.fillColor || 'none'}" stroke="${style.strokeColor || '#000'}" stroke-width="${style.strokeWidth || 2}"${transform}${opacityAttr}/>\n`;
    }
    case 'text':
    case 'sticky-note': {
      const textEl = element as any;
      const text = textEl.text || '';
      const textStyle = textEl.style || {};
      const bgColor = type === 'sticky-note' ? (textEl.backgroundColor || '#fef08a') : 'none';
      let svg = '';
      if (bgColor !== 'none') {
        svg += `    <rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${bgColor}" rx="4"${transform}${opacityAttr}/>\n`;
      }
      svg += `    <text x="${x + 8}" y="${y + (textStyle.fontSize || 16) + 4}" font-family="${textStyle.fontFamily || 'Inter, sans-serif'}" font-size="${textStyle.fontSize || 16}" fill="${textStyle.color || '#000'}"${transform}${opacityAttr}>${escapeXml(text)}</text>\n`;
      return svg;
    }
    case 'freehand': {
      const points = (element as any).points || [];
      if (points.length < 2) return '';
      const pathData = points.map((p: any, i: number) =>
        `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`
      ).join(' ');
      return `    <path d="${pathData}" fill="none" stroke="${style.strokeColor || '#000'}" stroke-width="${style.strokeWidth || 2}" stroke-linecap="round" stroke-linejoin="round"${transform}${opacityAttr}/>\n`;
    }
    case 'line':
    case 'arrow': {
      const points = (element as any).points || [
        { x, y },
        { x: x + width, y: y + height },
      ];
      const pathData = points.map((p: any, i: number) =>
        `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`
      ).join(' ');
      return `    <path d="${pathData}" fill="none" stroke="${style.strokeColor || '#000'}" stroke-width="${style.strokeWidth || 2}" stroke-linecap="round"${transform}${opacityAttr}/>\n`;
    }
    default:
      return `    <rect x="${x}" y="${y}" width="${width}" height="${height}" fill="none" stroke="#ccc" stroke-width="1"${transform}${opacityAttr}/>\n`;
  }
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// ---- Export to JSON ----

export function exportToJSON(
  elements: CanvasElement[],
  options: ExportOptions,
): string {
  const { selectedOnly = false } = options;

  let targetElements = elements;
  if (selectedOnly && options.selectedElementIds?.length) {
    const idSet = new Set(options.selectedElementIds);
    targetElements = elements.filter((el) => idSet.has(el.id));
  }

  const exportData = {
    version: '1.0',
    type: 'drawflow',
    exportedAt: new Date().toISOString(),
    elements: targetElements.filter((el) => !el.isDeleted),
  };

  return JSON.stringify(exportData, null, 2);
}

// ---- Export to PDF (using browser print) ----

export async function exportToPDF(
  stage: Konva.Stage,
  options: ExportOptions,
): Promise<Blob> {
  const dataUrl = exportToDataURL(stage, { ...options, format: 'png', scale: 2 });

  // Create an iframe with the image for printing
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.left = '-9999px';
  iframe.style.top = '-9999px';
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc) throw new Error('Cannot create PDF document');

  const img = new Image();
  img.src = dataUrl;

  await new Promise<void>((resolve) => {
    img.onload = () => {
      doc.write(`
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            @page { margin: 0; size: ${img.width}px ${img.height}px; }
            body { margin: 0; }
            img { width: 100%; height: 100%; }
          </style>
        </head>
        <body>
          <img src="${dataUrl}" />
        </body>
        </html>
      `);
      doc.close();
      resolve();
    };
  });

  // Use browser print to generate PDF
  return new Promise((resolve, reject) => {
    try {
      iframe.contentWindow?.print();
      // For actual PDF generation, you'd use a library like jsPDF on the server
      // This is a client-side approximation
      exportToBlob(stage, { ...options, format: 'png', scale: 2 }).then(resolve).catch(reject);
    } catch (err) {
      reject(err);
    } finally {
      document.body.removeChild(iframe);
    }
  });
}

// ---- Download helper ----

export function downloadFile(
  data: string | Blob,
  filename: string,
  mimeType?: string,
): void {
  let blob: Blob;

  if (typeof data === 'string') {
    if (data.startsWith('data:')) {
      // Data URL
      const byteString = atob(data.split(',')[1]);
      const mime = data.split(',')[0].split(':')[1].split(';')[0];
      const ab = new ArrayBuffer(byteString.length);
      const ia = new Uint8Array(ab);
      for (let i = 0; i < byteString.length; i++) {
        ia[i] = byteString.charCodeAt(i);
      }
      blob = new Blob([ab], { type: mime });
    } else {
      // Plain text (JSON, SVG)
      blob = new Blob([data], { type: mimeType || 'text/plain' });
    }
  } else {
    blob = data;
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// ---- Main export function ----

export async function exportCanvas(
  stage: Konva.Stage,
  elements: CanvasElement[],
  options: ExportOptions,
): Promise<{ data: string | Blob; filename: string }> {
  const { format } = options;
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').substring(0, 19);
  const filename = `drawflow-export-${timestamp}.${format}`;

  switch (format) {
    case 'png':
    case 'jpg':
    case 'webp': {
      const data = exportToDataURL(stage, options);
      return { data, filename };
    }
    case 'svg': {
      const data = exportToSVG(elements, options);
      return { data, filename };
    }
    case 'json': {
      const data = exportToJSON(elements, options);
      return { data, filename };
    }
    case 'pdf': {
      const data = await exportToPDF(stage, options);
      return { data, filename };
    }
    default:
      throw new Error(`Unsupported export format: ${format}`);
  }
}
