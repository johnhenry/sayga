/**
 * /pwd command - Print working directory
 */

import type { SlashCommand, CommandContext, CommandResult } from '../types.js';

export const pwdCommand: SlashCommand = {
  name: 'pwd',
  description: 'Print current working directory',
  usage: '/pwd',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    const cwd = process.cwd();

    // Add system message with current directory
    context.addMessage({
      role: 'system',
      content: `Current working directory: ${cwd}`,
    });

    return {
      success: true,
      clearInput: true,
      output: cwd,
    };
  },
};
