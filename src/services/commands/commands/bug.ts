/**
 * /bug command - Report bugs or open issues
 */

import type { SlashCommand, CommandContext, CommandResult } from '../types.js';

export const bugCommand: SlashCommand = {
  name: 'bug',
  aliases: ['issue', 'report'],
  description: 'Report a bug or open GitHub issue',
  usage: '/bug [description]',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    const description = args.join(' ');

    let output = `🐛 Report a Bug\n\n`;

    if (description) {
      output += `Issue Description:\n"${description}"\n\n`;
    }

    output += `📝 How to Report:\n\n`;
    output += `1. Open GitHub Issues:\n`;
    output += `   https://github.com/anthropics/claude-code/issues\n\n`;

    output += `2. Include the following:\n`;
    output += `   • Clear description of the issue\n`;
    output += `   • Steps to reproduce\n`;
    output += `   • Expected vs actual behavior\n`;
    output += `   • Environment details:\n`;
    output += `     - Platform: ${process.platform}\n`;
    output += `     - Node.js: ${process.version}\n`;
    output += `     - Sayga version: (see package.json)\n\n`;

    output += `3. For this project (Sayga):\n`;
    output += `   • This is a decompiled/reimplemented version\n`;
    output += `   • Report Sayga-specific issues to the project maintainer\n`;
    output += `   • Report official Claude Code issues to Anthropic\n\n`;

    output += `💡 Tips:\n`;
    output += `   • Check existing issues first\n`;
    output += `   • Provide minimal reproduction case\n`;
    output += `   • Include error messages and logs\n`;
    output += `   • Be respectful and patient\n`;

    context.addMessage({
      role: 'system',
      content: output,
    });

    return { success: true, clearInput: true };
  },
};
