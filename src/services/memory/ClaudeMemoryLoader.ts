/**
 * CLAUDE.md Memory Loader
 * Loads and processes CLAUDE.md files with hierarchical merging and import syntax support
 */

import { readFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve, isAbsolute } from 'node:path';
import { homedir } from 'node:os';

export interface ClaudeMemoryConfig {
  globalMemoryPath?: string;      // Path to global CLAUDE.md (~/.claude/CLAUDE.md)
  projectRoot?: string;            // Project root directory
  enableImports?: boolean;         // Enable @import syntax
  maxImportDepth?: number;         // Max import recursion depth
}

export class ClaudeMemoryLoader {
  private config: ClaudeMemoryConfig;
  private loadedFiles: Set<string> = new Set();
  private importDepth: number = 0;

  constructor(config: ClaudeMemoryConfig = {}) {
    this.config = {
      globalMemoryPath: join(homedir(), '.claude', 'CLAUDE.md'),
      projectRoot: process.cwd(),
      enableImports: true,
      maxImportDepth: 10,
      ...config,
    };
  }

  /**
   * Load CLAUDE.md content from all available sources
   * Hierarchy: Global → Project-level → Local
   */
  async loadMemory(): Promise<string> {
    const contents: string[] = [];

    // 1. Load global CLAUDE.md from ~/.claude/CLAUDE.md
    if (this.config.globalMemoryPath && existsSync(this.config.globalMemoryPath)) {
      try {
        const globalContent = await this.loadFile(this.config.globalMemoryPath);
        if (globalContent) {
          contents.push('# Global Memory (from ~/.claude/CLAUDE.md)\n\n' + globalContent);
        }
      } catch (error) {
        console.error('Failed to load global CLAUDE.md:', error);
      }
    }

    // 2. Load project-level CLAUDE.md from project root
    if (this.config.projectRoot) {
      const projectClaude = join(this.config.projectRoot, 'CLAUDE.md');
      if (existsSync(projectClaude)) {
        try {
          const projectContent = await this.loadFile(projectClaude);
          if (projectContent) {
            contents.push('\n\n# Project Memory (from ./CLAUDE.md)\n\n' + projectContent);
          }
        } catch (error) {
          console.error('Failed to load project CLAUDE.md:', error);
        }
      }

      // 3. Load local CLAUDE.md from .claude directory
      const localClaude = join(this.config.projectRoot, '.claude', 'CLAUDE.md');
      if (existsSync(localClaude)) {
        try {
          const localContent = await this.loadFile(localClaude);
          if (localContent) {
            contents.push('\n\n# Local Memory (from ./.claude/CLAUDE.md)\n\n' + localContent);
          }
        } catch (error) {
          console.error('Failed to load local CLAUDE.md:', error);
        }
      }
    }

    // Reset state
    this.loadedFiles.clear();
    this.importDepth = 0;

    return contents.join('\n');
  }

  /**
   * Load a single file with import processing
   */
  private async loadFile(filePath: string): Promise<string> {
    // Prevent circular imports
    const absolutePath = resolve(filePath);
    if (this.loadedFiles.has(absolutePath)) {
      console.warn(`Circular import detected: ${absolutePath}`);
      return '';
    }

    // Check import depth
    if (this.importDepth >= (this.config.maxImportDepth || 10)) {
      console.warn(`Max import depth reached: ${this.config.maxImportDepth}`);
      return '';
    }

    // Mark as loaded
    this.loadedFiles.add(absolutePath);

    try {
      let content = readFileSync(absolutePath, 'utf-8');

      // Process imports if enabled
      if (this.config.enableImports) {
        content = await this.processImports(content, absolutePath);
      }

      return content;
    } catch (error) {
      console.error(`Failed to load file ${filePath}:`, error);
      return '';
    }
  }

