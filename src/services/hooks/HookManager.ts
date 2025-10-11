/**
 * Hook Manager - Manages hook registration and execution
 */

import { homedir } from 'node:os';
import { join } from 'node:path';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { minimatch } from 'minimatch';
import type {
  Hook,
  HookType,
  HookContext,
  HookResult,
  HookConfig,
  HookStorage,
  HookMatcher,
  HookDecision,
} from './types.js';

export class HookManager {
  private hooks: Map<HookType, Hook[]> = new Map();
  private config: HookConfig;
  private hooksFile: string;

  constructor(configDir?: string) {
    const baseDir = configDir || join(homedir(), '.claude');
    this.hooksFile = join(baseDir, 'hooks.json');

    this.config = {
      hooksDirectory: join(baseDir, 'hooks'),
      enabledByDefault: true,
      maxExecutionTime: 30000, // 30 seconds
      allowParallel: false,
      stopOnError: false,
    };

    // Initialize hook type arrays
    const hookTypes: HookType[] = [
      'PreToolUse',
      'PostToolUse',
      'UserPromptSubmit',
      'Notification',
      'Stop',
      'SubagentStop',
      'SessionStart',
      'SessionEnd',
    ];

    hookTypes.forEach(type => this.hooks.set(type, []));

    // Load hooks from storage
    this.load();
  }

  /**
   * Load hooks from storage file
   */
  private load(): void {
    try {
      if (existsSync(this.hooksFile)) {
        const data = readFileSync(this.hooksFile, 'utf-8');
        const storage: HookStorage = JSON.parse(data);

        // Load config
        if (storage.config) {
          this.config = { ...this.config, ...storage.config };
        }

        // Load hooks
        if (storage.hooks) {
          storage.hooks.forEach(hook => {
            const typeHooks = this.hooks.get(hook.type) || [];
            typeHooks.push(hook);
            this.hooks.set(hook.type, typeHooks);
          });
        }
      }
    } catch (error) {
      console.error('Failed to load hooks:', error);
    }
  }

  /**
   * Save hooks to storage file
   */
  private save(): void {
    try {
      // Ensure directory exists
      const dir = join(homedir(), '.claude');
      if (!existsSync(dir)) {
        mkdirSync(dir, { recursive: true });
      }

      // Collect all hooks
      const allHooks: Hook[] = [];
      this.hooks.forEach(hooks => {
        allHooks.push(...hooks);
      });

      const storage: HookStorage = {
        version: '1.0.0',
        hooks: allHooks,
        config: this.config,
        lastModified: Date.now(),
      };

      writeFileSync(this.hooksFile, JSON.stringify(storage, null, 2), 'utf-8');
    } catch (error) {
      console.error('Failed to save hooks:', error);
    }
  }

  /**
   * Register a new hook
   */
  registerHook(hook: Hook): void {
    const typeHooks = this.hooks.get(hook.type) || [];

    // Check for duplicate names
    const existing = typeHooks.find(h => h.name === hook.name);
    if (existing) {
      throw new Error(`Hook with name "${hook.name}" already exists for type ${hook.type}`);
    }

    // Add hook with default priority if not set
    const newHook = {
      ...hook,
      priority: hook.priority ?? 100,
      enabled: hook.enabled ?? this.config.enabledByDefault ?? true,
    };

    typeHooks.push(newHook);

    // Sort by priority (lower = earlier)
    typeHooks.sort((a, b) => (a.priority || 100) - (b.priority || 100));

    this.hooks.set(hook.type, typeHooks);
    this.save();
  }

  /**
   * Unregister a hook by name
   */
  unregisterHook(type: HookType, name: string): boolean {
    const typeHooks = this.hooks.get(type) || [];
    const index = typeHooks.findIndex(h => h.name === name);

    if (index === -1) {
      return false;
    }

    typeHooks.splice(index, 1);
    this.hooks.set(type, typeHooks);
    this.save();
    return true;
  }

