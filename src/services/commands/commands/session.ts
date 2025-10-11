/**
 * /session command - Manage conversation sessions
 */

import type { SlashCommand, CommandContext, CommandResult } from '../types.js';
import { SessionManager } from '../../session/SessionManager.js';

export const sessionCommand: SlashCommand = {
  name: 'session',
  aliases: ['sessions', 'sess'],
  description: 'Manage conversation sessions',
  usage: '/session [list|save|load|delete|export|fork|resume|stats|clean]',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    const sessionManager = (context as any).sessionManager || new SessionManager();
    const action = args[0]?.toLowerCase() || 'list';

    try {
      switch (action) {
        case 'list':
          return await this.listSessions(sessionManager, context);

        case 'save':
          return await this.saveSession(sessionManager, context, args.slice(1));

        case 'load':
          return await this.loadSession(sessionManager, context, args[1]);

        case 'delete':
        case 'remove':
        case 'rm':
          return await this.deleteSession(sessionManager, context, args[1]);

        case 'export':
          return await this.exportSession(sessionManager, args.slice(1));

        case 'fork':
          return await this.forkSession(sessionManager, context, args.slice(1));

        case 'resume':
          return await this.resumeSession(sessionManager, context, args[1]);

        case 'stats':
        case 'statistics':
          return await this.showStats(sessionManager, context);

        case 'clean':
        case 'cleanup':
          return await this.cleanupSessions(sessionManager, context, args.slice(1));

        case 'search':
          return await this.searchSessions(sessionManager, context, args[1]);

        default:
          return {
            success: false,
            error: `Unknown action: ${action}\n\nAvailable actions: list, save, load, delete, export, fork, resume, stats, clean, search`,
          };
      }
    } catch (error) {
      return {
        success: false,
        error: `Session error: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  },

  /**
   * List all sessions
   */
  async listSessions(sessionManager: SessionManager, context: CommandContext): Promise<CommandResult> {
    const sessions = await sessionManager.listSessions();

    if (sessions.length === 0) {
      context.addMessage({
        role: 'system',
        content: '📝 No saved sessions found.\n\nUse /session save [name] to save current conversation.',
      });
      return { success: true, clearInput: true };
    }

    let output = `📝 Saved Sessions (${sessions.length})\n\n`;

    for (let i = 0; i < Math.min(sessions.length, 10); i++) {
      const session = sessions[i];
      const created = session.created.toLocaleDateString();
      const modified = session.modified.toLocaleDateString();
      output += `${i + 1}. ${session.name || session.id}\n`;
      output += `   Messages: ${session.messageCount}, Created: ${created}, Modified: ${modified}\n`;
      output += `   ID: ${session.id}\n\n`;
    }

    if (sessions.length > 10) {
      output += `... and ${sessions.length - 10} more sessions\n\n`;
    }

    output += `📁 Sessions directory: ${sessionManager.getSessionsDirectory()}\n\n`;
    output += `Usage:\n`;
    output += `  /session load <id>     - Load a session\n`;
    output += `  /session delete <id>   - Delete a session\n`;
    output += `  /session export <id>   - Export a session\n`;

    context.addMessage({
      role: 'system',
      content: output,
    });

    return { success: true, clearInput: true };
  },

  /**
   * Save current session
   */
  async saveSession(
    sessionManager: SessionManager,
    context: CommandContext,
    args: string[]
  ): Promise<CommandResult> {
    const name = args.join(' ') || undefined;
    const sessionId = await sessionManager.saveSession(context.messages, undefined, name);

    context.addMessage({
      role: 'system',
      content: `✅ Session saved!\n\nID: ${sessionId}\nName: ${name || 'Untitled'}\nMessages: ${context.messages.length}`,
    });

    return { success: true, clearInput: true };
  },

  /**
   * Load a session
   */
  async loadSession(
    sessionManager: SessionManager,
    context: CommandContext,
    sessionId: string
  ): Promise<CommandResult> {
    if (!sessionId) {
      return {
        success: false,
        error: 'Usage: /session load <session-id>',
      };
    }

    const session = await sessionManager.loadSession(sessionId);
    context.setMessages(session.messages);

    context.addMessage({
      role: 'system',
      content: `✅ Session loaded!\n\nID: ${session.id}\nName: ${session.name || 'Untitled'}\nMessages: ${session.messages.length}\nCreated: ${session.created.toLocaleString()}`,
    });

    return { success: true, clearInput: true };
  },

  /**
   * Delete a session
   */
  async deleteSession(
    sessionManager: SessionManager,
    context: CommandContext,
    sessionId: string
  ): Promise<CommandResult> {
    if (!sessionId) {
      return {
        success: false,
        error: 'Usage: /session delete <session-id>',
      };
    }

    await sessionManager.deleteSession(sessionId);

    context.addMessage({
      role: 'system',
      content: `✅ Session deleted: ${sessionId}`,
    });

    return { success: true, clearInput: true };
  },

  /**
   * Export a session
   */
  async exportSession(sessionManager: SessionManager, args: string[]): Promise<CommandResult> {
    const sessionId = args[0];
    const format = (args[1] || 'json') as 'json' | 'markdown' | 'text';
    const outputPath = args[2] || `./${sessionId}.${format === 'markdown' ? 'md' : format}`;

    if (!sessionId) {
      return {
        success: false,
        error: 'Usage: /session export <session-id> [format] [output-path]\nFormats: json, markdown, text',
      };
    }

    await sessionManager.exportSession(sessionId, format, outputPath);

    return {
      success: true,
      message: `✅ Session exported to: ${outputPath}`,
      clearInput: true,
    };
  },

  /**
   * Fork a session
   */
  async forkSession(
    sessionManager: SessionManager,
    context: CommandContext,
    args: string[]
  ): Promise<CommandResult> {
    const sourceId = args[0];
    const name = args.slice(1).join(' ') || undefined;

    if (!sourceId) {
      return {
        success: false,
        error: 'Usage: /session fork <session-id> [name]',
      };
    }

    const newId = await sessionManager.forkSession(sourceId, name);

    context.addMessage({
      role: 'system',
      content: `✅ Session forked!\n\nNew ID: ${newId}\nName: ${name || `Fork of ${sourceId}`}\n\nUse /session load ${newId} to switch to the forked session.`,
    });

    return { success: true, clearInput: true };
  },

  /**
   * Resume a session
   */
  async resumeSession(
    sessionManager: SessionManager,
    context: CommandContext,
    sessionId?: string
  ): Promise<CommandResult> {
    const session = await sessionManager.resumeSession(sessionId);
    context.setMessages(session.messages);

    context.addMessage({
      role: 'system',
      content: `✅ Session resumed!\n\nID: ${session.id}\nName: ${session.name || 'Untitled'}\nMessages: ${session.messages.length}\nLast modified: ${session.modified.toLocaleString()}`,
    });

    return { success: true, clearInput: true };
  },

  /**
   * Show session statistics
   */
  async showStats(sessionManager: SessionManager, context: CommandContext): Promise<CommandResult> {
    const stats = await sessionManager.getStatistics();

    let output = '📊 Session Statistics\n\n';
    output += `Total Sessions: ${stats.totalSessions}\n`;
    output += `Total Messages: ${stats.totalMessages.toLocaleString()}\n`;
    output += `Average Messages per Session: ${stats.averageMessages}\n`;

    if (stats.oldestSession && stats.newestSession) {
      output += `Oldest Session: ${stats.oldestSession.toLocaleDateString()}\n`;
      output += `Newest Session: ${stats.newestSession.toLocaleDateString()}\n`;
    }

    context.addMessage({
      role: 'system',
      content: output,
    });

    return { success: true, clearInput: true };
  },

  /**
   * Cleanup old sessions
   */
  async cleanupSessions(
    sessionManager: SessionManager,
    context: CommandContext,
    args: string[]
  ): Promise<CommandResult> {
    const maxAge = args[0] ? parseInt(args[0], 10) : 30; // Default: 30 days

    if (isNaN(maxAge) || maxAge < 1) {
      return {
        success: false,
        error: 'Usage: /session clean [max-age-days]\nExample: /session clean 30',
      };
    }

    const deleted = await sessionManager.cleanup({ maxAge });

    context.addMessage({
      role: 'system',
      content: `✅ Cleanup complete!\n\nDeleted ${deleted} session(s) older than ${maxAge} days.`,
    });

    return { success: true, clearInput: true };
  },

  /**
   * Search sessions
   */
  async searchSessions(
    sessionManager: SessionManager,
    context: CommandContext,
    query: string
  ): Promise<CommandResult> {
    if (!query) {
      return {
        success: false,
        error: 'Usage: /session search <query>',
      };
    }

    const results = await sessionManager.searchSessions(query);

    if (results.length === 0) {
      context.addMessage({
        role: 'system',
        content: `No sessions found matching: "${query}"`,
      });
      return { success: true, clearInput: true };
    }

    let output = `🔍 Search Results for "${query}"\n\n`;

    for (const session of results.slice(0, 10)) {
      output += `• ${session.name || session.id}\n`;
      output += `  ID: ${session.id}, Messages: ${session.messageCount}\n`;
      output += `  Modified: ${session.modified.toLocaleDateString()}\n\n`;
    }

    if (results.length > 10) {
      output += `... and ${results.length - 10} more results\n`;
    }

    context.addMessage({
      role: 'system',
      content: output,
    });

    return { success: true, clearInput: true };
  },
};
