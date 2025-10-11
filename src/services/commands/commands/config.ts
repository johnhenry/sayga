/**
 * /config command - Open configuration settings
 */

import type { SlashCommand, CommandContext, CommandResult } from '../types.js';
import { join } from 'node:path';
import { homedir } from 'node:os';

export const configCommand: SlashCommand = {
  name: 'config',
  aliases: ['settings-file', 'conf'],
  description: 'Show configuration file locations and settings',
  usage: '/config',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    const configDir = join(homedir(), '.claude');
    const settingsFile = join(configDir, 'settings.json');
    const permissionsFile = join(configDir, 'permissions.json');
    const hooksFile = join(configDir, 'hooks.json');

    let output = '⚙️  Configuration\n\n';

    output += `📁 Config Directory: ${configDir}\n\n`;

    output += `📄 Configuration Files:\n`;
    output += `   • Settings:     ${settingsFile}\n`;
    output += `   • Permissions:  ${permissionsFile}\n`;
    output += `   • Hooks:        ${hooksFile}\n`;
    output += `   • CLAUDE.md:    ~/.claude/CLAUDE.md\n\n`;

    output += `📝 Edit Configuration:\n`;
    output += `   code ${settingsFile}\n`;
    output += `   vim ${settingsFile}\n\n`;

    output += `🔧 Available Commands:\n`;
    output += `   /settings         - View/edit runtime settings\n`;
    output += `   /permissions list - View permissions\n`;
    output += `   /hooks list       - View hooks\n`;
    output += `   /memory global    - Edit global CLAUDE.md\n\n`;

    output += `💡 Settings:\n`;
    output += `   • API keys stored in environment or settings\n`;
    output += `   • Permissions control tool access\n`;
    output += `   • Hooks allow custom scripts on events\n`;
    output += `   • CLAUDE.md provides project context\n`;

    context.addMessage({
      role: 'system',
      content: output,
    });

    return { success: true, clearInput: true };
  },
};