  /**
   * Enable/disable a hook
   */
  setHookEnabled(type: HookType, name: string, enabled: boolean): boolean {
    const typeHooks = this.hooks.get(type) || [];
    const hook = typeHooks.find(h => h.name === name);

    if (!hook) {
      return false;
    }

    hook.enabled = enabled;
    this.save();
    return true;
  }

  /**
   * Get all hooks for a type
   */
  getHooks(type: HookType): Hook[] {
    return this.hooks.get(type) || [];
  }

  /**
   * Get a specific hook by name
   */
  getHook(type: HookType, name: string): Hook | undefined {
    const typeHooks = this.hooks.get(type) || [];
    return typeHooks.find(h => h.name === name);
  }

  /**
   * Clear all hooks of a type (or all types if not specified)
   */
  clearHooks(type?: HookType): void {
    if (type) {
      this.hooks.set(type, []);
    } else {
      this.hooks.forEach((_, key) => {
        this.hooks.set(key, []);
      });
    }
    this.save();
  }

  /**
   * Check if a hook matches the current context
   */
  private matchesContext(hook: Hook, context: HookContext): boolean {
    if (!hook.matcher) {
      return true; // No matcher = matches everything
    }

    const matcher = hook.matcher;

    // Tool name matching (for tool hooks)
    if (matcher.toolName && context.toolName) {
      const toolNames = Array.isArray(matcher.toolName) ? matcher.toolName : [matcher.toolName];
      if (!toolNames.includes(context.toolName)) {
        return false;
      }
    }

    // Pattern matching (glob)
    if (matcher.pattern) {
      const testString = context.toolName || context.userPrompt || '';
      if (!minimatch(testString, matcher.pattern)) {
        return false;
      }
    }

    // Regex matching
    if (matcher.regex) {
      const testString = context.toolName || context.userPrompt || '';
      const regex = new RegExp(matcher.regex);
      if (!regex.test(testString)) {
        return false;
      }
    }

    // Message type matching
    if (matcher.messageType && context.notification) {
      if (matcher.messageType !== context.notification.level) {
        return false;
      }
    }

    return true;
  }

  /**
   * Execute a hook command
   */
  private executeHookCommand(hook: Hook, context: HookContext): HookResult {
    try {
      // Prepare environment variables
      const env = {
        ...process.env,
        HOOK_TYPE: context.hookType,
        HOOK_NAME: hook.name,
        SESSION_ID: context.sessionId || '',
        WORKING_DIR: context.workingDirectory || process.cwd(),
        TIMESTAMP: context.timestamp.toString(),
        ...(hook.command?.env || {}),
      };

      // Add context-specific variables
      if (context.toolName) {
        env.TOOL_NAME = context.toolName;
      }
      if (context.toolInput) {
        env.TOOL_INPUT = JSON.stringify(context.toolInput);
      }
      if (context.toolOutput) {
        env.TOOL_OUTPUT = JSON.stringify(context.toolOutput);
      }
      if (context.userPrompt) {
        env.USER_PROMPT = context.userPrompt;
      }

      let command: string;
      if (hook.command) {
        command = hook.command.command;
        if (hook.command.args) {
          command += ' ' + hook.command.args.join(' ');
        }
      } else if (hook.script) {
        command = hook.script;
      } else {
        return {
          decision: 'continue',
          message: 'No command or script defined',
        };
      }

      const timeout = hook.command?.timeout || this.config.maxExecutionTime || 30000;
      const cwd = hook.command?.cwd || context.workingDirectory || process.cwd();

      // Execute command
      const output = execSync(command, {
        env,
        cwd,
        timeout,
        encoding: 'utf-8',
        stdio: hook.command?.captureOutput ? 'pipe' : 'inherit',
      });

      // Parse decision from output (look for special markers)
      let decision: HookDecision = 'continue';
      if (output) {
        const lowerOutput = output.toLowerCase();
        if (lowerOutput.includes('decision: block') || lowerOutput.includes('[block]')) {
          decision = 'block';
        } else if (lowerOutput.includes('decision: modify') || lowerOutput.includes('[modify]')) {
          decision = 'modify';
        } else if (lowerOutput.includes('decision: skip') || lowerOutput.includes('[skip]')) {
          decision = 'skip';
        }
      }

      return {
        decision,
        output: hook.command?.captureOutput ? output : undefined,
        exitCode: 0,
      };
    } catch (error: any) {
      return {
        decision: 'continue',
        error: error.message,
        exitCode: error.status || 1,
      };
    }
  }

