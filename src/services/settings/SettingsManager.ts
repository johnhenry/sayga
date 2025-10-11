/**
 * Settings Manager - Persistent settings with categories
 */

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { homedir } from 'node:os';
import type { Settings } from '../../types/config.js';

export interface SettingDefinition {
  key: string;
  value: any;
  type: 'string' | 'number' | 'boolean' | 'array' | 'object';
  category: 'model' | 'display' | 'behavior' | 'tools' | 'performance';
  description: string;
  default: any;
  validation?: (value: any) => boolean;
}

export const SETTING_DEFINITIONS: SettingDefinition[] = [
  // Model Settings
  {
    key: 'model',
    value: 'claude-sonnet-4-5-20250929',
    type: 'string',
    category: 'model',
    description: 'Default AI model to use',
    default: 'claude-sonnet-4-5-20250929',
  },
  {
    key: 'temperature',
    value: 1.0,
    type: 'number',
    category: 'model',
    description: 'Response randomness (0-1)',
    default: 1.0,
    validation: (v) => typeof v === 'number' && v >= 0 && v <= 1,
  },
  {
    key: 'maxTokens',
    value: 200000,
    type: 'number',
    category: 'model',
    description: 'Maximum context tokens',
    default: 200000,
  },

  // Display Settings
  {
    key: 'alwaysThinkingEnabled',
    value: false,
    type: 'boolean',
    category: 'display',
    description: 'Always show thinking blocks',
    default: false,
  },
  {
    key: 'verbose',
    value: false,
    type: 'boolean',
    category: 'display',
    description: 'Verbose output mode',
    default: false,
  },
  {
    key: 'colorScheme',
    value: 'auto',
    type: 'string',
    category: 'display',
    description: 'Color scheme (auto, light, dark)',
    default: 'auto',
    validation: (v) => ['auto', 'light', 'dark'].includes(v),
  },
  {
    key: 'outputStyle',
    value: 'default',
    type: 'string',
    category: 'display',
    description: 'Output formatting style',
    default: 'default',
  },

  // Behavior Settings
  {
    key: 'autoSave',
    value: true,
    type: 'boolean',
    category: 'behavior',
    description: 'Auto-save conversations',
    default: true,
  },
  {
    key: 'autoResume',
    value: true,
    type: 'boolean',
    category: 'behavior',
    description: 'Auto-resume last session',
    default: true,
  },
  {
    key: 'confirmDestructive',
    value: true,
    type: 'boolean',
    category: 'behavior',
    description: 'Confirm destructive operations',
    default: true,
  },

  // Tools Settings
  {
    key: 'enabledTools',
    value: ['Read', 'Write', 'Edit', 'Glob', 'Grep', 'Bash', 'WebFetch', 'WebSearch', 'Task'],
    type: 'array',
    category: 'tools',
    description: 'Enabled tools',
    default: ['Read', 'Write', 'Edit', 'Glob', 'Grep', 'Bash', 'WebFetch', 'WebSearch', 'Task'],
  },
  {
    key: 'permissionMode',
    value: 'prompt',
    type: 'string',
    category: 'tools',
    description: 'Permission mode (prompt, allow-all, deny-all)',
    default: 'prompt',
    validation: (v) => ['prompt', 'allow-all', 'deny-all'].includes(v),
  },

  // Performance Settings
  {
    key: 'maxHistoryEntries',
    value: 1000,
    type: 'number',
    category: 'performance',
    description: 'Maximum history entries',
    default: 1000,
  },
  {
    key: 'sessionTimeout',
    value: 3600000,
    type: 'number',
    category: 'performance',
    description: 'Session timeout (ms)',
    default: 3600000,
  },
  {
    key: 'enablePromptCaching',
    value: true,
    type: 'boolean',
    category: 'performance',
    description: 'Enable prompt caching',
    default: true,
  },
];

export class SettingsManager {
  private settings: Map<string, any> = new Map();
  private settingsPath: string;
  private configDir: string;

  constructor(configDir?: string) {
    this.configDir = configDir || join(homedir(), '.claude');
    this.settingsPath = join(this.configDir, 'settings.json');

    // Initialize with defaults
    for (const def of SETTING_DEFINITIONS) {
      this.settings.set(def.key, def.default);
    }
  }

