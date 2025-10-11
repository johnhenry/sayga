/**
 * /save command - Save current conversation
 */

import type { SlashCommand, CommandContext, CommandResult } from '../types.js';

export const saveCommand: SlashCommand = {
  name: 'save',
  description: 'Save current conversation',
  usage: '/save [name]',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    const sessionManager = (context as any).sessionManager;

    if (!sessionManager) {
      return {
        success: false,
        error: 'Session manager not available',
      };
    }

    const name = args.length > 0 ? args.join(' ') : undefined;

    try {
      const sessionId = await sessionManager.saveSession(context.messages, undefined, name);

      context.addMessage({
        role: 'system',
        content: `Conversation saved as: ${name || sessionId}\nSession ID: ${sessionId}`,
      });

      return {
        success: true,
        clearInput: true,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to save session',
      };
    }
  },
};
