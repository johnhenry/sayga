/**
 * App State Manager
 *
 * Comprehensive global state management with React-style hooks.
 * Based on claude-code-architecture.md section 12.
 *
 * Manages:
 * - Background tasks
 * - File history and checkpointing
 * - MCP clients and tools
 * - Plugins and agents
 * - Notifications
 * - Todos
 * - Thinking configuration
 */

import type { FileHistoryState } from '../history/FileHistoryManager.js';
import type { CheckpointingState } from '../history/GitCheckpointManager.js';

export interface BackgroundTask {
  id: string;
  name: string;
  status: 'running' | 'completed' | 'failed';
  progress?: number;
  error?: string;
}

export interface AgentDefinition {
  id: string;
  name: string;
  description: string;
  active: boolean;
}

export interface MCPClient {
  id: string;
  name: string;
  connected: boolean;
}

export interface MCPTool {
  name: string;
  description: string;
  inputSchema: any;
}

export interface Plugin {
  id: string;
  name: string;
  version: string;
  enabled: boolean;
}

export interface Notification {
  key: string;
  text: string;
  priority: 'immediate' | 'high' | 'medium' | 'low';
  timeoutMs?: number;
  invalidates?: string[];
}

export interface NotificationState {
  current: Notification | null;
  queue: Notification[];
}

export interface TodoItem {
  id: string;
  content: string;
  status: 'pending' | 'in_progress' | 'completed';
  activeForm: string;
}

export interface AppState {
  // Background tasks
  backgroundTasks: Record<string, BackgroundTask>;

  // Verbose mode
  verbose: boolean;

  // Model tracking
  mainLoopModel: string | null;
  mainLoopModelForSession: string | null;

  // Rate limiting
  maxRateLimitFallbackActive: boolean;

  // Status line
  statusLineText: string | undefined;

  // Todos
  showExpandedTodos: boolean;
  todos: Record<string, TodoItem>;

  // Tool permissions
  toolPermissionContext: any;

  // Agents
  agentDefinitions: {
    activeAgents: AgentDefinition[];
    allAgents: AgentDefinition[];
  };

  // Checkpointing
  checkpointing: CheckpointingState;

  // File history
  fileHistory: FileHistoryState;

  // MCP
  mcp: {
    clients: MCPClient[];
    tools: MCPTool[];
    commands: any[];
    resources: Record<string, any>;
  };

  // Plugins
  plugins: {
    enabled: Plugin[];
    disabled: Plugin[];
    commands: any[];
    agents: any[];
    errors: string[];
    installationStatus: {
      marketplaces: any[];
      plugins: any[];
    };
  };

  // Notifications
  notifications: NotificationState;

  // Thinking
  thinkingEnabled: boolean;
}

export interface StateUpdate {
  newState: AppState;
  oldState: AppState;
}

export type StateUpdater = (updater: (state: AppState) => AppState) => void;
export type StateChangeCallback = (update: StateUpdate) => void;

export class AppStateManager {
  private state: AppState;
  private previousState: AppState | null = null;
  private callbacks: Set<StateChangeCallback> = new Set();

  constructor(initialState?: Partial<AppState>) {
    this.state = this.createDefaultState(initialState);
  }

  /**
   * Create default state
   */
  private createDefaultState(partial?: Partial<AppState>): AppState {
    const defaults: AppState = {
      backgroundTasks: {},
      verbose: false,
      mainLoopModel: null,
      mainLoopModelForSession: null,
      maxRateLimitFallbackActive: false,
      statusLineText: undefined,
      showExpandedTodos: false,
      toolPermissionContext: {},
      agentDefinitions: {
        activeAgents: [],
        allAgents: []
      },
      checkpointing: {
        status: 'uninitialized',
        checkpoints: {},
        saving: false,
        autocheckpointEnabled: false
      },
      fileHistory: {
        snapshots: [],
        trackedFiles: new Set()
      },
      mcp: {
        clients: [],
        tools: [],
        commands: [],
        resources: {}
      },
      plugins: {
        enabled: [],
        disabled: [],
        commands: [],
        agents: [],
        errors: [],
        installationStatus: {
          marketplaces: [],
          plugins: []
        }
      },
      todos: {},
      notifications: {
        current: null,
        queue: []
      },
      thinkingEnabled: this.getDefaultThinkingEnabled()
    };

    return { ...defaults, ...partial };
  }

