/**
 * Session management for saving/loading conversations
 */

import { readFile, writeFile, readdir, mkdir, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { homedir } from 'node:os';

export interface SessionData {
  id: string;
  name?: string;
  created: Date;
  modified: Date;
  messages: Array<{ role: string; content: string }>;
  metadata?: Record<string, any>;
}

export interface SessionInfo {
  id: string;
  name?: string;
  created: Date;
  modified: Date;
  messageCount: number;
}

export class SessionManager {
  private sessionsDir: string;

  constructor(baseDir?: string) {
    this.sessionsDir = baseDir || join(homedir(), '.sayga', 'sessions');
  }

  /**
   * Ensure sessions directory exists
   */
  private async ensureDir(): Promise<void> {
    await mkdir(this.sessionsDir, { recursive: true });
  }

  /**
   * Generate session ID
   */
  private generateId(): string {
    return `session-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  }

  /**
   * Get session file path
   */
  private getSessionPath(sessionId: string): string {
    return join(this.sessionsDir, `${sessionId}.json`);
  }

  /**
   * Save current conversation
   */
  async saveSession(
    messages: Array<{ role: string; content: string }>,
    sessionId?: string,
    name?: string
  ): Promise<string> {
    await this.ensureDir();

    const id = sessionId || this.generateId();
    const now = new Date();

    const sessionData: SessionData = {
      id,
      name,
      created: sessionId ? (await this.loadSession(sessionId)).created : now,
      modified: now,
      messages,
      metadata: {
        version: '1.0.0',
        messageCount: messages.length,
      },
    };

    const filePath = this.getSessionPath(id);
    await writeFile(filePath, JSON.stringify(sessionData, null, 2), 'utf-8');

    return id;
  }

  /**
   * Load a conversation session
   */
  async loadSession(sessionId: string): Promise<SessionData> {
    const filePath = this.getSessionPath(sessionId);

    try {
      const content = await readFile(filePath, 'utf-8');
      const data = JSON.parse(content) as SessionData;

      // Convert date strings back to Date objects
      data.created = new Date(data.created);
      data.modified = new Date(data.modified);

      return data;
    } catch (error) {
      throw new Error(
        `Failed to load session ${sessionId}: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * List all available sessions
   */
  async listSessions(): Promise<SessionInfo[]> {
    try {
      await this.ensureDir();

      const files = await readdir(this.sessionsDir);
      const sessions: SessionInfo[] = [];

      for (const file of files) {
        if (!file.endsWith('.json')) continue;

        try {
          const filePath = join(this.sessionsDir, file);
          const stats = await stat(filePath);
          const content = await readFile(filePath, 'utf-8');
          const data = JSON.parse(content) as SessionData;

          sessions.push({
            id: data.id,
            name: data.name,
            created: new Date(data.created),
            modified: new Date(data.modified),
            messageCount: data.messages.length,
          });
        } catch {
          // Skip invalid session files
        }
      }

      // Sort by modified date (newest first)
      return sessions.sort((a, b) => b.modified.getTime() - a.modified.getTime());
    } catch (error) {
      throw new Error(`Failed to list sessions: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Delete a session
   */
  async deleteSession(sessionId: string): Promise<void> {
    const filePath = this.getSessionPath(sessionId);

    try {
      const { unlink } = await import('node:fs/promises');
      await unlink(filePath);
    } catch (error) {
      throw new Error(
        `Failed to delete session ${sessionId}: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * Export session to various formats
   */
  async exportSession(
    sessionId: string,
    format: 'json' | 'markdown' | 'text',
    outputPath: string
  ): Promise<void> {
    const session = await this.loadSession(sessionId);
    let content: string;

    switch (format) {
      case 'json':
        content = JSON.stringify(session, null, 2);
        break;

      case 'markdown':
        content = this.toMarkdown(session);
        break;

      case 'text':
        content = this.toText(session);
        break;

      default:
        throw new Error(`Unsupported export format: ${format}`);
    }

    await writeFile(resolve(outputPath), content, 'utf-8');
  }

  /**
   * Convert session to Markdown format
   */
  private toMarkdown(session: SessionData): string {
    const lines: string[] = [];

    lines.push(`# ${session.name || session.id}`);
    lines.push('');
    lines.push(`**Created:** ${session.created.toLocaleString()}`);
    lines.push(`**Modified:** ${session.modified.toLocaleString()}`);
    lines.push(`**Messages:** ${session.messages.length}`);
    lines.push('');
    lines.push('---');
    lines.push('');

    for (const message of session.messages) {
      const role = message.role.charAt(0).toUpperCase() + message.role.slice(1);
      lines.push(`## ${role}`);
      lines.push('');
      lines.push(message.content);
      lines.push('');
    }

    return lines.join('\n');
  }

  /**
   * Convert session to plain text format
   */
  private toText(session: SessionData): string {
    const lines: string[] = [];

    lines.push(`Session: ${session.name || session.id}`);
    lines.push(`Created: ${session.created.toLocaleString()}`);
    lines.push(`Modified: ${session.modified.toLocaleString()}`);
    lines.push(`Messages: ${session.messages.length}`);
    lines.push('');
    lines.push('='.repeat(80));
    lines.push('');

    for (const message of session.messages) {
      const role = message.role.toUpperCase();
      lines.push(`[${role}]`);
      lines.push(message.content);
      lines.push('');
      lines.push('-'.repeat(80));
      lines.push('');
    }

    return lines.join('\n');
  }

  /**
   * Search sessions by name or content
   */
  async searchSessions(query: string): Promise<SessionInfo[]> {
    const allSessions = await this.listSessions();
    const lowerQuery = query.toLowerCase();

    return allSessions.filter((session) => {
      // Search in name
      if (session.name?.toLowerCase().includes(lowerQuery)) {
        return true;
      }

      // Could also search in message content, but that's more expensive
      // For now, just search names
      return false;
    });
  }

  /**
   * Get sessions directory path
   */
  getSessionsDirectory(): string {
    return this.sessionsDir;
  }

  /**
   * Fork a session (create a new session from an existing one)
   */
  async forkSession(sourceSessionId: string, name?: string): Promise<string> {
    const sourceSession = await this.loadSession(sourceSessionId);

    // Create new session ID
    const newId = this.generateId();
    const now = new Date();

    // Create forked session with same messages but new ID and metadata
    const forkedSession: SessionData = {
      id: newId,
      name: name || `Fork of ${sourceSession.name || sourceSessionId}`,
      created: now,
      modified: now,
      messages: [...sourceSession.messages], // Copy messages
      metadata: {
        version: '1.0.0',
        messageCount: sourceSession.messages.length,
        forkedFrom: sourceSessionId,
        forkedAt: now.toISOString(),
      },
    };

    const filePath = this.getSessionPath(newId);
    await writeFile(filePath, JSON.stringify(forkedSession, null, 2), 'utf-8');

    return newId;
  }

  /**
   * Resume session (get most recent session or specific session)
   */
  async resumeSession(sessionId?: string): Promise<SessionData> {
    if (sessionId) {
      // Resume specific session
      return this.loadSession(sessionId);
    }

    // Get most recent session
    const sessions = await this.listSessions();
    if (sessions.length === 0) {
      throw new Error('No sessions available to resume');
    }

    // Sessions are already sorted by modified date (newest first)
    return this.loadSession(sessions[0].id);
  }

  /**
   * Smart resume: Find best session to resume based on context
   */
  async smartResume(options: {
    namePattern?: string;
    minMessages?: number;
    maxAge?: number; // Max age in days
    excludeIds?: string[];
  } = {}): Promise<SessionData | null> {
    const sessions = await this.listSessions();

    // Filter sessions based on criteria
    let candidates = sessions;

    // Filter by name pattern
    if (options.namePattern) {
      const pattern = new RegExp(options.namePattern, 'i');
      candidates = candidates.filter((s) => s.name && pattern.test(s.name));
    }

    // Filter by minimum messages
    if (options.minMessages) {
      candidates = candidates.filter((s) => s.messageCount >= options.minMessages);
    }

    // Filter by max age
    if (options.maxAge) {
      const maxAgeMs = options.maxAge * 24 * 60 * 60 * 1000;
      const cutoffDate = new Date(Date.now() - maxAgeMs);
      candidates = candidates.filter((s) => s.modified > cutoffDate);
    }

    // Exclude specific IDs
    if (options.excludeIds && options.excludeIds.length > 0) {
      candidates = candidates.filter((s) => !options.excludeIds!.includes(s.id));
    }

    // Return most recent matching session
    if (candidates.length === 0) {
      return null;
    }

    return this.loadSession(candidates[0].id);
  }

  /**
   * Get session statistics
   */
  async getStatistics(): Promise<{
    totalSessions: number;
    totalMessages: number;
    oldestSession: Date | null;
    newestSession: Date | null;
    averageMessages: number;
  }> {
    const sessions = await this.listSessions();

    if (sessions.length === 0) {
      return {
        totalSessions: 0,
        totalMessages: 0,
        oldestSession: null,
        newestSession: null,
        averageMessages: 0,
      };
    }

    const totalMessages = sessions.reduce((sum, s) => sum + s.messageCount, 0);
    const sorted = [...sessions].sort((a, b) => a.created.getTime() - b.created.getTime());

    return {
      totalSessions: sessions.length,
      totalMessages,
      oldestSession: sorted[0].created,
      newestSession: sorted[sorted.length - 1].created,
      averageMessages: Math.round(totalMessages / sessions.length),
    };
  }

  /**
   * Clean up old sessions
   */
  async cleanup(options: {
    maxAge?: number; // Days
    maxSessions?: number; // Keep only N most recent
    minMessages?: number; // Delete sessions with fewer than N messages
  } = {}): Promise<number> {
    const sessions = await this.listSessions();
    let toDelete: string[] = [];

    // Delete by age
    if (options.maxAge) {
      const maxAgeMs = options.maxAge * 24 * 60 * 60 * 1000;
      const cutoffDate = new Date(Date.now() - maxAgeMs);
      toDelete.push(...sessions.filter((s) => s.modified < cutoffDate).map((s) => s.id));
    }

    // Keep only N most recent
    if (options.maxSessions && sessions.length > options.maxSessions) {
      const excess = sessions.slice(options.maxSessions);
      toDelete.push(...excess.map((s) => s.id));
    }

    // Delete sessions with too few messages
    if (options.minMessages) {
      toDelete.push(...sessions.filter((s) => s.messageCount < options.minMessages).map((s) => s.id));
    }

    // Remove duplicates
    toDelete = Array.from(new Set(toDelete));

    // Delete sessions
    for (const id of toDelete) {
      try {
        await this.deleteSession(id);
      } catch {
        // Ignore errors, session might already be deleted
      }
    }

    return toDelete.length;
  }
}
