/**
 * File system operations manager with ignore patterns, symlink resolution, and file watching
 */

import { readFile, writeFile, readdir, stat, lstat, readlink, access, mkdir, copyFile } from 'node:fs/promises';
import { join, dirname, resolve, basename, relative } from 'node:path';
import { constants } from 'node:fs';
import { glob } from 'glob';
import ignore, { type Ignore } from 'ignore';
import chokidar, { type FSWatcher } from 'chokidar';

export interface FileEntry {
  name: string;
  path: string;
  isDirectory: boolean;
  isSymlink?: boolean;
  targetPath?: string; // For symlinks
  size?: number;
  modified?: Date;
}

export interface ReadFileOptions {
  encoding?: BufferEncoding;
  addToContext?: boolean;
  followSymlinks?: boolean; // Default: true
}

export interface WriteFileOptions {
  createBackup?: boolean;
  createDir?: boolean;
}

export interface WatchOptions {
  ignoreInitial?: boolean;
  followSymlinks?: boolean;
  ignored?: string[];
  persistent?: boolean;
}

export type FileChangeCallback = (event: 'add' | 'change' | 'unlink', path: string) => void;

export class FileManager {
  private contextFiles: Set<string> = new Set();
  private ignoreFilter: Ignore;
  private watchers: Map<string, FSWatcher> = new Map();
  private defaultIgnorePatterns = [
    'node_modules/**',
    '.git/**',
    'dist/**',
    'build/**',
    '**/*.log',
    '.DS_Store',
    'Thumbs.db',
    '*.swp',
    '*.swo',
    '*~',
  ];

  constructor(customIgnorePatterns: string[] = []) {
    this.ignoreFilter = ignore().add([...this.defaultIgnorePatterns, ...customIgnorePatterns]);
  }

