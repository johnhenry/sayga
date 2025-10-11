/**
 * Checkpointing Hook
 *
 * Provides access to git-based checkpointing operations.
 * Based on claude-code-architecture.md section 2 (Git-Based Checkpointing).
 */

import { useRef, useCallback } from 'react';
import {
  GitCheckpointManager,
  type Checkpoint,
} from '../../services/history/GitCheckpointManager.js';

// Global checkpointing manager instance
let globalCheckpointManager: GitCheckpointManager | null = null;

/**
 * Get or create the global checkpoint manager
 */
function getCheckpointManager(workingDir?: string): GitCheckpointManager {
  if (!globalCheckpointManager) {
    globalCheckpointManager = new GitCheckpointManager(workingDir || process.cwd());
  }
  return globalCheckpointManager;
}

/**
 * Hook for git checkpointing operations
 */
export function useCheckpointing(workingDir?: string) {
  const manager = useRef(getCheckpointManager(workingDir));

  const initialize = useCallback(async () => {
    return manager.current.initialize();
  }, []);

  const saveCheckpoint = useCallback(async (checkpoint: Omit<Checkpoint, 'commit'>) => {
    return manager.current.saveCheckpoint(checkpoint);
  }, []);

  const restoreCheckpoint = useCallback(async (checkpointId: string) => {
    return manager.current.restoreCheckpoint(checkpointId);
  }, []);

  const getStatus = useCallback(() => {
    return manager.current.getStatus();
  }, []);

  return {
    initialize,
    saveCheckpoint,
    restoreCheckpoint,
    getStatus,
    cleanupOldShadowRepos: GitCheckpointManager.cleanupOldShadowRepos,
    DEFAULT_IGNORE_PATTERNS: GitCheckpointManager.DEFAULT_IGNORE_PATTERNS,
  };
}
