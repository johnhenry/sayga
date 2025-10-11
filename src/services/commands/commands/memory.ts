/**
 * /memory command - Edit CLAUDE.md memory files
 */

import type { SlashCommand, CommandContext, CommandResult } from '../types.js';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { existsSync } from 'node:fs';
import { exec } from 'node:child_process';
import { promisify } from 'node:util';

const execAsync = promisify(exec);

export const memoryCommand: SlashCommand = {
  name: 'memory',
  aliases: ['claude-md', 'mem'],
  description: 'Edit CLAUDE.md memory files',
  usage: '/memory [global|project|local] - Edit memory files',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    const scope = args[0]?.toLowerCase() || 'project';

    let filePath: string;
    let description: string;

    switch (scope) {
      case 'global':
        filePath = join(homedir(), '.claude', 'CLAUDE.md');
        description = 'Global CLAUDE.md (~/.claude/CLAUDE.md)';
        break;

      case 'local':
        filePath = join(process.cwd(), '.claude', 'CLAUDE.md');
        description = 'Local CLAUDE.md (./.claude/CLAUDE.md)';
        break;

      case 'project':
      default:
        filePath = join(process.cwd(), 'CLAUDE.md');
        description = 'Project CLAUDE.md (./CLAUDE.md)';
        break;
    }

    // Check if file exists
    const exists = existsSync(filePath);

    let output = `📝 Memory File: ${description}\n\n`;

    if (exists) {
      output += `✅ File exists: ${filePath}\n\n`;
      output += `To edit this file, use your preferred editor:\n`;
      output += `   vim ${filePath}\n`;
      output += `   code ${filePath}\n`;
      output += `   nano ${filePath}\n`;
    } else {
      output += `❌ File does not exist: ${filePath}\n\n`;
      output += `You can create it with:\n`;
      output += `   mkdir -p ${dirname(filePath)}\n`;
      output += `   touch ${filePath}\n\n`;
      output += `Or let Claude create it for you by asking:\n`;
      output += `   "Create a CLAUDE.md file with project instructions"\n`;
    }

    output += `\n💡 Memory File Hierarchy:\n`;
    output += `   1. Global:  ~/.claude/CLAUDE.md (shared across all projects)\n`;
    output += `   2. Project: ./CLAUDE.md (project-specific)\n`;
    output += `   3. Local:   ./.claude/CLAUDE.md (git-ignored)\n\n`;
    output += `All files are merged, with local overriding global.\n`;

    context.addMessage({
      role: 'system',
      content: output,
    });

    return { success: true, clearInput: true };
  },
};

function dirname(path: string): string {
  return path.substring(0, path.lastIndexOf('/'));
}
