/**
 * /vim command - Enter vim mode (placeholder)
 */

import type { SlashCommand, CommandContext, CommandResult } from '../types.js';

export const vimCommand: SlashCommand = {
  name: 'vim',
  aliases: ['vi'],
  description: 'Enter vim mode (under development)',
  usage: '/vim',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    const output = `⌨️  Vim Mode\n\n` +
      `ℹ️  Vim mode is under development.\n\n` +
      `Planned features:\n` +
      `  • Vim keybindings for navigation\n` +
      `  • Modal editing (Normal/Insert/Visual)\n` +
      `  • Command mode (:w, :q, etc.)\n` +
      `  • Text objects and motions\n\n` +
      `For now, you can use basic keybindings:\n` +
      `  • Ctrl+A: Move to start of line\n` +
      `  • Ctrl+E: Move to end of line\n` +
      `  • Ctrl+K: Delete to end of line\n` +
      `  • Ctrl+U: Delete to start of line\n` +
      `  • Ctrl+W: Delete previous word\n` +
      `  • Up/Down: Navigate history\n`;

    context.addMessage({
      role: 'system',
      content: output,
    });

    return { success: true, clearInput: true };
  },
};
