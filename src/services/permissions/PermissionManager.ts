/**
 * Permission Manager - Security layer for tool execution
 */

import { minimatch } from 'minimatch';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { homedir } from 'node:os';
import type {
  PermissionRule,
  PermissionContext,
  PermissionCheckResult,
  PermissionSettings,
} from './types.js';

export class PermissionManager {
  private settings: PermissionSettings;
  private configPath: string;
  private sessionChoices: Map<string, 'allow' | 'deny'> = new Map();

  constructor(settings?: Partial<PermissionSettings>) {
    this.settings = {
      mode: settings?.mode || 'prompt',
      rules: settings?.rules || [],
      rememberChoices: settings?.rememberChoices ?? true,
    };
    this.configPath = join(homedir(), '.claude', 'permissions.json');
  }

  /**
   * Load settings from config file
   */
  async loadSettings(): Promise<void> {
    try {
      const content = await readFile(this.configPath, 'utf-8');
      const loaded = JSON.parse(content) as PermissionSettings;
      this.settings = {
        mode: loaded.mode || 'prompt',
        rules: loaded.rules || [],
        rememberChoices: loaded.rememberChoices ?? true,
      };
    } catch (error) {
      // File doesn't exist or is invalid, use defaults
      await this.saveSettings();
    }
  }

  /**
   * Save settings to config file
   */
  async saveSettings(): Promise<void> {
    try {
      const dir = join(homedir(), '.claude');
      await mkdir(dir, { recursive: true });
      await writeFile(this.configPath, JSON.stringify(this.settings, null, 2));
    } catch (error) {
      console.error('Failed to save permission settings:', error);
    }
  }

  /**
   * Check permission for a tool execution
   */
  async checkPermission(context: PermissionContext): Promise<PermissionCheckResult> {
    // Check if mode is allow-all or deny-all
    if (this.settings.mode === 'allow-all') {
      return { action: 'allow', reason: 'Permission mode set to allow-all' };
    }
    if (this.settings.mode === 'deny-all') {
      return { action: 'deny', reason: 'Permission mode set to deny-all' };
    }

    // Check session choices if remember is enabled
    if (this.settings.rememberChoices) {
      const key = this.getContextKey(context);
      const sessionChoice = this.sessionChoices.get(key);
      if (sessionChoice) {
        return {
          action: sessionChoice,
          reason: `Remembered ${sessionChoice} from earlier in session`,
        };
      }
    }

    // Check rules for matching pattern
    for (const rule of this.settings.rules) {
      if (this.matchesRule(context, rule)) {
        return {
          action: rule.action,
          reason: rule.reason || `Matched rule for ${rule.tool}`,
          matchedRule: rule,
        };
      }
    }

    // No matching rule, prompt user
    return { action: 'prompt', reason: 'No matching permission rule found' };
  }

  /**
   * Record a user's permission choice for this session
   */
  recordChoice(context: PermissionContext, choice: 'allow' | 'deny'): void {
    if (this.settings.rememberChoices) {
      const key = this.getContextKey(context);
      this.sessionChoices.set(key, choice);
    }
  }

  /**
   * Add a permanent rule based on user choice
   */
  async addRule(rule: PermissionRule): Promise<void> {
    this.settings.rules.push(rule);
    await this.saveSettings();
  }

  /**
   * Remove a rule
   */
  async removeRule(index: number): Promise<void> {
    if (index >= 0 && index < this.settings.rules.length) {
      this.settings.rules.splice(index, 1);
      await this.saveSettings();
    }
  }

  /**
   * Set permission mode
   */
  async setMode(mode: 'prompt' | 'allow-all' | 'deny-all'): Promise<void> {
    this.settings.mode = mode;
    await this.saveSettings();
  }

  /**
   * Get current settings
   */
  getSettings(): PermissionSettings {
    return { ...this.settings };
  }

  /**
   * Clear session choices
   */
  clearSessionChoices(): void {
    this.sessionChoices.clear();
  }

  /**
   * Check if context matches a rule
   */
  private matchesRule(context: PermissionContext, rule: PermissionRule): boolean {
    // Check tool name (support wildcard)
    if (rule.tool !== '*' && rule.tool !== context.tool) {
      return false;
    }

    // Check pattern if specified
    if (rule.pattern) {
      // For file operations, check file_path against pattern
      if (context.input.file_path) {
        return minimatch(context.input.file_path, rule.pattern, { dot: true });
      }
      // For bash commands, check command against pattern
      if (context.input.command) {
        // Check if command starts with pattern
        return context.input.command.startsWith(rule.pattern);
      }
      // For glob/grep patterns, check pattern field
      if (context.input.pattern) {
        return minimatch(context.input.pattern, rule.pattern, { dot: true });
      }
    }

    return true;
  }

  /**
   * Generate a unique key for a permission context
   */
  private getContextKey(context: PermissionContext): string {
    const parts = [context.tool];

    if (context.input.file_path) {
      parts.push(context.input.file_path);
    } else if (context.input.command) {
      parts.push(context.input.command);
    } else if (context.input.pattern) {
      parts.push(context.input.pattern);
    }

    return parts.join(':');
  }
}
