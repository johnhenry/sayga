import { appendFile, readFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { HistoryEntry } from '../../types/config.js';
import { CLAUDE_CODE_CONFIG_DIR } from '../../config/defaults.js';

const HISTORY_FILE = join(CLAUDE_CODE_CONFIG_DIR, 'history.jsonl');

export class HistoryManager {
  /**
   * Save a history entry
   */
  async save(entry: HistoryEntry): Promise<void> {
    await mkdir(CLAUDE_CODE_CONFIG_DIR, { recursive: true });
    const line = JSON.stringify(entry) + '\n';
    await appendFile(HISTORY_FILE, line, 'utf-8');
  }

  /**
   * Load all history entries
   */
  async loadAll(): Promise<HistoryEntry[]> {
    try {
      const content = await readFile(HISTORY_FILE, 'utf-8');
      return content
        .split('\n')
        .filter((line) => line.trim())
        .map((line) => JSON.parse(line));
    } catch {
      return [];
    }
  }

  /**
   * Get recent entries
   */
  async getRecent(limit: number = 10): Promise<HistoryEntry[]> {
    const all = await this.loadAll();
    return all.slice(-limit);
  }
}
