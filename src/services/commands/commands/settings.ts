/**
 * /settings command - Comprehensive settings management
 */

import type { SlashCommand, CommandContext, CommandResult } from '../types.js';
import { SettingsManager } from '../../settings/SettingsManager.js';
import { writeFile, readFile } from 'node:fs/promises';

export const settingsCommand: SlashCommand = {
  name: 'settings',
  aliases: ['setting', 'set'],
  description: 'Comprehensive settings management',
  usage: '/settings [list|get|set|reset|export|import|category]',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    const settingsManager = (context as any).settingsManager || new SettingsManager();

    // Load settings if not already loaded
    await settingsManager.load();

    const subcommand = args[0]?.toLowerCase() || 'list';

    switch (subcommand) {
      case 'list':
      case 'show':
      case 'all': {
        const category = args[1] as any;

        if (category && settingsManager.getCategories().includes(category)) {
          const output = settingsManager.format(category);
          context.addMessage({
            role: 'system',
            content: output,
          });
        } else {
          // Show summary of all categories
          const categories = settingsManager.getCategories();
          const lines: string[] = ['Settings Overview:\n'];

          for (const cat of categories) {
            lines.push(`${cat.charAt(0).toUpperCase() + cat.slice(1)} Settings:`);
            const settings = settingsManager.getByCategory(cat as any);
            for (const [key, value] of Object.entries(settings)) {
              const def = settingsManager.getDefinition(key);
              lines.push(`  ${key}: ${JSON.stringify(value)}`);
              if (def) {
                lines.push(`    ${def.description}`);
              }
            }
            lines.push('');
          }

          lines.push('Usage:');
          lines.push('  /settings list [category]  - List all settings or by category');
          lines.push('  /settings get <key>        - Get specific setting');
          lines.push('  /settings set <key> <val>  - Set setting value');
          lines.push('  /settings reset [key]      - Reset to defaults');
          lines.push('  /settings export [path]    - Export settings');
          lines.push('  /settings import <path>    - Import settings');
          lines.push('');
          lines.push(`Categories: ${categories.join(', ')}`);

          context.addMessage({
            role: 'system',
            content: lines.join('\n'),
          });
        }

        return { success: true, clearInput: true };
      }

      case 'get': {
        if (args.length < 2) {
          return {
            success: false,
            error: 'Usage: /settings get <key>',
          };
        }

        const key = args[1];
        const def = settingsManager.getDefinition(key);

        if (!def) {
          return {
            success: false,
            error: `Unknown setting: ${key}\n\nUse /settings list to see available settings.`,
          };
        }

        const value = settingsManager.get(key);

        context.addMessage({
          role: 'system',
          content: `Setting: ${key}\n\nValue: ${JSON.stringify(value)}\nType: ${def.type}\nCategory: ${def.category}\nDescription: ${def.description}\nDefault: ${JSON.stringify(def.default)}`,
        });

        return { success: true, clearInput: true };
      }

      case 'set': {
        if (args.length < 3) {
          return {
            success: false,
            error: 'Usage: /settings set <key> <value>',
          };
        }

        const key = args[1];
        const rawValue = args.slice(2).join(' ');
        const def = settingsManager.getDefinition(key);

        if (!def) {
          return {
            success: false,
            error: `Unknown setting: ${key}\n\nUse /settings list to see available settings.`,
          };
        }

        // Parse value based on type
        let value: any;
        try {
          if (def.type === 'boolean') {
            value = rawValue === 'true' || rawValue === '1' || rawValue === 'yes';
          } else if (def.type === 'number') {
            value = parseFloat(rawValue);
            if (isNaN(value)) {
              throw new Error('Invalid number');
            }
          } else if (def.type === 'array' || def.type === 'object') {
            value = JSON.parse(rawValue);
          } else {
            value = rawValue;
          }
        } catch (error) {
          return {
            success: false,
            error: `Invalid value for type ${def.type}: ${rawValue}`,
          };
        }

        if (!settingsManager.set(key, value)) {
          return {
            success: false,
            error: `Validation failed for setting: ${key}`,
          };
        }

        await settingsManager.save();

        context.addMessage({
          role: 'system',
          content: `✅ Setting updated: ${key}\n\nOld value: ${JSON.stringify(settingsManager.getDefinition(key)?.default)}\nNew value: ${JSON.stringify(value)}\n\nNote: Some settings may require restart to take effect.`,
        });

        return { success: true, clearInput: true };
      }

      case 'reset': {
        if (args.length < 2) {
          // Reset all
          settingsManager.resetAll();
          await settingsManager.save();

          context.addMessage({
            role: 'system',
            content: '✅ All settings reset to defaults.',
          });

          return { success: true, clearInput: true };
        }

        const key = args[1];

        if (!settingsManager.reset(key)) {
          return {
            success: false,
            error: `Unknown setting: ${key}`,
          };
        }

        await settingsManager.save();

        const def = settingsManager.getDefinition(key);
        context.addMessage({
          role: 'system',
          content: `✅ Setting reset: ${key}\n\nDefault value: ${JSON.stringify(def?.default)}`,
        });

        return { success: true, clearInput: true };
      }

      case 'export': {
        const outputPath = args[1] || './settings-export.json';
        const exported = settingsManager.export();

        try {
          await writeFile(outputPath, exported, 'utf-8');

          context.addMessage({
            role: 'system',
            content: `✅ Settings exported to: ${outputPath}\n\nSize: ${Buffer.byteLength(exported, 'utf-8')} bytes`,
          });

          return { success: true, clearInput: true };
        } catch (error) {
          return {
            success: false,
            error: `Failed to export settings: ${error instanceof Error ? error.message : String(error)}`,
          };
        }
      }

      case 'import': {
        if (args.length < 2) {
          return {
            success: false,
            error: 'Usage: /settings import <path>',
          };
        }

        const inputPath = args[1];

        try {
          const json = await readFile(inputPath, 'utf-8');
          const result = settingsManager.import(json);

          await settingsManager.save();

          context.addMessage({
            role: 'system',
            content: `✅ Settings imported from: ${inputPath}\n\nImported: ${result.imported} setting(s)\nFailed: ${result.failed} setting(s)`,
          });

          return { success: true, clearInput: true };
        } catch (error) {
          return {
            success: false,
            error: `Failed to import settings: ${error instanceof Error ? error.message : String(error)}`,
          };
        }
      }

      case 'categories':
      case 'category': {
        const categories = settingsManager.getCategories();
        const lines: string[] = ['Setting Categories:\n'];

        for (const cat of categories) {
          const defs = settingsManager.getDefinitionsByCategory(cat as any);
          lines.push(`${cat.charAt(0).toUpperCase() + cat.slice(1)} (${defs.length} settings)`);

          for (const def of defs) {
            lines.push(`  • ${def.key} - ${def.description}`);
          }

          lines.push('');
        }

        lines.push('Usage:');
        lines.push('  /settings list <category>  - View category settings');

        context.addMessage({
          role: 'system',
          content: lines.join('\n'),
        });

        return { success: true, clearInput: true };
      }

      default: {
        return {
          success: false,
          error: `Unknown subcommand: ${subcommand}\n\nAvailable commands:\n  list [category]   - List settings\n  get <key>         - Get specific setting\n  set <key> <value> - Set setting value\n  reset [key]       - Reset to defaults\n  export [path]     - Export settings to JSON\n  import <path>     - Import settings from JSON\n  categories        - List all categories`,
        };
      }
    }
  },
};
