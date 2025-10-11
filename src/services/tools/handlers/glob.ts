/**
 * Glob tool handler
 */

import { glob } from 'glob';
import { resolve } from 'node:path';
import { stat } from 'node:fs/promises';
import type { ToolHandler, ToolResult, ToolExecutionContext } from '../types.js';

export const globHandler: ToolHandler = {
  async execute(input: Record<string, any>, context: ToolExecutionContext): Promise<ToolResult> {
    const { pattern, path } = input;

    if (!pattern) {
      return { success: false, error: 'pattern is required' };
    }

    try {
      const searchDir = path ? resolve(context.cwd, path) : context.cwd;

      const matches = await glob(pattern, {
        cwd: searchDir,
        ignore: ['**/node_modules/**', '**/.git/**', '**/dist/**', '**/build/**'],
        absolute: true,
        nodir: false,
      });

      if (matches.length === 0) {
        return {
          success: true,
          output: `No files match pattern: ${pattern}`,
        };
      }

      // Get modification times and sort
      const filesWithStats = await Promise.all(
        matches.map(async (file) => {
          try {
            const stats = await stat(file);
            return { file, mtime: stats.mtime.getTime() };
          } catch {
            return { file, mtime: 0 };
          }
        })
      );

      filesWithStats.sort((a, b) => b.mtime - a.mtime);

      const fileList = filesWithStats.map((f) => f.file).join('\n');

      return {
        success: true,
        output: `Found ${matches.length} file(s):\n\n${fileList}`,
      };
    } catch (error) {
      return {
        success: false,
        error: `Glob search failed: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  },
};
