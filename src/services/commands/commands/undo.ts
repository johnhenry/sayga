/**
 * /undo command - Undo last message(s)
 */

import type { SlashCommand, CommandContext, CommandResult } from '../types.js';

export const undoCommand: SlashCommand = {
  name: 'undo',
  description: 'Remove last message(s) from conversation',
  usage: '/undo [count]',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    const count = args[0] ? parseInt(args[0], 10) : 1;

    if (isNaN(count) || count < 1) {
      return {
        success: false,
        error: 'Invalid count. Usage: /undo [count]',
      };
    }

    if (context.messages.length === 0) {
      return {
        success: false,
        error: 'No messages to undo',
      };
    }

    const toRemove = Math.min(count, context.messages.length);
    const messages = context.messages.slice(0, -toRemove);

    context.setMessages(messages);

    const plural = toRemove > 1 ? 's' : '';
    context.addMessage({
      role: 'system',
      content: `Removed last ${toRemove} message${plural} from conversation.`,
    });

    return {
      success: true,
      clearInput: true,
    };
  },
};
