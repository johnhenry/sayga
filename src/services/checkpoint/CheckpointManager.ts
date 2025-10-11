/**
 * Checkpoint management - Save and restore conversation states
 */

import { existsSync, mkdirSync, writeFileSync, readFileSync, readdirSync, unlinkSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

export interface CheckpointData {
  id: string;
  name: string;
  timestamp: number;
  messages: Array<{ role: string; content: any }>;
  contextFiles: Array<{ path: string; content: string; tokens: number }>;
  sessionInfo: {
    model: string;
    cwd: string;
    totalTokens: number;
    totalCost: number;
  };
  metadata?: Record<string, any>;
}

export interface CheckpointListItem {
  id: string;
  name: string;
  timestamp: number;
  messageCount: number;
  fileCount: number;
  size: number; // File size in bytes
  model: string;
}

export class CheckpointManager {
  private checkpointsDir: string;

  constructor(checkpointsDir?: string) {
    this.checkpointsDir = checkpointsDir || join(homedir(), '.claude', 'checkpoints');
    this.ensureCheckpointsDir();
  }

  /**
   * Ensure checkpoints directory exists
   */
  private ensureCheckpointsDir(): void {
    if (!existsSync(this.checkpointsDir)) {
      mkdirSync(this.checkpointsDir, { recursive: true });
    }
  }

  /**
   * Generate checkpoint ID from timestamp
   */
  private generateId(): string {
    return `checkpoint_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }

  /**
   * Get checkpoint file path
   */
  private getCheckpointPath(id: string): string {
    return join(this.checkpointsDir, `${id}.json`);
  }

  /**
   * Create a new checkpoint
   */
  create(
    name: string,
    messages: Array<{ role: string; content: any }>,
    contextFiles: Array<{ path: string; content: string; tokens: number }>,
    sessionInfo: {
      model: string;
      cwd: string;
      totalTokens: number;
      totalCost: number;
    },
    metadata?: Record<string, any>
  ): CheckpointData {
    const id = this.generateId();
    const timestamp = Date.now();

    const checkpoint: CheckpointData = {
      id,
      name,
      timestamp,
      messages,
      contextFiles,
      sessionInfo,
      metadata,
    };

    try {
      const filePath = this.getCheckpointPath(id);
      writeFileSync(filePath, JSON.stringify(checkpoint, null, 2), 'utf-8');
      return checkpoint;
    } catch (error) {
      throw new Error(`Failed to create checkpoint: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Load a checkpoint by ID
   */
  load(id: string): CheckpointData | null {
    try {
      const filePath = this.getCheckpointPath(id);
      if (!existsSync(filePath)) {
        return null;
      }

      const data = readFileSync(filePath, 'utf-8');
      return JSON.parse(data) as CheckpointData;
    } catch (error) {
      console.error('[CheckpointManager] Failed to load checkpoint:', error);
      return null;
    }
  }

  /**
   * Delete a checkpoint by ID
   */
  delete(id: string): boolean {
    try {
      const filePath = this.getCheckpointPath(id);
      if (!existsSync(filePath)) {
        return false;
      }

      unlinkSync(filePath);
      return true;
    } catch (error) {
      console.error('[CheckpointManager] Failed to delete checkpoint:', error);
      return false;
    }
  }

  /**
   * List all checkpoints
   */
  list(): CheckpointListItem[] {
    try {
      const files = readdirSync(this.checkpointsDir);
      const checkpoints: CheckpointListItem[] = [];

      for (const file of files) {
        if (!file.endsWith('.json')) continue;

        const filePath = join(this.checkpointsDir, file);
        try {
          const data = readFileSync(filePath, 'utf-8');
          const checkpoint = JSON.parse(data) as CheckpointData;
          const stats = statSync(filePath);

          checkpoints.push({
            id: checkpoint.id,
            name: checkpoint.name,
            timestamp: checkpoint.timestamp,
            messageCount: checkpoint.messages.length,
            fileCount: checkpoint.contextFiles.length,
            size: stats.size,
            model: checkpoint.sessionInfo.model,
          });
        } catch {
          // Skip invalid checkpoint files
          continue;
        }
      }

      // Sort by timestamp (newest first)
      return checkpoints.sort((a, b) => b.timestamp - a.timestamp);
    } catch (error) {
      console.error('[CheckpointManager] Failed to list checkpoints:', error);
      return [];
    }
  }

  /**
   * Search checkpoints by name
   */
  search(query: string): CheckpointListItem[] {
    const allCheckpoints = this.list();
    const lowerQuery = query.toLowerCase();

    return allCheckpoints.filter((cp) => cp.name.toLowerCase().includes(lowerQuery));
  }

  /**
   * Get checkpoint count
   */
  count(): number {
    return this.list().length;
  }

  /**
   * Clear all checkpoints
   */
  clearAll(): number {
    const checkpoints = this.list();
    let deleted = 0;

    for (const checkpoint of checkpoints) {
      if (this.delete(checkpoint.id)) {
        deleted++;
      }
    }

    return deleted;
  }

  /**
   * Get checkpoint by name (returns most recent if multiple match)
   */
  getByName(name: string): CheckpointData | null {
    const checkpoints = this.search(name);
    if (checkpoints.length === 0) {
      return null;
    }

    // Load the most recent checkpoint with matching name
    return this.load(checkpoints[0].id);
  }

  /**
   * Export checkpoint to file
   */
  export(id: string, targetPath: string): boolean {
    try {
      const checkpoint = this.load(id);
      if (!checkpoint) {
        return false;
      }

      writeFileSync(targetPath, JSON.stringify(checkpoint, null, 2), 'utf-8');
      return true;
    } catch (error) {
      console.error('[CheckpointManager] Failed to export checkpoint:', error);
      return false;
    }
  }

  /**
   * Import checkpoint from file
   */
  import(sourcePath: string): CheckpointData | null {
    try {
      if (!existsSync(sourcePath)) {
        return null;
      }

      const data = readFileSync(sourcePath, 'utf-8');
      const checkpoint = JSON.parse(data) as CheckpointData;

      // Generate new ID to avoid conflicts
      checkpoint.id = this.generateId();
      checkpoint.timestamp = Date.now();

      const filePath = this.getCheckpointPath(checkpoint.id);
      writeFileSync(filePath, JSON.stringify(checkpoint, null, 2), 'utf-8');

      return checkpoint;
    } catch (error) {
      console.error('[CheckpointManager] Failed to import checkpoint:', error);
      return null;
    }
  }

  /**
   * Prune old checkpoints (keep only N most recent)
   */
  prune(keepCount: number): number {
    const checkpoints = this.list();

    if (checkpoints.length <= keepCount) {
      return 0;
    }

    const toDelete = checkpoints.slice(keepCount);
    let deleted = 0;

    for (const checkpoint of toDelete) {
      if (this.delete(checkpoint.id)) {
        deleted++;
      }
    }

    return deleted;
  }

  /**
   * Format checkpoint list for display
   */
  formatList(): string {
    const checkpoints = this.list();

    if (checkpoints.length === 0) {
      return 'No checkpoints found.\n\nCreate a checkpoint with: /checkpoint save <name>';
    }

    const lines: string[] = [];
    lines.push('📍 Saved Checkpoints:\n');

    for (const cp of checkpoints) {
      const date = new Date(cp.timestamp).toLocaleString();
      const sizeMB = (cp.size / 1024).toFixed(1);

      lines.push(`  ${cp.name}`);
      lines.push(`    ID: ${cp.id}`);
      lines.push(`    Date: ${date}`);
      lines.push(`    Messages: ${cp.messageCount} | Files: ${cp.fileCount} | Size: ${sizeMB} KB`);
      lines.push('');
    }

    lines.push(`Total: ${checkpoints.length} checkpoint${checkpoints.length === 1 ? '' : 's'}`);

    return lines.join('\n');
  }

  /**
   * Format single checkpoint details
   */
  formatDetails(id: string): string | null {
    const checkpoint = this.load(id);
    if (!checkpoint) {
      return null;
    }

    const lines: string[] = [];
    lines.push('📍 Checkpoint Details:\n');
    lines.push(`Name: ${checkpoint.name}`);
    lines.push(`ID: ${checkpoint.id}`);
    lines.push(`Created: ${new Date(checkpoint.timestamp).toLocaleString()}`);
    lines.push(`Model: ${checkpoint.sessionInfo.model}`);
    lines.push(`Working Directory: ${checkpoint.sessionInfo.cwd}`);
    lines.push('');
    lines.push(`Messages: ${checkpoint.messages.length}`);
    lines.push(`Context Files: ${checkpoint.contextFiles.length}`);
    if (checkpoint.contextFiles.length > 0) {
      lines.push('\nContext Files:');
      for (const file of checkpoint.contextFiles) {
        lines.push(`  - ${file.path} (${file.tokens} tokens)`);
      }
    }
    lines.push('');
    lines.push(`Total Tokens: ${checkpoint.sessionInfo.totalTokens.toLocaleString()}`);
    lines.push(`Estimated Cost: $${checkpoint.sessionInfo.totalCost.toFixed(4)}`);

    return lines.join('\n');
  }

  /**
   * Get checkpoints directory path
   */
  getCheckpointsDir(): string {
    return this.checkpointsDir;
  }
}
