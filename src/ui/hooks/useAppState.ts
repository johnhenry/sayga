/**
 * App State Hook
 *
 * Provides access to global application state with React-style hooks.
 * Based on claude-code-architecture.md section 12 (App State Management).
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  AppStateManager,
  type AppState,
  type StateUpdate,
  type Notification,
} from '../../services/state/AppStateManager.js';

// Global state manager instance
let globalStateManager: AppStateManager | null = null;

/**
 * Get or create the global state manager
 */
function getStateManager(): AppStateManager {
  if (!globalStateManager) {
    globalStateManager = new AppStateManager();
  }
  return globalStateManager;
}

/**
 * Hook for accessing and updating app state
 */
export function useAppState() {
  const stateManager = useRef(getStateManager());
  const [state, setState] = useState<AppState>(stateManager.current.getState());

  useEffect(() => {
    const manager = stateManager.current;

    // Subscribe to state changes
    const unsubscribe = manager.subscribe((update: StateUpdate) => {
      setState(update.newState);
    });

    // Cleanup on unmount
    return unsubscribe;
  }, []);

  // State update function
  const updateState = useCallback((updater: (state: AppState) => AppState) => {
    stateManager.current.update(updater);
  }, []);

  // Convenience methods
  const setModel = useCallback((model: string, forSession: boolean = false) => {
    stateManager.current.setModel(model, forSession);
  }, []);

  const setStatusLine = useCallback((text: string | undefined) => {
    stateManager.current.setStatusLine(text);
  }, []);

  const setThinkingEnabled = useCallback((enabled: boolean) => {
    stateManager.current.setThinkingEnabled(enabled);
  }, []);

  const addNotification = useCallback((notification: Notification) => {
    stateManager.current.addNotification(notification);
  }, []);

  const clearCurrentNotification = useCallback(() => {
    stateManager.current.clearCurrentNotification();
  }, []);

  const addBackgroundTask = useCallback((task: {
    id: string;
    name: string;
    status: 'running' | 'completed' | 'failed';
    progress?: number;
    error?: string;
  }) => {
    stateManager.current.addBackgroundTask(task);
  }, []);

  const updateBackgroundTask = useCallback((
    id: string,
    updates: Partial<{
      name: string;
      status: 'running' | 'completed' | 'failed';
      progress?: number;
      error?: string;
    }>
  ) => {
    stateManager.current.updateBackgroundTask(id, updates);
  }, []);

  const removeBackgroundTask = useCallback((id: string) => {
    stateManager.current.removeBackgroundTask(id);
  }, []);

  return {
    state,
    previousState: stateManager.current.getPreviousState(),
    updateState,
    setModel,
    setStatusLine,
    setThinkingEnabled,
    addNotification,
    clearCurrentNotification,
    addBackgroundTask,
    updateBackgroundTask,
    removeBackgroundTask,
  };
}

/**
 * Hook for accessing specific state slices
 */
export function useStateSlice<T>(selector: (state: AppState) => T): T {
  const { state } = useAppState();
  return selector(state);
}

/**
 * Hook for notifications only
 */
export function useNotifications() {
  const {
    state,
    addNotification,
    clearCurrentNotification,
  } = useAppState();

  return {
    notifications: state.notifications,
    addNotification,
    clearCurrentNotification,
  };
}

/**
 * Hook for background tasks only
 */
export function useBackgroundTasks() {
  const {
    state,
    addBackgroundTask,
    updateBackgroundTask,
    removeBackgroundTask,
  } = useAppState();

  return {
    tasks: state.backgroundTasks,
    addTask: addBackgroundTask,
    updateTask: updateBackgroundTask,
    removeTask: removeBackgroundTask,
  };
}
