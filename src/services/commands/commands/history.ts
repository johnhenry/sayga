/**
 * /history command - Show command history
 */

import type { SlashCommand, CommandContext, CommandResult } from '../types.js';

export const historyCommand: SlashCommand = {
  name: 'history',
  description: 'Show command history',
  usage: '/history [count]',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    const commandHistory = (context as any).commandHistory;

    if (!commandHistory) {
      return {
        success: false,
        error: 'Command history not available',
      };
    }

    const count = args[0] ? parseInt(args[0], 10) : 20;

    if (isNaN(count) || count < 1) {
      return {
        success: false,
        error: 'Invalid count. Usage: /history [count]',
      };
    }

    const history = commandHistory.getHistory();

    if (history.length === 0) {
      context.addMessage({
        role: 'system',
        content: 'No command history.',
      });
      return { success: true, clearInput: true };
    }

    const recent = history.slice(-count).reverse();
    const historyList = recent.map((cmd, index) => {
      const num = history.length - index;
      return `${num}. ${cmd}`;
    });

    context.addMessage({
      role: 'system',
      content: `Recent Command History:\n\n${historyList.join('\n')}\n\nTotal: ${history.length} commands`,
    });

    return { success: true, clearInput: true };
  },
};
