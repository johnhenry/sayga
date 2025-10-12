/**
 * File History Manager
 *
 * Implements snapshot-based file tracking with versioning.
 * Based on claude-code-architecture.md section on File History System.
 *
 * Storage: ~/.claude/file-history/<session-id>/<hash>@v<version>
 */

import { createHash } from 'crypto';
import { join, relative, resolve, isAbsolute } from 'path';
import fs from 'graceful-fs';
import { promisify } from 'util';

const mkdir = promisify(fs.mkdir);
const writeFile = promisify(fs.writeFile);
const readFile = promisify(fs.readFile);
const stat = promisify(fs.stat);
const copyFile = promisify(fs.copyFile);
const rm = promisify(fs.rm);

export interface BackupMetadata {
  backupFileName: string | null; // null if file was deleted
  version: number;
  backupTime: Date;
}

export interface Snapshot {
  messageId: string;
  trackedFileBackups: Record<string, BackupMetadata>;
  timestamp: Date;
}

export interface FileHistoryState {
  snapshots: Snapshot[];
  trackedFiles: Set<string>; // Relative paths
}

export class FileHistoryManager {
  private state: FileHistoryState;
  private sessionId: string;
  private historyDir: string;
  private workingDir: string;
  private enabled: boolean;

  constructor(sessionId: string, workingDir: string = process.cwd()) {
    this.sessionId = sessionId;
    this.workingDir = workingDir;
    this.historyDir = join(
      process.env.HOME || process.env.USERPROFILE || '/tmp',
      '.claude',
      'file-history',
      sessionId
    );
    this.enabled = process.env.CLAUDE_CODE_DISABLE_FILE_CHECKPOINTING !== 'true';
    this.state = {
      snapshots: [],
      trackedFiles: new Set()
    };
  }

  /**
   * Initialize the file history system
   */
  async initialize(): Promise<void> {
    if (!this.enabled) {
      return;
    }

    try {
      await mkdir(this.historyDir, { recursive: true });
    } catch (error) {
      console.error('FileHistory: Failed to create history directory:', error);
      this.enabled = false;
    }
  }

  /**
   * Convert absolute path to relative path
   */
  private toRelativePath(absolutePath: string): string {
    if (!isAbsolute(absolutePath)) {
      return absolutePath;
    }
    return relative(this.workingDir, absolutePath);
  }

  /**
   * Convert relative path to absolute path
   */
  private toAbsolutePath(relativePath: string): string {
    if (isAbsolute(relativePath)) {
      return relativePath;
    }
    return resolve(this.workingDir, relativePath);
  }

  /**
   * Generate backup filename: <hash>@v<version>
   */
  private generateBackupFilename(filePath: string, version: number): string {
    const hash = createHash('sha256')
      .update(filePath)
      .digest('hex')
      .substring(0, 16); // Use first 16 chars of hash
    return `${hash}@v${version}`;
  }

  /**
   * Create a backup of a file
   */
  private async createBackup(
    filePath: string | null,
    version: number
  ): Promise<BackupMetadata> {
    if (filePath === null) {
      // File was deleted
      return {
        backupFileName: null,
        version,
        backupTime: new Date()
      };
    }

    const backupFileName = this.generateBackupFilename(filePath, version);
    const backupPath = join(this.historyDir, backupFileName);

    try {
      await copyFile(filePath, backupPath);
      return {
        backupFileName,
        version,
        backupTime: new Date()
      };
    } catch (error) {
      throw new Error(`Failed to create backup for ${filePath}: ${error}`);
    }
  }

  /**
   * Check if file has changed since last backup
   */
  private async hasFileChanged(
    filePath: string,
    backupFileName: string
  ): Promise<boolean> {
    try {
      const currentStats = await stat(filePath);
      const backupPath = join(this.historyDir, backupFileName);
      const backupStats = await stat(backupPath);

      // Quick check: different sizes
      if (currentStats.size !== backupStats.size) {
        return true;
      }

      // Deep check: compare content
      const currentContent = await readFile(filePath);
      const backupContent = await readFile(backupPath);
      return !currentContent.equals(backupContent);
    } catch (error) {
      return true; // Assume changed if we can't read
    }
  }

  /**
   * Track a file edit in the current snapshot
   */
  async trackEdit(filePath: string): Promise<void> {
    if (!this.enabled || this.state.snapshots.length === 0) {
      return;
    }

    const relativePath = this.toRelativePath(filePath);
    const currentSnapshot = this.state.snapshots[this.state.snapshots.length - 1];

    // Check if already tracked in this snapshot
    if (currentSnapshot.trackedFileBackups[relativePath]) {
      return;
    }

    // Add to tracked files
    this.state.trackedFiles.add(relativePath);

    // Check if file exists
    const absolutePath = this.toAbsolutePath(relativePath);
    const fileExists = fs.existsSync(absolutePath);

    // Create backup
    const backup = await this.createBackup(fileExists ? absolutePath : null, 1);

    // Update snapshot
    currentSnapshot.trackedFileBackups[relativePath] = backup;
  }

