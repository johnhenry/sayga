/**
 * /statusline command - Configure status line display
 */

import type { SlashCommand, CommandContext, CommandResult } from '../types.js';
import { StatusLineManager } from '../../statusline/StatusLineManager.js';

export const statuslineCommand: SlashCommand = {
  name: 'statusline',
  aliases: ['sl', 'status-line'],
  description: 'Configure status line display',
  usage: '/statusline [show|hide|toggle|format|reset]',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    const statusLineManager = (context as any).statusLineManager || new StatusLineManager();
    const subcommand = args[0]?.toLowerCase();

    let output = '';

    switch (subcommand) {
      case 'show': {
        // Show specific item
        const item = args[1]?.toLowerCase();
        if (!item) {
          output = 'Usage: /statusline show <item>\n\n';
          output += 'Available items:\n';
          output += '  tokens, cost, model, files, status, branch, duration, memory, file, time';
          break;
        }

        const optionMap: Record<string, keyof typeof statusLineManager.getConfig> = {
          tokens: 'showTokens',
          cost: 'showCost',
          model: 'showModel',
          files: 'showContextFiles',
          status: 'showStatus',
          branch: 'showGitBranch',
          duration: 'showSessionDuration',
          memory: 'showMemory',
          file: 'showCurrentFile',
          time: 'showTime',
        };

        const configKey = optionMap[item];
        if (configKey) {
          statusLineManager.setConfig({ [configKey]: true });
          output = `✓ Enabled: ${item}`;
        } else {
          output = `✗ Unknown item: ${item}`;
        }
        break;
      }

      case 'hide': {
        // Hide specific item
        const item = args[1]?.toLowerCase();
        if (!item) {
          output = 'Usage: /statusline hide <item>\n\n';
          output += 'Available items:\n';
          output += '  tokens, cost, model, files, status, branch, duration, memory, file, time';
          break;
        }

        const optionMap: Record<string, keyof typeof statusLineManager.getConfig> = {
          tokens: 'showTokens',
          cost: 'showCost',
          model: 'showModel',
          files: 'showContextFiles',
          status: 'showStatus',
          branch: 'showGitBranch',
          duration: 'showSessionDuration',
          memory: 'showMemory',
          file: 'showCurrentFile',
          time: 'showTime',
        };

        const configKey = optionMap[item];
        if (configKey) {
          statusLineManager.setConfig({ [configKey]: false });
          output = `✓ Disabled: ${item}`;
        } else {
          output = `✗ Unknown item: ${item}`;
        }
        break;
      }

      case 'toggle': {
        // Toggle specific item
        const item = args[1]?.toLowerCase();
        if (!item) {
          output = 'Usage: /statusline toggle <item>\n\n';
          output += 'Available items:\n';
          output += '  tokens, cost, model, files, status, branch, duration, memory, file, time';
          break;
        }

        const optionMap: Record<string, keyof typeof statusLineManager.getConfig> = {
          tokens: 'showTokens',
          cost: 'showCost',
          model: 'showModel',
          files: 'showContextFiles',
          status: 'showStatus',
          branch: 'showGitBranch',
          duration: 'showSessionDuration',
          memory: 'showMemory',
          file: 'showCurrentFile',
          time: 'showTime',
        };

        const configKey = optionMap[item];
        if (configKey) {
          statusLineManager.toggle(configKey);
          const config = statusLineManager.getConfig();
          const enabled = config[configKey];
          output = `✓ ${item}: ${enabled ? 'enabled' : 'disabled'}`;
        } else {
          output = `✗ Unknown item: ${item}`;
        }
        break;
      }

      case 'format': {
        // Change format
        const format = args[1]?.toLowerCase();
        if (!format) {
          const current = statusLineManager.getConfig().format;
          output = `Current format: ${current}\n\n`;
          output += 'Available formats:\n';
          output += '  compact  - Minimal display (e.g., "opus 1,234t $0.0123")\n';
          output += '  default  - Standard display with labels\n';
          output += '  verbose  - Multi-line display with all details\n\n';
          output += 'Usage: /statusline format <compact|default|verbose>';
          break;
        }

        if (format === 'compact' || format === 'default' || format === 'verbose') {
          statusLineManager.setConfig({ format });
          output = `✓ Format set to: ${format}`;
        } else {
          output = '✗ Invalid format. Use: compact, default, or verbose';
        }
        break;
      }

      case 'reset': {
        // Reset to defaults
        statusLineManager.setConfig({
          showTokens: true,
          showCost: true,
          showModel: true,
          showContextFiles: true,
          showStatus: true,
          showGitBranch: false,
          showSessionDuration: false,
          showMemory: false,
          showCurrentFile: false,
          showTime: false,
          format: 'default',
        });
        output = '✓ Status line reset to defaults';
        break;
      }

      case 'list':
      default: {
        // List current configuration
        const options = statusLineManager.getAvailableOptions();

        output += '📊 Status Line Configuration\n\n';

        output += 'Format: ' + statusLineManager.getConfig().format + '\n\n';

        output += 'Visible Items:\n';
        for (const option of options) {
          if (option.key === 'format') continue;
          const status = option.value ? '✓' : '✗';
          output += `  ${status} ${option.key.replace('show', '').toLowerCase()}: ${option.description}\n`;
        }

        output += '\nCommands:\n';
        output += '  /statusline show <item>     - Show specific item\n';
        output += '  /statusline hide <item>     - Hide specific item\n';
        output += '  /statusline toggle <item>   - Toggle specific item\n';
        output += '  /statusline format <type>   - Change format (compact/default/verbose)\n';
        output += '  /statusline reset           - Reset to defaults\n';
        output += '  /statusline list            - Show this configuration\n';

        output += '\nPreview:\n';
        const preview = await statusLineManager.getFormattedString();
        output += preview;
        break;
      }
    }

    context.addMessage({
      role: 'system',
      content: output,
    });

    return { success: true, clearInput: true };
  },
};
