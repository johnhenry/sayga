/**
 * /cd command - Change working directory
 */

import { resolve, isAbsolute } from 'node:path';
import { access, constants } from 'node:fs/promises';
import type { SlashCommand, CommandContext, CommandResult } from '../types.js';

export const cdCommand: SlashCommand = {
  name: 'cd',
  description: 'Change current working directory',
  usage: '/cd <path>',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    // Check if path argument provided
    if (args.length === 0) {
      return {
        success: false,
        error: 'Usage: /cd <path>',
        clearInput: true,
      };
    }

    const targetPath = args.join(' ');
    const oldCwd = process.cwd();

    try {
      // Resolve path (handles relative and absolute paths, ~, etc.)
      const resolvedPath = isAbsolute(targetPath)
        ? targetPath
        : resolve(oldCwd, targetPath);

      // Check if directory exists and is accessible
      await access(resolvedPath, constants.R_OK);

      // Change directory
      process.chdir(resolvedPath);
      const newCwd = process.cwd();

      // Add system message confirming change
      context.addMessage({
        role: 'system',
        content: `Changed directory to: ${newCwd}`,
      });

      return {
        success: true,
        clearInput: true,
        output: newCwd,
      };
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';

      context.addMessage({
        role: 'system',
        content: `Failed to change directory: ${errorMessage}`,
      });

      return {
        success: false,
        error: `Failed to change directory: ${errorMessage}`,
        clearInput: true,
      };
    }
  },
};
