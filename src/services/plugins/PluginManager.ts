/**
 * Plugin Manager - Load and manage plugins
 */

import { readdir, readFile, access, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { homedir } from 'node:os';
import type { Plugin, PluginManifest, PluginModule, PluginContext, PluginStats } from './types.js';
import type { ToolDefinition, ToolHandler } from '../tools/types.js';
import type { SlashCommand } from '../commands/types.js';

export class PluginManager {
  private plugins: Map<string, Plugin> = new Map();
  private pluginsDir: string;

  constructor(pluginsDir?: string) {
    this.pluginsDir = pluginsDir || join(homedir(), '.claude', 'plugins');
  }

  /**
   * Initialize plugin directory
   */
  async initialize(): Promise<void> {
    try {
      await mkdir(this.pluginsDir, { recursive: true });
    } catch {
      // Directory already exists or can't be created
    }
  }

  /**
   * Discover plugins in plugins directory
   */
  async discover(): Promise<string[]> {
    try {
      await access(this.pluginsDir);
      const entries = await readdir(this.pluginsDir, { withFileTypes: true });

      const pluginDirs = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);

      return pluginDirs;
    } catch {
      return [];
    }
  }

  /**
   * Load a plugin from directory
   */
  async load(pluginName: string): Promise<boolean> {
    try {
      const pluginPath = join(this.pluginsDir, pluginName);

      // Read manifest
      const manifestPath = join(pluginPath, 'manifest.json');
      const manifestContent = await readFile(manifestPath, 'utf-8');
      const manifest: PluginManifest = JSON.parse(manifestContent);

      // Validate manifest
      if (!manifest.name || !manifest.version || !manifest.description) {
        throw new Error('Invalid manifest: missing required fields');
      }

      // Check if already loaded
      if (this.plugins.has(manifest.name)) {
        return false;
      }

      const plugin: Plugin = {
        manifest,
        path: pluginPath,
        enabled: manifest.enabled !== false,
      };

      // Load module if plugin is enabled and has entry point
      if (plugin.enabled && manifest.main) {
        try {
          const modulePath = join(pluginPath, manifest.main);
          const module = (await import(modulePath)) as PluginModule;

          plugin.module = module;

          // Call onLoad hook
          if (module.onLoad) {
            const context = this.createContext(plugin);
            await module.onLoad(context);
          }
        } catch (error) {
          console.error(`Failed to load plugin module: ${manifest.name}`, error);
          plugin.enabled = false;
        }
      }

      this.plugins.set(manifest.name, plugin);

      return true;
    } catch (error) {
      console.error(`Failed to load plugin: ${pluginName}`, error);
      return false;
    }
  }

  /**
   * Unload a plugin
   */
  async unload(pluginName: string): Promise<boolean> {
    const plugin = this.plugins.get(pluginName);

    if (!plugin) {
      return false;
    }

    // Call onUnload hook
    if (plugin.module?.onUnload) {
      try {
        await plugin.module.onUnload();
      } catch (error) {
        console.error(`Error unloading plugin: ${pluginName}`, error);
      }
    }

    this.plugins.delete(pluginName);

    return true;
  }

  /**
   * Enable a plugin
   */
  async enable(pluginName: string): Promise<boolean> {
    const plugin = this.plugins.get(pluginName);

    if (!plugin || plugin.enabled) {
      return false;
    }

    plugin.enabled = true;

    // Load module if not already loaded
    if (plugin.manifest.main && !plugin.module) {
      try {
        const modulePath = join(plugin.path, plugin.manifest.main);
        const module = (await import(modulePath)) as PluginModule;

        plugin.module = module;

        // Call onLoad hook
        if (module.onLoad) {
          const context = this.createContext(plugin);
          await module.onLoad(context);
        }
      } catch (error) {
        console.error(`Failed to enable plugin: ${pluginName}`, error);
        plugin.enabled = false;
        return false;
      }
    }

    return true;
  }

  /**
   * Disable a plugin
   */
  async disable(pluginName: string): Promise<boolean> {
    const plugin = this.plugins.get(pluginName);

    if (!plugin || !plugin.enabled) {
      return false;
    }

    plugin.enabled = false;

    // Call onUnload hook
    if (plugin.module?.onUnload) {
      try {
        await plugin.module.onUnload();
      } catch (error) {
        console.error(`Error disabling plugin: ${pluginName}`, error);
      }
    }

    plugin.module = undefined;

    return true;
  }

  /**
   * Get plugin by name
   */
  get(pluginName: string): Plugin | undefined {
    return this.plugins.get(pluginName);
  }

  /**
   * List all plugins
   */
  list(): Plugin[] {
    return Array.from(this.plugins.values());
  }

  /**
   * List enabled plugins
   */
  listEnabled(): Plugin[] {
    return this.list().filter((p) => p.enabled);
  }

  /**
   * Get all custom tools from plugins
   */
  getCustomTools(): Array<{ name: string; definition: ToolDefinition; handler: ToolHandler }> {
    const tools: Array<{ name: string; definition: ToolDefinition; handler: ToolHandler }> = [];

    for (const plugin of this.listEnabled()) {
      if (plugin.module?.tools) {
        for (const tool of plugin.module.tools) {
          tools.push({
            name: `${plugin.manifest.name}__${tool.definition.name}`,
            definition: tool.definition,
            handler: tool.handler,
          });
        }
      }
    }

    return tools;
  }

  /**
   * Get all custom slash commands from plugins
   */
  getCustomCommands(): SlashCommand[] {
    const commands: SlashCommand[] = [];

    for (const plugin of this.listEnabled()) {
      if (plugin.module?.commands) {
        commands.push(...plugin.module.commands);
      }
    }

    return commands;
  }

  /**
   * Execute hook for all plugins
   */
  async executeHook(hookName: 'beforeToolUse' | 'afterToolUse' | 'onError', ...args: any[]): Promise<void> {
    for (const plugin of this.listEnabled()) {
      if (plugin.module?.hooks?.[hookName]) {
        try {
          await (plugin.module.hooks[hookName] as any)(...args);
        } catch (error) {
          console.error(`Error executing hook ${hookName} in plugin ${plugin.manifest.name}:`, error);
        }
      }
    }
  }

  /**
   * Get plugin statistics
   */
  getStats(): PluginStats {
    const plugins = this.list();
    const enabled = this.listEnabled();

    return {
      totalPlugins: plugins.length,
      enabledPlugins: enabled.length,
      disabledPlugins: plugins.length - enabled.length,
      customTools: this.getCustomTools().length,
      customCommands: this.getCustomCommands().length,
    };
  }

  /**
   * Create plugin context
   */
  private createContext(plugin: Plugin): PluginContext {
    return {
      pluginName: plugin.manifest.name,
      pluginPath: plugin.path,
      config: {},
      log: {
        info: (message) => console.log(`[${plugin.manifest.name}] ${message}`),
        warn: (message) => console.warn(`[${plugin.manifest.name}] ${message}`),
        error: (message) => console.error(`[${plugin.manifest.name}] ${message}`),
      },
    };
  }

  /**
   * Format plugins for display
   */
  format(): string {
    const plugins = this.list();

    if (plugins.length === 0) {
      return 'No plugins installed.\n\nInstall plugins in: ' + this.pluginsDir;
    }

    const lines: string[] = [`Installed Plugins (${plugins.length}):\n`];

    for (const plugin of plugins) {
      const status = plugin.enabled ? '✅' : '❌';
      lines.push(`${status} ${plugin.manifest.name} v${plugin.manifest.version}`);
      lines.push(`   ${plugin.manifest.description}`);

      if (plugin.manifest.author) {
        lines.push(`   Author: ${plugin.manifest.author}`);
      }

      if (plugin.module) {
        const toolCount = plugin.module.tools?.length || 0;
        const cmdCount = plugin.module.commands?.length || 0;

        if (toolCount > 0 || cmdCount > 0) {
          lines.push(`   Provides: ${toolCount} tools, ${cmdCount} commands`);
        }
      }

      lines.push('');
    }

    const stats = this.getStats();
    lines.push(`Total: ${stats.totalPlugins} plugins`);
    lines.push(`Enabled: ${stats.enabledPlugins}`);
    lines.push(`Custom Tools: ${stats.customTools}`);
    lines.push(`Custom Commands: ${stats.customCommands}`);

    return lines.join('\n');
  }
}