  /**
   * Get default thinking enabled state
   */
  private getDefaultThinkingEnabled(): boolean {
    const envValue = process.env.ALWAYS_THINKING_ENABLED;
    return envValue === 'true';
  }

  /**
   * Subscribe to state changes
   */
  subscribe(callback: StateChangeCallback): () => void {
    this.callbacks.add(callback);

    // Return unsubscribe function
    return () => {
      this.callbacks.delete(callback);
    };
  }

  /**
   * Update state
   */
  update(updater: (state: AppState) => AppState): void {
    const oldState = this.state;
    this.state = updater(this.state);
    this.previousState = oldState;

    // Notify subscribers
    const update: StateUpdate = {
      newState: this.state,
      oldState
    };

    for (const callback of this.callbacks) {
      try {
        callback(update);
      } catch (error) {
        console.error('State change callback error:', error);
      }
    }
  }

  /**
   * Get current state (immutable)
   */
  getState(): Readonly<AppState> {
    return this.state;
  }

  /**
   * Get previous state
   */
  getPreviousState(): Readonly<AppState> | null {
    return this.previousState;
  }

  /**
   * Add background task
   */
  addBackgroundTask(task: BackgroundTask): void {
    this.update((state) => ({
      ...state,
      backgroundTasks: {
        ...state.backgroundTasks,
        [task.id]: task
      }
    }));
  }

  /**
   * Update background task
   */
  updateBackgroundTask(id: string, updates: Partial<BackgroundTask>): void {
    this.update((state) => {
      const task = state.backgroundTasks[id];
      if (!task) return state;

      return {
        ...state,
        backgroundTasks: {
          ...state.backgroundTasks,
          [id]: { ...task, ...updates }
        }
      };
    });
  }

  /**
   * Remove background task
   */
  removeBackgroundTask(id: string): void {
    this.update((state) => {
      const { [id]: removed, ...rest } = state.backgroundTasks;
      return {
        ...state,
        backgroundTasks: rest
      };
    });
  }

  /**
   * Add notification
   */
  addNotification(notification: Notification): void {
    this.update((state) => {
      // Immediate priority replaces current
      if (notification.priority === 'immediate') {
        const queue = [
          ...(state.notifications.current ? [state.notifications.current] : []),
          ...state.notifications.queue
        ].filter((n) => !notification.invalidates?.includes(n.key));

        return {
          ...state,
          notifications: {
            current: notification,
            queue
          }
        };
      }

      // Add to queue
      return {
        ...state,
        notifications: {
          ...state.notifications,
          queue: [...state.notifications.queue, notification]
        }
      };
    });
  }

  /**
   * Clear current notification
   */
  clearCurrentNotification(): void {
    this.update((state) => {
      const nextNotification = this.getNextNotification(state.notifications.queue);

      return {
        ...state,
        notifications: {
          current: nextNotification,
          queue: state.notifications.queue.filter((n) => n !== nextNotification)
        }
      };
    });
  }

  /**
   * Get next notification from queue (highest priority)
   */
  private getNextNotification(queue: Notification[]): Notification | null {
    if (queue.length === 0) return null;

    const priorityOrder = { immediate: 0, high: 1, medium: 2, low: 3 };

    return queue.sort((a, b) => {
      const aPriority = priorityOrder[a.priority] ?? 999;
      const bPriority = priorityOrder[b.priority] ?? 999;
      return aPriority - bPriority;
    })[0];
  }

  /**
   * Set thinking enabled
   */
  setThinkingEnabled(enabled: boolean): void {
    this.update((state) => ({
      ...state,
      thinkingEnabled: enabled
    }));
  }

  /**
   * Set status line text
   */
  setStatusLine(text: string | undefined): void {
    this.update((state) => ({
      ...state,
      statusLineText: text
    }));
  }

  /**
   * Set model
   */
  setModel(model: string, forSession: boolean = false): void {
    this.update((state) => ({
      ...state,
      mainLoopModel: model,
      ...(forSession ? { mainLoopModelForSession: model } : {})
    }));
  }

  /**
   * Reset state to defaults
   */
  reset(partial?: Partial<AppState>): void {
    this.state = this.createDefaultState(partial);
    this.previousState = null;
  }
}
