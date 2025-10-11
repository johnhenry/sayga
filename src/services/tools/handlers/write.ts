/**
 * Write tool handler
 */

import { resolve, dirname } from 'node:path';
import { fileErrorHandler } from '../../errors/index.js';
import type { ToolHandler, ToolResult, ToolExecutionContext } from '../types.js';

export const writeHandler: ToolHandler = {
  async execute(input: Record<string, any>, context: ToolExecutionContext): Promise<ToolResult> {
    const { file_path, content } = input;

    if (!file_path) {
      return { success: false, error: 'file_path is required' };
    }

    if (content === undefined) {
      return { success: false, error: 'content is required' };
    }

    try {
      const resolvedPath = resolve(context.cwd, file_path);

      // Ensure directory exists
      const dir = dirname(resolvedPath);
      await fileErrorHandler.mkdir(dir, { recursive: true });

      // Write the file
      await fileErrorHandler.writeFile(resolvedPath, content, 'utf-8');

      return {
        success: true,
        output: `File written successfully: ${file_path}`,
      };
    } catch (error) {
      return {
        success: false,
        error: `Failed to write ${file_path}: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  },
};
