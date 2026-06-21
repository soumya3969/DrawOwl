import { describe, it, expect } from 'vitest';
import { exportToSVG, exportToJSON, downloadFile } from './export-engine';
import type { CanvasElement } from '@drawflow/shared';

function createMockElement(overrides: Partial<CanvasElement> = {}): CanvasElement {
  return {
    id: 'el-1',
    type: 'rectangle',
    name: 'Test Rectangle',
    x: 100,
    y: 100,
    width: 200,
    height: 150,
    rotation: 0,
    opacity: 1,
    isLocked: false,
    isVisible: true,
    isDeleted: false,
    layerId: 'default-layer',
    groupId: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdBy: 'test',
    updatedBy: 'test',
    zIndex: 0,
    metadata: {},
    style: {
      strokeColor: '#000000',
      strokeWidth: 2,
      strokeStyle: 'solid',
      fillColor: 'transparent',
      fillStyle: 'none',
      roughness: 0,
      roundness: 0,
    },
    ...overrides,
  } as CanvasElement;
}

describe('Export Engine', () => {
  describe('exportToSVG', () => {
    it('should export a rectangle to SVG', () => {
      const elements = [createMockElement()];
      const svg = exportToSVG(elements, {
        format: 'svg',
        backgroundColor: '#ffffff',
        transparent: false,
        padding: 20,
        selectedOnly: false,
        scale: 1,
        quality: 1,
      });

      expect(svg).toContain('<svg');
      expect(svg).toContain('</svg>');
      expect(svg).toContain('<rect');
      expect(svg).toContain('stroke="#000000"');
    });

    it('should export a circle to SVG', () => {
      const elements = [createMockElement({ type: 'circle', width: 100, height: 100 })];
      const svg = exportToSVG(elements, {
        format: 'svg',
        backgroundColor: '#ffffff',
        transparent: false,
        padding: 20,
        selectedOnly: false,
        scale: 1,
        quality: 1,
      });

      expect(svg).toContain('<circle');
      expect(svg).toContain('cx="150"');
      expect(svg).toContain('cy="150"');
    });

    it('should export text to SVG', () => {
      const elements = [createMockElement({
        type: 'text',
        text: 'Hello World',
        style: {
          fontFamily: 'inter',
          fontSize: 16,
          fontWeight: 400,
          fontStyle: 'normal',
          textAlign: 'left',
          verticalAlign: 'top',
          color: '#000000',
          backgroundColor: 'transparent',
          lineHeight: 1.4,
          letterSpacing: 0,
          textDecoration: 'none',
        },
      })];
      const svg = exportToSVG(elements, {
        format: 'svg',
        backgroundColor: '#ffffff',
        transparent: false,
        padding: 20,
        selectedOnly: false,
        scale: 1,
        quality: 1,
      });

      expect(svg).toContain('<text');
      expect(svg).toContain('Hello World');
    });

    it('should include background when not transparent', () => {
      const elements = [createMockElement()];
      const svg = exportToSVG(elements, {
        format: 'svg',
        backgroundColor: '#f0f0f0',
        transparent: false,
        padding: 20,
        selectedOnly: false,
        scale: 1,
        quality: 1,
      });

      expect(svg).toContain('fill="#f0f0f0"');
    });

    it('should skip deleted elements', () => {
      const elements = [
        createMockElement({ id: 'el-1' }),
        createMockElement({ id: 'el-2', isDeleted: true }),
      ];
      const svg = exportToSVG(elements, {
        format: 'svg',
        backgroundColor: '#ffffff',
        transparent: false,
        padding: 20,
        selectedOnly: false,
        scale: 1,
        quality: 1,
      });

      // Should only contain one rect (the non-deleted one)
      const rectCount = (svg.match(/<rect/g) || []).length;
      expect(rectCount).toBe(2); // One for background, one for element
    });

    it('should handle empty elements array', () => {
      const svg = exportToSVG([], {
        format: 'svg',
        backgroundColor: '#ffffff',
        transparent: false,
        padding: 20,
        selectedOnly: false,
        scale: 1,
        quality: 1,
      });

      expect(svg).toContain('<svg');
    });
  });

  describe('exportToJSON', () => {
    it('should export elements to JSON', () => {
      const elements = [
        createMockElement({ id: 'el-1' }),
        createMockElement({ id: 'el-2', type: 'circle' }),
      ];
      const json = exportToJSON(elements, {
        format: 'json',
        selectedOnly: false,
        scale: 1,
        quality: 1,
      });

      const parsed = JSON.parse(json);
      expect(parsed.version).toBe('1.0');
      expect(parsed.type).toBe('drawflow');
      expect(parsed.elements).toHaveLength(2);
      expect(parsed.elements[0].id).toBe('el-1');
    });

    it('should filter selected elements only', () => {
      const elements = [
        createMockElement({ id: 'el-1' }),
        createMockElement({ id: 'el-2' }),
        createMockElement({ id: 'el-3' }),
      ];
      const json = exportToJSON(elements, {
        format: 'json',
        selectedOnly: true,
        selectedElementIds: ['el-1', 'el-3'],
        scale: 1,
        quality: 1,
      });

      const parsed = JSON.parse(json);
      expect(parsed.elements).toHaveLength(2);
      expect(parsed.elements.map((e: any) => e.id)).toEqual(['el-1', 'el-3']);
    });

    it('should exclude deleted elements', () => {
      const elements = [
        createMockElement({ id: 'el-1' }),
        createMockElement({ id: 'el-2', isDeleted: true }),
      ];
      const json = exportToJSON(elements, {
        format: 'json',
        selectedOnly: false,
        scale: 1,
        quality: 1,
      });

      const parsed = JSON.parse(json);
      expect(parsed.elements).toHaveLength(1);
      expect(parsed.elements[0].id).toBe('el-1');
    });

    it('should include export metadata', () => {
      const elements = [createMockElement()];
      const json = exportToJSON(elements, {
        format: 'json',
        selectedOnly: false,
        scale: 1,
        quality: 1,
      });

      const parsed = JSON.parse(json);
      expect(parsed).toHaveProperty('exportedAt');
    });
  });

  describe('downloadFile', () => {
    it('should create a download link for data URL', () => {
      // Mock DOM methods
      const mockClick = jest.fn();
      const mockAppendChild = jest.fn();
      const mockRemoveChild = jest.fn();
      const mockCreateObjectURL = jest.fn().mockReturnValue('blob:url');
      const mockRevokeObjectURL = jest.fn();

      document.body.appendChild = mockAppendChild;
      document.body.removeChild = mockRemoveChild;
      URL.createObjectURL = mockCreateObjectURL;
      URL.revokeObjectURL = mockRevokeObjectURL;

      const mockLink = { href: '', download: '', click: mockClick };
      document.createElement = jest.fn().mockReturnValue(mockLink);

      downloadFile('data:image/png;base64,abc123', 'test.png');

      expect(mockCreateObjectURL).toHaveBeenCalled();
      expect(mockLink.download).toBe('test.png');
      expect(mockClick).toHaveBeenCalled();
      expect(mockRevokeObjectURL).toHaveBeenCalled();
    });

    it('should handle string data (SVG, JSON)', () => {
      const mockClick = jest.fn();
      const mockAppendChild = jest.fn();
      const mockRemoveChild = jest.fn();
      const mockCreateObjectURL = jest.fn().mockReturnValue('blob:url');
      const mockRevokeObjectURL = jest.fn();

      document.body.appendChild = mockAppendChild;
      document.body.removeChild = mockRemoveChild;
      URL.createObjectURL = mockCreateObjectURL;
      URL.revokeObjectURL = mockRevokeObjectURL;

      const mockLink = { href: '', download: '', click: mockClick };
      document.createElement = jest.fn().mockReturnValue(mockLink);

      downloadFile('<svg>test</svg>', 'test.svg', 'image/svg+xml');

      expect(mockLink.download).toBe('test.svg');
      expect(mockClick).toHaveBeenCalled();
    });
  });
});
