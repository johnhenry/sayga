/**
 * /review command - Request code review (placeholder)
 */

import type { SlashCommand, CommandContext, CommandResult } from '../types.js';

export const reviewCommand: SlashCommand = {
  name: 'review',
  aliases: ['code-review'],
  description: 'Request code review for recent changes',
  usage: '/review [file-path]',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    const filePath = args[0];

    let output = `🔍 Code Review\n\n`;

    if (filePath) {
      output += `Requesting review for: ${filePath}\n\n`;
    }

    output += `ℹ️  Automated code review is under development.\n\n`;
    output += `For now, you can ask Claude directly:\n`;
    output += `  "Please review the code in ${filePath || 'my recent changes'}"\n`;
    output += `  "Check for bugs, security issues, and best practices"\n`;
    output += `  "Suggest improvements and refactoring opportunities"\n\n`;
    output += `Planned features:\n`;
    output += `  • Automatic review of modified files\n`;
    output += `  • Security vulnerability scanning\n`;
    output += `  • Best practices checking\n`;
    output += `  • Performance analysis\n`;
    output += `  • Code style consistency\n`;
    output += `  • Test coverage suggestions\n`;

    context.addMessage({
      role: 'system',
      content: output,
    });

    return { success: true, clearInput: true };
  },
};