  /**
   * Process @import syntax in content
   * Supports:
   * - @import path/to/file.md
   * - @import ~/path/to/file.md (home directory)
   * - @import ./relative/path.md (relative to current file)
   * - @import /absolute/path.md (absolute path)
   */
  private async processImports(content: string, currentFilePath: string): Promise<string> {
    // Regex to match ONLY @import statements (not @include, @.agent-os, etc.)
    // Matches: @import path/to/file.md (with required whitespace after @import)
    const importRegex = /@import\s+([^\s\n]+)/g;

    let result = content;
    const matches = [...content.matchAll(importRegex)];

    for (const match of matches) {
      const importPath = match[1];
      const fullMatch = match[0];

      try {
        // Resolve the import path
        let resolvedPath: string;

        if (importPath.startsWith('~/')) {
          // Home directory
          resolvedPath = join(homedir(), importPath.substring(2));
        } else if (importPath.startsWith('./') || importPath.startsWith('../')) {
          // Relative to current file
          resolvedPath = join(dirname(currentFilePath), importPath);
        } else if (isAbsolute(importPath)) {
          // Absolute path
          resolvedPath = importPath;
        } else {
          // Relative to project root
          resolvedPath = join(this.config.projectRoot || process.cwd(), importPath);
        }

        // Load the imported file
        if (existsSync(resolvedPath)) {
          this.importDepth++;
          const importedContent = await this.loadFile(resolvedPath);
          this.importDepth--;

          // Replace the import statement with the content
          result = result.replace(fullMatch, importedContent);
        } else {
          console.warn(`Import file not found: ${resolvedPath}`);
          result = result.replace(fullMatch, `<!-- Import not found: ${importPath} -->`);
        }
      } catch (error) {
        console.error(`Failed to process import ${importPath}:`, error);
        result = result.replace(fullMatch, `<!-- Import error: ${importPath} -->`);
      }
    }

    return result;
  }

  /**
   * Check if memory files exist
   */
  hasMemory(): boolean {
    if (this.config.globalMemoryPath && existsSync(this.config.globalMemoryPath)) {
      return true;
    }

    if (this.config.projectRoot) {
      const projectClaude = join(this.config.projectRoot, 'CLAUDE.md');
      if (existsSync(projectClaude)) {
        return true;
      }

      const localClaude = join(this.config.projectRoot, '.claude', 'CLAUDE.md');
      if (existsSync(localClaude)) {
        return true;
      }
    }

    return false;
  }

  /**
   * Get list of available memory file paths
   */
  getAvailableMemoryPaths(): string[] {
    const paths: string[] = [];

    if (this.config.globalMemoryPath && existsSync(this.config.globalMemoryPath)) {
      paths.push(this.config.globalMemoryPath);
    }

    if (this.config.projectRoot) {
      const projectClaude = join(this.config.projectRoot, 'CLAUDE.md');
      if (existsSync(projectClaude)) {
        paths.push(projectClaude);
      }

      const localClaude = join(this.config.projectRoot, '.claude', 'CLAUDE.md');
      if (existsSync(localClaude)) {
        paths.push(localClaude);
      }
    }

    return paths;
  }

  /**
   * Load memory with custom project root
   */
  async loadMemoryForProject(projectRoot: string): Promise<string> {
    const originalRoot = this.config.projectRoot;
    this.config.projectRoot = projectRoot;

    try {
      return await this.loadMemory();
    } finally {
      this.config.projectRoot = originalRoot;
    }
  }

  /**
   * Create default CLAUDE.md content
   */
  static getDefaultContent(): string {
    return `# CLAUDE.md - Project Memory

This file contains project-specific instructions and context for Claude.

## Project Overview

[Describe your project here]

## Development Guidelines

[Add your project's coding standards, patterns, and conventions]

## Common Commands

[List frequently used commands]

## Important Notes

[Add any critical information Claude should remember]

## Imports

You can import other memory files using the @import syntax:
- @import path/to/file.md
- @~/.claude/shared.md (from home directory)
- @./relative/path.md (relative to this file)
`;
  }
}
