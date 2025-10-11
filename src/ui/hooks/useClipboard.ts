/**
 * Clipboard Hook
 *
 * Provides access to clipboard and screenshot operations.
 * Based on claude-code-architecture.md section 11 (Cross-Platform Clipboard).
 */

import { useRef, useCallback } from 'react';
import {
  ClipboardManager,
  PasteDetector,
  type ClipboardImage,
} from '../../services/clipboard/ClipboardManager.js';

/**
 * Hook for clipboard operations
 */
export function useClipboard() {
  const manager = useRef(new ClipboardManager());

  const hasImage = useCallback(async () => {
    return manager.current.hasImage();
  }, []);

  const getImage = useCallback(async (): Promise<ClipboardImage | null> => {
    return manager.current.getImage();
  }, []);

  const getText = useCallback(async (): Promise<string | null> => {
    return manager.current.getText();
  }, []);

  const isMacScreenshot = useCallback((path: string): boolean => {
    return ClipboardManager.isMacScreenshot(path);
  }, []);

  return {
    hasImage,
    getImage,
    getText,
    isMacScreenshot,
  };
}

/**
 * Hook for paste detection
 */
export function usePasteDetector() {
  const detector = useRef(new PasteDetector());

  const processInput = useCallback((input: string) => {
    return detector.current.processInput(input);
  }, []);

  const reset = useCallback(() => {
    detector.current.reset();
  }, []);

  return {
    processInput,
    reset,
  };
}
