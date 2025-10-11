/**
 * /permissions command - View and manage permissions
 */

import type { SlashCommand, CommandContext, CommandResult } from '../types.js';
import { PermissionManager } from '../../permissions/PermissionManager.js';

export const permissionsCommand: SlashCommand = {
  name: 'permissions',
  aliases: ['perms', 'allow'],
  description: 'View and manage tool permissions',
  usage: '/permissions [list|mode <prompt|allow-all|deny-all>|clear]',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    const subcommand = args[0]?.toLowerCase() || 'list';
    const permissionManager = new PermissionManager({ mode: 'prompt' });

    try {
      switch (subcommand) {
        case 'list': {
          const rules = permissionManager.listRules();

          let output = '🔐 Permission Rules\n\n';

          output += `Mode: ${permissionManager.getMode()}\n\n`;

          if (rules.length === 0) {
            output += 'No permanent rules configured.\n\n';
            output += 'Permissions are prompted during tool use.\n';
          } else {
            output += 'Permanent Rules:\n';
            for (const rule of rules) {
              const actionIcon = rule.action === 'allow' ? '✅' : '❌';
              output += `  ${actionIcon} ${rule.tool}`;
              if (rule.pattern) {
                output += ` (${rule.pattern})`;
              }
              output += '\n';
            }
            output += `\nTotal: ${rules.length} rule${rules.length === 1 ? '' : 's'}\n`;
          }

          output += '\n💡 Usage:\n';
          output += '  /permissions mode <prompt|allow-all|deny-all>\n';
          output += '  /permissions clear\n';

          context.addMessage({
            role: 'system',
            content: output,
          });

          return { success: true, clearInput: true };
        }

        case 'mode': {
          const newMode = args[1]?.toLowerCase();

          if (!newMode || !['prompt', 'allow-all', 'deny-all'].includes(newMode)) {
            return {
              success: false,
              error: 'Usage: /permissions mode <prompt|allow-all|deny-all>',
            };
          }

          // Note: This sets mode in the manager instance, but doesn't persist
          // For full persistence, would need to update settings
          let output = `🔐 Permission Mode\n\n`;
          output += `Current: ${permissionManager.getMode()}\n`;
          output += `Requested: ${newMode}\n\n`;
          output += `⚠️  Note: Mode changes require restart to take effect.\n`;
          output += `   Set CLAUDE_PERMISSION_MODE=${newMode} in environment\n`;
          output += `   Or update ~/.claude/settings.json\n`;

          context.addMessage({
            role: 'system',
            content: output,
          });

          return { success: true, clearInput: true };
        }

        case 'clear': {
          permissionManager.clearRules();

          context.addMessage({
            role: 'system',
            content: '✅ All permission rules cleared',
          });

          return { success: true, clearInput: true };
        }

        default:
          return {
            success: false,
            error: `Unknown subcommand: ${subcommand}\nUsage: /permissions [list|mode <mode>|clear]`,
          };
      }
    } catch (error) {
      return {
        success: false,
        error: `Permission error: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  },
};