  /**
   * Execute all matching hooks for a given context
   */
  async executeHooks(type: HookType, context: HookContext): Promise<HookResult[]> {
    const typeHooks = this.hooks.get(type) || [];
    const results: HookResult[] = [];

    // Filter enabled hooks that match the context
    const matchingHooks = typeHooks.filter(
      hook => hook.enabled && this.matchesContext(hook, context)
    );

    if (matchingHooks.length === 0) {
      return results;
    }

    // Execute hooks
    for (const hook of matchingHooks) {
      try {
        const result = this.executeHookCommand(hook, context);
        results.push(result);

        // Check if we should stop on block decision
        if (result.decision === 'block' && this.config.stopOnError) {
          break;
        }
      } catch (error: any) {
        results.push({
          decision: 'continue',
          error: error.message,
        });

        if (this.config.stopOnError) {
          break;
        }
      }
    }

    return results;
  }

  /**
   * Check if any hook blocks the action
   */
  async shouldBlock(type: HookType, context: HookContext): Promise<boolean> {
    const results = await this.executeHooks(type, context);
    return results.some(r => r.decision === 'block');
  }

  /**
   * Get modified data from hooks (if any hook modified it)
   */
  async getModifiedData(type: HookType, context: HookContext): Promise<any | undefined> {
    const results = await this.executeHooks(type, context);
    const modifyResult = results.find(r => r.decision === 'modify' && r.modified);
    return modifyResult?.modified;
  }

  /**
   * Update hook configuration
   */
  updateConfig(config: Partial<HookConfig>): void {
    this.config = { ...this.config, ...config };
    this.save();
  }

  /**
   * Get current configuration
   */
  getConfig(): HookConfig {
    return { ...this.config };
  }

  /**
   * Get statistics about hooks
   */
  getStats(): {
    total: number;
    enabled: number;
    disabled: number;
    byType: Record<HookType, number>;
  } {
    let total = 0;
    let enabled = 0;
    let disabled = 0;
    const byType: Record<string, number> = {};

    this.hooks.forEach((hooks, type) => {
      byType[type] = hooks.length;
      total += hooks.length;
      hooks.forEach(hook => {
        if (hook.enabled) {
          enabled++;
        } else {
          disabled++;
        }
      });
    });

    return { total, enabled, disabled, byType: byType as Record<HookType, number> };
  }

  /**
   * Import hooks from a JSON file
   */
  importHooks(filePath: string): number {
    try {
      const data = readFileSync(filePath, 'utf-8');
      const imported: Hook[] = JSON.parse(data);
      let count = 0;

      imported.forEach(hook => {
        try {
          this.registerHook(hook);
          count++;
        } catch (error) {
          console.error(`Failed to import hook "${hook.name}":`, error);
        }
      });

      return count;
    } catch (error) {
      console.error('Failed to import hooks:', error);
      return 0;
    }
  }

  /**
   * Export hooks to a JSON file
   */
  exportHooks(filePath: string, type?: HookType): void {
    try {
      let hooksToExport: Hook[] = [];

      if (type) {
        hooksToExport = this.hooks.get(type) || [];
      } else {
        this.hooks.forEach(hooks => {
          hooksToExport.push(...hooks);
        });
      }

      writeFileSync(filePath, JSON.stringify(hooksToExport, null, 2), 'utf-8');
    } catch (error) {
      console.error('Failed to export hooks:', error);
    }
  }
}
