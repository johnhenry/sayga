/**
 * /load command - Load a saved conversation
 */

import type { SlashCommand, CommandContext, CommandResult } from '../types.js';

export const loadCommand: SlashCommand = {
  name: 'load',
  description: 'Load a saved conversation',
  usage: '/load [session-id]',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    const sessionManager = (context as any).sessionManager;

    if (!sessionManager) {
      return {
        success: false,
        error: 'Session manager not available',
      };
    }

    // If no session ID provided, list available sessions
    if (args.length === 0) {
      try {
        const sessions = await sessionManager.listSessions();

        if (sessions.length === 0) {
          context.addMessage({
            role: 'system',
            content: 'No saved sessions found.',
          });
          return {
            success: true,
            clearInput: true,
          };
        }

        const sessionList = sessions.map((session, index) => {
          const name = session.name || session.id;
          const date = session.modified.toLocaleDateString();
          const time = session.modified.toLocaleTimeString();
          return `${index + 1}. ${name} (${session.messageCount} messages) - ${date} ${time}\n   ID: ${session.id}`;
        });

        context.addMessage({
          role: 'system',
          content: `Available Sessions:\n\n${sessionList.join('\n\n')}\n\nUse /load <session-id> to load a session.`,
        });

        return {
          success: true,
          clearInput: true,
        };
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Failed to list sessions',
        };
      }
    }

    // Load specified session
    const sessionId = args[0]!;

    try {
      const session = await sessionManager.loadSession(sessionId);

      // Replace current messages with loaded session
      context.setMessages(session.messages);

      context.addMessage({
        role: 'system',
        content: `Loaded session: ${session.name || session.id}\n${session.messages.length} messages restored.`,
      });

      return {
        success: true,
        clearInput: true,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to load session',
      };
    }
  },
};