  /**
   * Create a new snapshot
   */
  async createSnapshot(messageId: string): Promise<void> {
    if (!this.enabled) {
      return;
    }

    const trackedFileBackups: Record<string, BackupMetadata> = {};
    const previousSnapshot = this.state.snapshots[this.state.snapshots.length - 1];

    // Process all tracked files
    for (const relativePath of this.state.trackedFiles) {
      const absolutePath = this.toAbsolutePath(relativePath);

      if (fs.existsSync(absolutePath)) {
        const previousBackup = previousSnapshot?.trackedFileBackups[relativePath];

        // Check if file changed
        if (
          previousBackup &&
          previousBackup.backupFileName &&
          !(await this.hasFileChanged(absolutePath, previousBackup.backupFileName))
        ) {
          // No change, reuse previous backup
          trackedFileBackups[relativePath] = previousBackup;
          continue;
        }

        // File changed or new, create new backup
        const version = previousBackup ? previousBackup.version + 1 : 1;
        const backup = await this.createBackup(absolutePath, version);
        trackedFileBackups[relativePath] = backup;
      } else {
        // File was deleted
        const previousBackup = previousSnapshot?.trackedFileBackups[relativePath];
        const version = previousBackup ? previousBackup.version + 1 : 1;
        trackedFileBackups[relativePath] = {
          backupFileName: null,
          version,
          backupTime: new Date()
        };
      }
    }

    // Create snapshot
    const snapshot: Snapshot = {
      messageId,
      trackedFileBackups,
      timestamp: new Date()
    };

    this.state.snapshots.push(snapshot);
  }

  /**
   * Rewind to a specific snapshot
   */
  async rewindToSnapshot(messageId: string, dryRun: boolean = false): Promise<void> {
    if (!this.enabled) {
      throw new Error('File history is disabled');
    }

    // Find the snapshot
    const snapshotIndex = this.state.snapshots.findIndex(
      (s) => s.messageId === messageId
    );

    if (snapshotIndex === -1) {
      throw new Error(`Snapshot for message ${messageId} not found`);
    }

    const snapshot = this.state.snapshots[snapshotIndex];

    if (dryRun) {
      // Just return what would be done
      console.log(`Would rewind to snapshot ${messageId} (${snapshot.timestamp})`);
      return;
    }

    // Restore files from snapshot
    for (const [relativePath, backup] of Object.entries(snapshot.trackedFileBackups)) {
      const absolutePath = this.toAbsolutePath(relativePath);

      if (backup.backupFileName === null) {
        // File should be deleted
        if (fs.existsSync(absolutePath)) {
          await rm(absolutePath);
        }
      } else {
        // Restore file from backup
        const backupPath = join(this.historyDir, backup.backupFileName);
        await copyFile(backupPath, absolutePath);
      }
    }

    // Remove snapshots after the target
    this.state.snapshots = this.state.snapshots.slice(0, snapshotIndex + 1);
  }

  /**
   * Restore file history from a previous session
   */
  async restoreFromSession(previousSessionId: string): Promise<void> {
    if (!this.enabled) {
      return;
    }

    const previousHistoryDir = join(
      process.env.HOME || process.env.USERPROFILE || '/tmp',
      '.claude',
      'file-history',
      previousSessionId
    );

    if (!fs.existsSync(previousHistoryDir)) {
      throw new Error(`Previous session ${previousSessionId} not found`);
    }

    // Copy all backups to current session
    const files = await promisify(fs.readdir)(previousHistoryDir);
    for (const file of files) {
      const sourcePath = join(previousHistoryDir, file);
      const destPath = join(this.historyDir, file);
      await copyFile(sourcePath, destPath);
    }
  }

  /**
   * Get current state
   */
  getState(): FileHistoryState {
    return {
      snapshots: [...this.state.snapshots],
      trackedFiles: new Set(this.state.trackedFiles)
    };
  }

  /**
   * Get statistics
   */
  getStats(): {
    totalSnapshots: number;
    trackedFiles: number;
    totalBackups: number;
  } {
    let totalBackups = 0;
    for (const snapshot of this.state.snapshots) {
      totalBackups += Object.keys(snapshot.trackedFileBackups).length;
    }

    return {
      totalSnapshots: this.state.snapshots.length,
      trackedFiles: this.state.trackedFiles.size,
      totalBackups
    };
  }

  /**
   * Cleanup old sessions (keep last N days)
   */
  static async cleanupOldSessions(daysToKeep: number = 30): Promise<number> {
    const baseDir = join(
      process.env.HOME || process.env.USERPROFILE || '/tmp',
      '.claude',
      'file-history'
    );

    if (!fs.existsSync(baseDir)) {
      return 0;
    }

    const cutoffTime = Date.now() - daysToKeep * 24 * 60 * 60 * 1000;
    const sessions = await promisify(fs.readdir)(baseDir);
    let cleaned = 0;

    for (const session of sessions) {
      const sessionPath = join(baseDir, session);
      const stats = await stat(sessionPath);

      if (stats.mtimeMs < cutoffTime) {
        await rm(sessionPath, { recursive: true, force: true });
        cleaned++;
      }
    }

    return cleaned;
  }

  /**
   * Get the session ID
   */
  getSessionId(): string {
    return this.sessionId;
  }

  /**
   * Get the history directory path
   */
  getHistoryDir(): string {
    return this.historyDir;
  }
}
