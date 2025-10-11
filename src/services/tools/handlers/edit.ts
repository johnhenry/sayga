/**
 * Edit tool handler
 */

import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { ToolHandler, ToolResult, ToolExecutionContext } from '../types.js';

/**
 * Generate a unified diff between old and new strings
 */
function generateDiff(oldStr: string, newStr: string, contextLines: number = 3): string {
  const oldLines = oldStr.split('\n');
  const newLines = newStr.split('\n');

  const diffLines: string[] = [];

  // Simple line-by-line diff
  const maxLines = Math.max(oldLines.length, newLines.length);

  for (let i = 0; i < maxLines; i++) {
    const oldLine = oldLines[i];
    const newLine = newLines[i];

    if (oldLine === newLine) {
      // Unchanged line
      diffLines.push(` ${oldLine || ''}`);
    } else {
      // Changed/added/removed line
      if (oldLine !== undefined) {
        diffLines.push(`-${oldLine}`);
      }
      if (newLine !== undefined) {
        diffLines.push(`+${newLine}`);
      }
    }
  }

  return diffLines.join('\n');
}

export const editHandler: ToolHandler = {
  async execute(input: Record<string, any>, context: ToolExecutionContext): Promise<ToolResult> {
    const { file_path, old_string, new_string, replace_all } = input;

    if (!file_path) {
      return { success: false, error: 'file_path is required' };
    }

    if (!old_string) {
      return { success: false, error: 'old_string is required' };
    }

    if (new_string === undefined) {
      return { success: false, error: 'new_string is required' };
    }

    if (old_string === new_string) {
      return { success: false, error: 'old_string and new_string must be different' };
    }

    try {
      const resolvedPath = resolve(context.cwd, file_path);
      const content = await readFile(resolvedPath, 'utf-8');

      // Check if old_string exists
      if (!content.includes(old_string)) {
        return {
          success: false,
          error: `old_string not found in ${file_path}`,
        };
      }

      let newContent: string;
      let replacementCount: number;

      if (replace_all) {
        // Replace all occurrences
        newContent = content.split(old_string).join(new_string);
        replacementCount = content.split(old_string).length - 1;
      } else {
        // Replace only first occurrence
        const occurrences = content.split(old_string).length - 1;

        if (occurrences > 1) {
          return {
            success: false,
            error: `old_string appears ${occurrences} times in the file. Either provide a larger string with more surrounding context to make it unique or use replace_all=true to change every instance.`,
          };
        }

        newContent = content.replace(old_string, new_string);
        replacementCount = 1;
      }

      // Write the modified content
      await writeFile(resolvedPath, newContent, 'utf-8');

      // Generate diff for display
      const diff = generateDiff(old_string, new_string);

      return {
        success: true,
        output: `File edited successfully: ${file_path}\nReplaced ${replacementCount} occurrence(s)`,
        diff: diff,
      };
    } catch (error) {
      return {
        success: false,
        error: `Failed to edit ${file_path}: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  },
};
