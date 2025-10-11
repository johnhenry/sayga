/**
 * /write command - Write last response to a file
 */

import type { SlashCommand, CommandContext, CommandResult } from '../types.js';

export const writeCommand: SlashCommand = {
  name: 'write',
  description: 'Write last assistant response to a file',
  usage: '/write <path>',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    if (args.length === 0) {
      return {
        success: false,
        error: 'Please provide a file path. Usage: /write <path>',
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

    // Find last assistant message
    const lastAssistantMessage = [...context.messages]
      .reverse()
      .find((msg) => msg.role === 'assistant');

    if (!lastAssistantMessage) {
      return {
        success: false,
        error: 'No assistant response to write',
      };
    }

    try {
      await fileManager.writeFile(filePath, lastAssistantMessage.content, {
        createBackup: true,
        createDir: true,
      });

      const relativePath = fileManager.getRelativePath(filePath);

      context.addMessage({
        role: 'system',
        content: `Last response written to: ${relativePath}`,
      });

      return {
        success: true,
        clearInput: true,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to write file',
      };
    }
  },
};
