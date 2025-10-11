/**
 * /file command - Read a file and add to context
 */

import type { SlashCommand, CommandContext, CommandResult } from '../types.js';

export const fileCommand: SlashCommand = {
  name: 'file',
  aliases: ['read'],
  description: 'Read a file and add to context',
  usage: '/file <path>',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    if (args.length === 0) {
      return {
        success: false,
        error: 'Please provide a file path. Usage: /file <path>',
      };
    }

    const filePath = args.join(' ');
    const fileManager = (context as any).fileManager;

    if (!fileManager) {
      return {
        success: false,
        error: 'File manager not available',
      };
    }

    try {
      const content = await fileManager.readFile(filePath, { addToContext: true });
      const relativePath = fileManager.getRelativePath(filePath);

      // Add file content to messages
      context.addMessage({
        role: 'system',
        content: `File: ${relativePath}\n\n\`\`\`\n${content}\n\`\`\`\n\nFile added to context.`,
      });

      return {
        success: true,
        clearInput: true,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to read file',
      };
    }
  },
};
