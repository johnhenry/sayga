/**
 * Plugin system types
 */

import type { ToolDefinition, ToolHandler } from '../tools/types.js';
import type { SlashCommand } from '../commands/types.js';

export interface PluginManifest {
  name: string;
  version: string;
  description: string;
  author?: string;
  main?: string; // Entry point file
  dependencies?: Record<string, string>;
  enabled?: boolean;
  permissions?: string[];
  tags?: string[];
}

export interface Plugin {
  manifest: PluginManifest;
  path: string;
  module?: PluginModule;
  enabled: boolean;
}

export interface PluginModule {
  /**
   * Called when plugin is loaded
   */
  onLoad?: (context: PluginContext) => void | Promise<void>;

  /**
   * Called when plugin is unloaded
   */
  onUnload?: () => void | Promise<void>;

  /**
   * Register custom tools
   */
  tools?: Array<{
    definition: ToolDefinition;
    handler: ToolHandler;
  }>;

  /**
   * Register slash commands
   */
  commands?: SlashCommand[];

  /**
   * Hook into lifecycle events
   */
  hooks?: {
    beforeToolUse?: (toolName: string, input: any) => void | Promise<void>;
    afterToolUse?: (toolName: string, result: any) => void | Promise<void>;
    onError?: (error: Error) => void | Promise<void>;
  };
}

export interface PluginContext {
  pluginName: string;
  pluginPath: string;
  config: Record<string, any>;
  log: {
    info: (message: string) => void;
    warn: (message: string) => void;
    error: (message: string) => void;
  };
}

export interface PluginStats {
  totalPlugins: number;
  enabledPlugins: number;
  disabledPlugins: number;
  customTools: number;
  customCommands: number;
}
