/**
 * Read tool handler
 */

import { resolve } from 'node:path';
import { fileErrorHandler } from '../../errors/index.js';
import type { ToolHandler, ToolResult, ToolExecutionContext } from '../types.js';

export const readHandler: ToolHandler = {
  async execute(input: Record<string, any>, context: ToolExecutionContext): Promise<ToolResult> {
    const { file_path, offset, limit } = input;

    if (!file_path) {
      return { success: false, error: 'file_path is required' };
    }

    try {
      const resolvedPath = resolve(context.cwd, file_path);
      const content = await fileErrorHandler.readFile(resolvedPath, 'utf-8');
      const lines = content.split('\n');

      // Apply offset and limit if provided
      const startLine = offset ? Math.max(0, offset - 1) : 0;
      const endLine = limit ? startLine + limit : lines.length;
      const selectedLines = lines.slice(startLine, endLine);

      // Add line numbers (1-indexed)
      const numberedLines = selectedLines
        .map((line, index) => `${startLine + index + 1}→${line}`)
        .join('\n');

      const truncated = endLine < lines.length;
      const output = `${numberedLines}${truncated ? `\n\n... (${lines.length - endLine} more lines)` : ''}`;

      return {
        success: true,
        output,
      };
    } catch (error) {
      return {
        success: false,
        error: `Failed to read ${file_path}: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  },
};
