/**
 * File History Hook
 *
 * Provides access to file history operations.
 * Based on claude-code-architecture.md section 1 (File History System).
 */

import { useRef, useCallback } from 'react';
import { FileHistoryManager } from '../../services/history/FileHistoryManager.js';

// Global file history manager instance
let globalFileHistoryManager: FileHistoryManager | null = null;

/**
 * Get or create the global file history manager
 */
function getFileHistoryManager(sessionId?: string, workingDir?: string): FileHistoryManager {
  if (!globalFileHistoryManager) {
    globalFileHistoryManager = new FileHistoryManager(
      sessionId || `session-${Date.now()}`,
      workingDir || process.cwd()
    );
  }
  return globalFileHistoryManager;
}

/**
 * Hook for file history operations
 */
export function useFileHistory(sessionId?: string, workingDir?: string) {
  const manager = useRef(getFileHistoryManager(sessionId, workingDir));

  const trackEdit = useCallback(async (filePath: string) => {
    return manager.current.trackEdit(filePath);
  }, []);

  const createSnapshot = useCallback(async (messageId: string) => {
    return manager.current.createSnapshot(messageId);
  }, []);

  const rewindToSnapshot = useCallback(async (messageId: string, dryRun?: boolean) => {
    return manager.current.rewindToSnapshot(messageId, dryRun);
  }, []);

  const restoreFromSession = useCallback(async (previousSessionId: string) => {
    return manager.current.restoreFromSession(previousSessionId);
  }, []);

  const getSessionId = useCallback(() => {
    return manager.current.getSessionId();
  }, []);

  const getHistoryDir = useCallback(() => {
    return manager.current.getHistoryDir();
  }, []);

  return {
    trackEdit,
    createSnapshot,
    rewindToSnapshot,
    restoreFromSession,
    getSessionId,
    getHistoryDir,
    cleanupOldSessions: FileHistoryManager.cleanupOldSessions,
  };
}