  /**
   * Read a file (with symlink resolution)
   */
  async readFile(filePath: string, options: ReadFileOptions = {}): Promise<string> {
    const { encoding = 'utf-8', addToContext = true, followSymlinks = true } = options;

    try {
      let resolvedPath = resolve(filePath);

      // Resolve symlinks if requested
      if (followSymlinks && await this.isSymlink(resolvedPath)) {
        resolvedPath = await this.resolveSymlink(resolvedPath);
      }

      await access(resolvedPath, constants.R_OK);

      const content = await readFile(resolvedPath, encoding);

      if (addToContext) {
        this.contextFiles.add(resolvedPath);
      }

      return content;
    } catch (error) {
      throw new Error(
        `Failed to read file ${filePath}: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * Write content to a file
   */
  async writeFile(filePath: string, content: string, options: WriteFileOptions = {}): Promise<void> {
    const { createBackup = true, createDir = true } = options;

    try {
      const resolvedPath = resolve(filePath);

      // Create directory if needed
      if (createDir) {
        const dir = dirname(resolvedPath);
        await mkdir(dir, { recursive: true });
      }

      // Create backup if file exists
      if (createBackup) {
        try {
          await access(resolvedPath, constants.F_OK);
          const backupPath = `${resolvedPath}.backup`;
          await copyFile(resolvedPath, backupPath);
        } catch {
          // File doesn't exist, no backup needed
        }
      }

      await writeFile(resolvedPath, content, 'utf-8');
    } catch (error) {
      throw new Error(
        `Failed to write file ${filePath}: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * List directory contents (with symlink detection and ignore patterns)
   */
  async listDirectory(dirPath: string = '.', options: { followSymlinks?: boolean; applyIgnorePatterns?: boolean } = {}): Promise<FileEntry[]> {
    const { followSymlinks = true, applyIgnorePatterns = true } = options;

    try {
      const resolvedPath = resolve(dirPath);
      await access(resolvedPath, constants.R_OK);

      const entries = await readdir(resolvedPath);
      const fileEntries: FileEntry[] = [];

      for (const entry of entries) {
        const fullPath = join(resolvedPath, entry);

        // Apply ignore patterns if requested
        if (applyIgnorePatterns && this.shouldIgnore(fullPath, resolvedPath)) {
          continue;
        }

        try {
          // Use lstat to detect symlinks
          const lstats = await lstat(fullPath);
          const isSymlink = lstats.isSymbolicLink();

          let stats = lstats;
          let targetPath: string | undefined;

          // Follow symlinks if requested
          if (isSymlink && followSymlinks) {
            try {
              targetPath = await this.resolveSymlink(fullPath);
              stats = await stat(targetPath);
            } catch {
              // Broken symlink, use lstat data
              targetPath = undefined;
            }
          }

          fileEntries.push({
            name: entry,
            path: fullPath,
            isDirectory: stats.isDirectory(),
            isSymlink,
            targetPath,
            size: stats.size,
            modified: stats.mtime,
          });
        } catch {
          // Skip entries we can't stat
        }
      }

      return fileEntries.sort((a, b) => {
        // Directories first, then alphabetical
        if (a.isDirectory && !b.isDirectory) return -1;
        if (!a.isDirectory && b.isDirectory) return 1;
        return a.name.localeCompare(b.name);
      });
    } catch (error) {
      throw new Error(
        `Failed to list directory ${dirPath}: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * Search for files matching a pattern
   */
  async searchFiles(pattern: string, searchDir: string = '.'): Promise<string[]> {
    try {
      const resolvedDir = resolve(searchDir);
      const searchPattern = join(resolvedDir, pattern);

      const matches = await glob(searchPattern, {
        ignore: ['**/node_modules/**', '**/.git/**', '**/dist/**', '**/build/**'],
        nodir: true,
      });

      return matches.map((match) => resolve(match));
    } catch (error) {
      throw new Error(
        `Failed to search files with pattern ${pattern}: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`
      );
    }
  }

  /**
   * Check if file exists
   */
  async exists(filePath: string): Promise<boolean> {
    try {
      await access(resolve(filePath), constants.F_OK);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get file stats
   */
  async getStats(filePath: string): Promise<{ size: number; modified: Date; isDirectory: boolean }> {
    try {
      const stats = await stat(resolve(filePath));
      return {
        size: stats.size,
        modified: stats.mtime,
        isDirectory: stats.isDirectory(),
      };
    } catch (error) {
      throw new Error(
        `Failed to get stats for ${filePath}: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * Get files in context
   */
  getContextFiles(): string[] {
    return Array.from(this.contextFiles);
  }

  /**
   * Add file to context
   */
  addToContext(filePath: string): void {
    this.contextFiles.add(resolve(filePath));
  }

  /**
   * Remove file from context
   */
  removeFromContext(filePath: string): void {
    this.contextFiles.delete(resolve(filePath));
  }

  /**
   * Clear all context files
   */
  clearContext(): void {
    this.contextFiles.clear();
  }

  /**
   * Get relative path for display
   */
  getRelativePath(filePath: string, fromDir: string = process.cwd()): string {
    const resolved = resolve(filePath);
    const from = resolve(fromDir);

    if (resolved.startsWith(from)) {
      return resolved.slice(from.length + 1);
    }

    return basename(resolved);
  }

  /**
   * Add ignore patterns
   */
  addIgnorePatterns(patterns: string[]): void {
    this.ignoreFilter.add(patterns);
  }

  /**
   * Load ignore patterns from .gitignore file
   */
  async loadGitignore(dir: string = process.cwd()): Promise<void> {
    try {
      const gitignorePath = join(resolve(dir), '.gitignore');
      const content = await readFile(gitignorePath, 'utf-8');
      const patterns = content
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith('#'));
      this.addIgnorePatterns(patterns);
    } catch {
      // .gitignore doesn't exist or can't be read
    }
  }

  /**
   * Check if path should be ignored
   */
  shouldIgnore(filePath: string, basePath: string = process.cwd()): boolean {
    const relativePath = relative(basePath, resolve(filePath));
    return this.ignoreFilter.ignores(relativePath);
  }

  /**
   * Resolve symlink to its target
   */
  async resolveSymlink(filePath: string, maxDepth: number = 10): Promise<string> {
    let currentPath = resolve(filePath);
    let depth = 0;

    while (depth < maxDepth) {
      try {
        const stats = await lstat(currentPath);
        if (!stats.isSymbolicLink()) {
          return currentPath;
        }

        // Read symlink target
        const target = await readlink(currentPath);

        // Resolve relative paths
        if (target.startsWith('/')) {
          currentPath = target;
        } else {
          currentPath = resolve(dirname(currentPath), target);
        }

        depth++;
      } catch (error) {
        throw new Error(`Failed to resolve symlink ${filePath}: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    throw new Error(`Too many symlink levels for ${filePath} (max: ${maxDepth})`);
  }

  /**
   * Check if file is a symlink
   */
  async isSymlink(filePath: string): Promise<boolean> {
    try {
      const stats = await lstat(resolve(filePath));
      return stats.isSymbolicLink();
    } catch {
      return false;
    }
  }

  /**
   * Watch files for changes
   */
  watch(
    paths: string | string[],
    callback: FileChangeCallback,
    options: WatchOptions = {}
  ): string {
    const {
      ignoreInitial = true,
      followSymlinks = true,
      ignored = [],
      persistent = true,
    } = options;

    const watchId = `watch-${Date.now()}-${Math.random().toString(36).substring(7)}`;

    // Combine default and custom ignore patterns
    const allIgnoredPatterns = [...this.defaultIgnorePatterns, ...ignored];

    const watcher = chokidar.watch(paths, {
      ignoreInitial,
      followSymlinks,
      ignored: allIgnoredPatterns,
      persistent,
      ignorePermissionErrors: true,
      awaitWriteFinish: {
        stabilityThreshold: 100,
        pollInterval: 50,
      },
    });

    watcher
      .on('add', (path) => callback('add', path))
      .on('change', (path) => callback('change', path))
      .on('unlink', (path) => callback('unlink', path));

    this.watchers.set(watchId, watcher);
    return watchId;
  }

  /**
   * Stop watching files
   */
  async unwatch(watchId: string): Promise<void> {
    const watcher = this.watchers.get(watchId);
    if (watcher) {
      await watcher.close();
      this.watchers.delete(watchId);
    }
  }

  /**
   * Stop all watchers
   */
  async unwatchAll(): Promise<void> {
    const promises = Array.from(this.watchers.values()).map((watcher) => watcher.close());
    await Promise.all(promises);
    this.watchers.clear();
  }

  /**
   * Get all active watchers
   */
  getActiveWatchers(): string[] {
    return Array.from(this.watchers.keys());
  }
}
