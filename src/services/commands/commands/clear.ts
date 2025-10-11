/**
 * /clear command - Clear conversation history
 */

import type { SlashCommand, CommandContext, CommandResult } from '../types.js';

export const clearCommand: SlashCommand = {
  name: 'clear',
  description: 'Clear conversation history',
  usage: '/clear',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    // Clear all messages
    context.setMessages([]);

    // Add confirmation message
    context.addMessage({
      role: 'system',
      content: 'Conversation history cleared.',
    });

    return {
      success: true,
      clearInput: true,
    };
  },
};