  /**
   * Load settings from disk
   */
  async load(): Promise<void> {
    try {
      const content = await readFile(this.settingsPath, 'utf-8');
      const loaded: Settings = JSON.parse(content);

      for (const [key, value] of Object.entries(loaded)) {
        const def = SETTING_DEFINITIONS.find((d) => d.key === key);
        if (def && (!def.validation || def.validation(value))) {
          this.settings.set(key, value);
        }
      }
    } catch (error) {
      // File doesn't exist or can't be read, use defaults
    }
  }

  /**
   * Save settings to disk
   */
  async save(): Promise<void> {
    const obj: Record<string, any> = {};

    for (const [key, value] of this.settings) {
      obj[key] = value;
    }

    await mkdir(this.configDir, { recursive: true });
    await writeFile(this.settingsPath, JSON.stringify(obj, null, 2), 'utf-8');
  }

  /**
   * Get a setting value
   */
  get(key: string): any {
    return this.settings.get(key);
  }

  /**
   * Set a setting value
   */
  set(key: string, value: any): boolean {
    const def = SETTING_DEFINITIONS.find((d) => d.key === key);

    if (!def) {
      return false; // Unknown setting
    }

    if (def.validation && !def.validation(value)) {
      return false; // Validation failed
    }

    this.settings.set(key, value);
    return true;
  }

  /**
   * Get all settings
   */
  getAll(): Record<string, any> {
    const obj: Record<string, any> = {};
    for (const [key, value] of this.settings) {
      obj[key] = value;
    }
    return obj;
  }

  /**
   * Get settings by category
   */
  getByCategory(category: SettingDefinition['category']): Record<string, any> {
    const obj: Record<string, any> = {};

    for (const def of SETTING_DEFINITIONS) {
      if (def.category === category) {
        obj[def.key] = this.settings.get(def.key);
      }
    }

    return obj;
  }

  /**
   * Reset a setting to default
   */
  reset(key: string): boolean {
    const def = SETTING_DEFINITIONS.find((d) => d.key === key);

    if (!def) {
      return false;
    }

    this.settings.set(key, def.default);
    return true;
  }

  /**
   * Reset all settings to defaults
   */
  resetAll(): void {
    for (const def of SETTING_DEFINITIONS) {
      this.settings.set(def.key, def.default);
    }
  }

  /**
   * Get setting definition
   */
  getDefinition(key: string): SettingDefinition | undefined {
    return SETTING_DEFINITIONS.find((d) => d.key === key);
  }

  /**
   * Get all setting definitions
   */
  getAllDefinitions(): SettingDefinition[] {
    return [...SETTING_DEFINITIONS];
  }

  /**
   * Get definitions by category
   */
  getDefinitionsByCategory(category: SettingDefinition['category']): SettingDefinition[] {
    return SETTING_DEFINITIONS.filter((d) => d.category === category);
  }

  /**
   * List all categories
   */
  getCategories(): string[] {
    return ['model', 'display', 'behavior', 'tools', 'performance'];
  }

  /**
   * Format settings for display
   */
  format(category?: SettingDefinition['category']): string {
    const lines: string[] = [];

    if (category) {
      lines.push(`${category.charAt(0).toUpperCase() + category.slice(1)} Settings:\n`);
      const settings = this.getByCategory(category);
      const defs = this.getDefinitionsByCategory(category);

      for (const def of defs) {
        const value = settings[def.key];
        lines.push(`  ${def.key}: ${JSON.stringify(value)}`);
        lines.push(`    Description: ${def.description}`);
        lines.push(`    Type: ${def.type}`);
        lines.push(`    Default: ${JSON.stringify(def.default)}`);
        lines.push('');
      }
    } else {
      // Show all categories
      for (const cat of this.getCategories()) {
        lines.push(this.format(cat as SettingDefinition['category']));
      }
    }

    return lines.join('\n');
  }

  /**
   * Export settings to JSON
   */
  export(): string {
    return JSON.stringify(this.getAll(), null, 2);
  }

  /**
   * Import settings from JSON
   */
  import(json: string): { imported: number; failed: number } {
    const imported = { imported: 0, failed: 0 };

    try {
      const obj = JSON.parse(json);

      for (const [key, value] of Object.entries(obj)) {
        if (this.set(key, value)) {
          imported.imported++;
        } else {
          imported.failed++;
        }
      }
    } catch {
      imported.failed++;
    }

    return imported;
  }
}
