/**
 * Bash tool handler
 */

import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import type { ToolHandler, ToolResult, ToolExecutionContext } from '../types.js';

const execAsync = promisify(exec);

const MAX_TIMEOUT = 600000; // 10 minutes
const DEFAULT_TIMEOUT = 120000; // 2 minutes

export const bashHandler: ToolHandler = {
  async execute(input: Record<string, any>, context: ToolExecutionContext): Promise<ToolResult> {
    const { command, description, timeout = DEFAULT_TIMEOUT } = input;

    if (!command) {
      return { success: false, error: 'command is required' };
    }

    const actualTimeout = Math.min(timeout, MAX_TIMEOUT);

    try {
      const { stdout, stderr } = await execAsync(command, {
        cwd: context.cwd,
        timeout: actualTimeout,
        maxBuffer: 10 * 1024 * 1024, // 10MB
      });

      let output = '';

      if (stdout) {
        output += stdout;
      }

      if (stderr) {
        if (output) output += '\n';
        output += `STDERR:\n${stderr}`;
      }

      if (!output) {
        output = 'Command completed successfully (no output)';
      }

      return {
        success: true,
        output,
      };
    } catch (error: any) {
      // Handle execution errors
      let errorMsg = `Command failed: ${command}\n`;

      if (error.code) {
        errorMsg += `Exit code: ${error.code}\n`;
      }

      if (error.killed) {
        errorMsg += `Killed: Command timed out after ${actualTimeout}ms\n`;
      }

      if (error.stdout) {
        errorMsg += `\nSTDOUT:\n${error.stdout}`;
      }

      if (error.stderr) {
        errorMsg += `\nSTDERR:\n${error.stderr}`;
      }

      return {
        success: false,
        error: errorMsg.trim(),
      };
    }
  },
};
