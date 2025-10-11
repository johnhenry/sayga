/**
 * Git-Based Checkpoint Manager
 *
 * Implements checkpointing using shadow git repositories.
 * Based on claude-code-architecture.md Git-Based Checkpointing section.
 *
 * Features:
 * - Shadow repository per session
 * - 1-month retention policy
 * - 100+ default ignore patterns
 */

import { join } from 'path';
import { execa } from 'execa';
import fs from 'graceful-fs';
import { promisify } from 'util';

const mkdir = promisify(fs.mkdir);
const writeFile = promisify(fs.writeFile);
const stat = promisify(fs.stat);
const rm = promisify(fs.rm);
const readdir = promisify(fs.readdir);

export interface Checkpoint {
  id: string;
  label: string;
  commit: string;
  timestamp: Date;
}

export interface CheckpointingState {
  status: 'uninitialized' | 'initializing' | 'ready' | 'error';
  checkpoints: Record<string, Checkpoint>;
  shadowRepoPath?: string;
  saveError?: string;
  saving: boolean;
  autocheckpointEnabled: boolean;
}

/**
 * Default ignore patterns (100+ file types)
 * From claude-code-architecture.md line 357307
 */
export const DEFAULT_IGNORE_PATTERNS = [
  // Directories
  '.git/',
  '.parcel-cache/',
  '.pytest_cache/',
  '.nuxt/',
  '.sass-cache/',
  '.claude/',
  '__pycache__/',
  'node_modules/',
  'pycache/',

  // Media files
  '*.3gp',
  '*.avif',
  '*.gif',
  '*.png',
  '*.psd',
  '*.aac',
  '*.aiff',
  '*.asf',
  '*.avi',
  '*.bmp',
  '*.divx',
  '*.flac',
  '*.heic',
  '*.ico',
  '*.jpg',
  '*.jpeg',
  '*.m4a',
  '*.m4v',
  '*.mkv',
  '*.mov',
  '*.mp3',
  '*.mp4',
  '*.mpeg',
  '*.mpg',
  '*.ogg',
  '*.opus',
  '*.raw',
  '*.rm',
  '*.rmvb',
  '*.tiff',
  '*.tif',
  '*.vob',
  '*.wav',
  '*.webm',
  '*.webp',
  '*.wma',
  '*.wmv',

  // System files
  '*.DS_Store',
  '*.cache',
  '*.crdownload',
  '*.dmp',
  '*.dump',
  '*.eslintcache',
  '*.pyc',
  '*.pyo',
  '*.swo',
  '*.swp',
  '*.Thumbs.db',

  // Archives
  '*.zip',
  '*.tar',
  '*.gz',
  '*.rar',
  '*.7z',
  '*.iso',
  '*.bin',
  '*.exe',
  '*.dll',
  '*.so',
  '*.dylib',
  '*.dat',
  '*.dmg',
  '*.msi',

  // Database files
  '*.arrow',
  '*.accdb',
  '*.aof',
  '*.avro',
  '*.bson',
  '*.db',
  '*.dbf',
  '*.frm',
  '*.ibd',
  '*.mdb',
  '*.myd',
  '*.myi',
  '*.orc',
  '*.parquet',
  '*.pdb',
  '*.rdb',
  '*.sqlite',

  // GIS files
  '*.shp',
  '*.shx',
  '*.sbn',
  '*.sbx',
  '*.gdb',
  '*.gpkg',
  '*.kmz',
  '*.dem',
  '*.img',
  '*.ecw',
  '*.las',
  '*.laz',
  '*.mxd',
  '*.qgs',
  '*.grd',
  '*.dwg',
  '*.dxf'
];

export class GitCheckpointManager {
  private state: CheckpointingState;
  private workingDir: string;
  private shadowRepoPath: string;

  constructor(workingDir: string = process.cwd()) {
    this.workingDir = workingDir;
    this.shadowRepoPath = join(
      process.env.HOME || process.env.USERPROFILE || '/tmp',
      '.claude',
      'checkpointing',
      `shadow-${Date.now()}`
    );

    this.state = {
      status: 'uninitialized',
      checkpoints: {},
      shadowRepoPath: this.shadowRepoPath,
      saving: false,
      autocheckpointEnabled: false
    };
  }

  /**
   * Initialize shadow git repository
   */
  async initialize(): Promise<void> {
    if (this.state.status !== 'uninitialized') {
      return;
    }

    this.state.status = 'initializing';

    try {
      // Create shadow repo directory
      await mkdir(this.shadowRepoPath, { recursive: true });

      // Initialize git repo
      await execa('git', ['init'], { cwd: this.shadowRepoPath });

      // Copy working directory contents (respecting .gitignore)
      await this.syncWorkingDirectory();

      // Setup .gitignore for shadow repo
      await this.setupGitignore();

      // Create initial commit
      await this.execGit(['add', '--all']);
      await this.execGit(['commit', '-m', 'Initial checkpoint', '--allow-empty']);

      this.state.status = 'ready';
    } catch (error) {
      this.state.status = 'error';
      this.state.saveError = `Failed to initialize: ${error}`;
      throw error;
    }
  }

