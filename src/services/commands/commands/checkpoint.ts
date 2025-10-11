/**
 * /checkpoint command - Create a checkpoint
 */

import type { SlashCommand, CommandContext, CommandResult } from '../types.js';
import { CheckpointManager } from '../../checkpoint/CheckpointManager.js';

export const checkpointCommand: SlashCommand = {
  name: 'checkpoint',
  aliases: ['cp', 'save-checkpoint'],
  description: 'Create a checkpoint of the current conversation state',
  usage: '/checkpoint [name] - Create a checkpoint with an optional name',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    const contextManager = (context as any).contextManager;

    // Generate checkpoint name
    const name = args.length > 0 ? args.join(' ') : `Checkpoint ${new Date().toLocaleString()}`;

    try {
      const checkpointManager = new CheckpointManager();

      // Get current context files
      const contextFiles = contextManager
        ? contextManager.getFiles()
        : [];

      // Get current stats
      const stats = contextManager
        ? contextManager.getStats(context.messages)
        : { totalTokens: 0, totalCost: 0 };

      // Create checkpoint
      const checkpoint = checkpointManager.create(
        name,
        context.messages,
        contextFiles,
        {
          model: (context as any).model || 'claude-sonnet-4-5-20250929',
          cwd: process.cwd(),
          totalTokens: stats.totalTokens,
          totalCost: stats.totalCost,
        }
      );

      const output = `✅ Checkpoint created: "${checkpoint.name}"\n\n` +
        `ID: ${checkpoint.id}\n` +
        `Messages: ${checkpoint.messages.length}\n` +
        `Context Files: ${checkpoint.contextFiles.length}\n` +
        `Total Tokens: ${checkpoint.sessionInfo.totalTokens.toLocaleString()}\n\n` +
        `Use /rewind ${checkpoint.id} to restore to this checkpoint.`;

      context.addMessage({
        role: 'system',
        content: output,
      });

      return { success: true, clearInput: true };
    } catch (error) {
      return {
        success: false,
        error: `Failed to create checkpoint: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  },
};
