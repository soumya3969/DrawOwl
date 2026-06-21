'use client';

import { useEffect, useCallback } from 'react';
import { useHotkeys } from 'react-hotkeys-hook';
import { useCanvasStore } from '@/stores/canvas-store';

interface KeyboardShortcutsProps {
  onUndo: () => void;
  onRedo: () => void;
  onCopy: () => void;
  onPaste: () => void;
  onCut: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onSelectAll: () => void;
  onEscape: () => void;
}

export function useKeyboardShortcuts({
  onUndo,
  onRedo,
  onCopy,
  onPaste,
  onCut,
  onDelete,
  onDuplicate,
  onSelectAll,
  onEscape,
}: KeyboardShortcutsProps) {
  // Undo / Redo
  useHotkeys('mod+z', (e) => {
    e.preventDefault();
    onUndo();
  }, [onUndo]);

  useHotkeys('mod+shift+z, mod+y', (e) => {
    e.preventDefault();
    onRedo();
  }, [onRedo]);

  // Clipboard
  useHotkeys('mod+c', (e) => {
    e.preventDefault();
    onCopy();
  }, [onCopy]);

  useHotkeys('mod+v', (e) => {
    e.preventDefault();
    onPaste();
  }, [onPaste]);

  useHotkeys('mod+x', (e) => {
    e.preventDefault();
    onCut();
  }, [onCut]);

  // Delete
  useHotkeys('backspace, delete', (e) => {
    const target = e.target as HTMLElement;
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) return;
    e.preventDefault();
    onDelete();
  }, [onDelete]);

  // Duplicate
  useHotkeys('mod+d', (e) => {
    e.preventDefault();
    onDuplicate();
  }, [onDuplicate]);

  // Select all
  useHotkeys('mod+a', (e) => {
    const target = e.target as HTMLElement;
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) return;
    e.preventDefault();
    onSelectAll();
  }, [onSelectAll]);

  // Escape
  useHotkeys('escape', (e) => {
    e.preventDefault();
    onEscape();
  }, [onEscape]);

  // Tool shortcuts
  useHotkeys('v', () => useCanvasStore.getState().setActiveTool('select'));
  useHotkeys('h', () => useCanvasStore.getState().setActiveTool('pan'));
  useHotkeys('p', () => useCanvasStore.getState().setActiveTool('pencil'));
  useHotkeys('r', () => useCanvasStore.getState().setActiveTool('rectangle'));
  useHotkeys('o', () => useCanvasStore.getState().setActiveTool('circle'));
  useHotkeys('t', () => useCanvasStore.getState().setActiveTool('text'));
  useHotkeys('l', () => useCanvasStore.getState().setActiveTool('line'));
  useHotkeys('a', () => useCanvasStore.getState().setActiveTool('arrow'));
  useHotkeys('e', () => useCanvasStore.getState().setActiveTool('eraser'));
  useHotkeys('f', () => useCanvasStore.getState().setActiveTool('frame'));
  useHotkeys('s', () => useCanvasStore.getState().setActiveTool('sticky-note'));

  // Zoom shortcuts
  useHotkeys('mod+=, mod+plus', (e) => {
    e.preventDefault();
    const store = useCanvasStore.getState();
    store.zoom(0.2, store.viewport.width / 2, store.viewport.height / 2);
  });

  useHotkeys('mod+-', (e) => {
    e.preventDefault();
    const store = useCanvasStore.getState();
    store.zoom(-0.2, store.viewport.width / 2, store.viewport.height / 2);
  });

  useHotkeys('mod+0', (e) => {
    e.preventDefault();
    useCanvasStore.getState().resetView();
  });

  useHotkeys('mod+1', (e) => {
    e.preventDefault();
    useCanvasStore.getState().fitToScreen();
  });

  // Grid toggle
  useHotkeys("mod+'", (e) => {
    e.preventDefault();
    useCanvasStore.getState().toggleGrid();
  });
}