  /**
   * Execute git command in shadow repo
   */
  private async execGit(args: string[]): Promise<{ stdout: string; stderr: string }> {
    const result = await execa('git', args, {
      cwd: this.shadowRepoPath,
      reject: false
    });

    if (result.exitCode !== 0 && result.exitCode !== null) {
      throw new Error(`Git command failed: ${result.stderr}`);
    }

    return {
      stdout: result.stdout,
      stderr: result.stderr
    };
  }

  /**
   * Setup .gitignore with default patterns
   */
  private async setupGitignore(): Promise<void> {
    const gitignorePath = join(this.shadowRepoPath, '.gitignore');
    const content = DEFAULT_IGNORE_PATTERNS.join('\n') + '\n';
    await writeFile(gitignorePath, content);
  }

  /**
   * Sync working directory to shadow repo
   */
  private async syncWorkingDirectory(): Promise<void> {
    // This would ideally use a proper sync mechanism
    // For now, we'll use a simple copy excluding node_modules etc.
    // In production, this would respect .gitignore patterns
    const { execa: exec } = await import('execa');

    await exec('rsync', [
      '-a',
      '--exclude=node_modules',
      '--exclude=.git',
      '--exclude=dist',
      '--exclude=build',
      `${this.workingDir}/`,
      this.shadowRepoPath
    ], { reject: false });
  }

  /**
   * Save a checkpoint
   */
  async saveCheckpoint(checkpoint: Omit<Checkpoint, 'commit' | 'timestamp'>): Promise<Checkpoint> {
    if (this.state.status !== 'ready') {
      throw new Error('Checkpointing not initialized');
    }

    if (this.state.saving) {
      throw new Error('Another save is in progress');
    }

    this.state.saving = true;
    const startTime = Date.now();

    try {
      // Verify it's still a git repo
      const { stdout: gitDir } = await this.execGit(['rev-parse', '--git-dir']);
      if (gitDir.trim() !== join(this.shadowRepoPath, '.git')) {
        throw new Error('Shadow repo is not valid');
      }

      // Sync latest changes
      await this.syncWorkingDirectory();

      // Check if anything changed
      const { stdout: status } = await this.execGit(['status', '--porcelain', '.']);

      let commitHash: string;

      if (status.trim() === '') {
        // No changes, reuse existing commit
        const { stdout: hash } = await this.execGit(['rev-parse', 'HEAD']);
        commitHash = hash.trim();
      } else {
        // Create new commit
        await this.execGit(['add', '--ignore-errors', '.']);
        await this.execGit([
          'commit',
          '-m',
          checkpoint.label,
          '--allow-empty',
          '--no-gpg-sign'
        ]);

        const { stdout: hash } = await this.execGit(['rev-parse', 'HEAD']);
        commitHash = hash.trim();
      }

      const fullCheckpoint: Checkpoint = {
        ...checkpoint,
        commit: commitHash,
        timestamp: new Date()
      };

      this.state.checkpoints[checkpoint.id] = fullCheckpoint;
      this.state.saving = false;

      console.log(`Checkpoint saved in ${Date.now() - startTime}ms`);
      return fullCheckpoint;
    } catch (error) {
      this.state.saving = false;
      this.state.saveError = String(error);
      throw error;
    }
  }

  /**
   * Restore to a checkpoint
   */
  async restoreCheckpoint(checkpointId: string): Promise<void> {
    const checkpoint = this.state.checkpoints[checkpointId];
    if (!checkpoint) {
      throw new Error(`Checkpoint ${checkpointId} not found`);
    }

    try {
      // Reset to commit
      await this.execGit(['reset', '--hard', checkpoint.commit]);

      // Sync back to working directory
      const { execa: exec } = await import('execa');
      await exec('rsync', [
        '-a',
        '--delete',
        '--exclude=.git',
        `${this.shadowRepoPath}/`,
        this.workingDir
      ]);

      console.log(`Restored to checkpoint: ${checkpoint.label}`);
    } catch (error) {
      throw new Error(`Failed to restore checkpoint: ${error}`);
    }
  }

  /**
   * List all checkpoints
   */
  listCheckpoints(): Checkpoint[] {
    return Object.values(this.state.checkpoints).sort(
      (a, b) => b.timestamp.getTime() - a.timestamp.getTime()
    );
  }

  /**
   * Delete a checkpoint
   */
  deleteCheckpoint(checkpointId: string): void {
    delete this.state.checkpoints[checkpointId];
  }

  /**
   * Get current state
   */
  getState(): CheckpointingState {
    return { ...this.state };
  }

  /**
   * Cleanup old shadow repos (1 month retention)
   */
  static async cleanupOldShadowRepos(): Promise<number> {
    const baseDir = join(
      process.env.HOME || process.env.USERPROFILE || '/tmp',
      '.claude',
      'checkpointing'
    );

    if (!fs.existsSync(baseDir)) {
      return 0;
    }

    const oneMonthAgo = Date.now() - 30 * 24 * 60 * 60 * 1000; // 1 month
    const repos = await readdir(baseDir);
    let cleaned = 0;

    for (const repo of repos) {
      if (!repo.startsWith('shadow-')) {
        continue;
      }

      const repoPath = join(baseDir, repo);
      const stats = await stat(repoPath);

      if (stats.mtimeMs < oneMonthAgo) {
        await rm(repoPath, { recursive: true, force: true });
        cleaned++;
      }
    }

    return cleaned;
  }
}
