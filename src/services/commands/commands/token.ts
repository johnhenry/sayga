/**
 * /token command - Show token usage statistics
 */

import type { SlashCommand, CommandContext, CommandResult } from '../types.js';

export const tokenCommand: SlashCommand = {
  name: 'token',
  aliases: ['tokens'],
  description: 'Show token usage and cost',
  usage: '/token',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    const contextManager = (context as any).contextManager;

    if (!contextManager) {
      return {
        success: false,
        error: 'Context manager not available',
      };
    }

    const stats = contextManager.formatStats(context.messages);

    context.addMessage({
      role: 'system',
      content: stats,
    });

    return {
      success: true,
      clearInput: true,
    };
  },
};
