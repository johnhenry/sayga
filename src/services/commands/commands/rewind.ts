/**
 * /rewind command - Rewind to a previous checkpoint or message
 */

import type { SlashCommand, CommandContext, CommandResult } from '../types.js';
import { CheckpointManager } from '../../checkpoint/CheckpointManager.js';

export const rewindCommand: SlashCommand = {
  name: 'rewind',
  aliases: ['r', 'restore'],
  description: 'Rewind to a previous checkpoint or conversation state',
  usage: '/rewind [checkpoint-id|name|number]',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    const contextManager = (context as any).contextManager;
    const checkpointManager = new CheckpointManager();

    // Show available checkpoints if no args
    if (args.length === 0) {
      const output = checkpointManager.formatList();

      context.addMessage({
        role: 'system',
        content: output,
      });

      return { success: true, clearInput: true };
    }

    const target = args.join(' ');
    const isNumber = !isNaN(parseInt(target, 10));

    try {
      const checkpoints = checkpointManager.list();

      let checkpoint = null;

      if (isNumber) {
        // Rewind by number (1-indexed)
        const index = parseInt(target, 10) - 1;
        if (index >= 0 && index < checkpoints.length) {
          const checkpointId = checkpoints[index].id;
          checkpoint = checkpointManager.load(checkpointId);
        }
      } else if (target.startsWith('checkpoint_')) {
        // Rewind by checkpoint ID
        checkpoint = checkpointManager.load(target);
      } else {
        // Rewind by name
        checkpoint = checkpointManager.getByName(target);
      }

      if (!checkpoint) {
        return {
          success: false,
          error: `Checkpoint "${target}" not found. Use /rewind to see available checkpoints.`,
        };
      }

      // Restore messages
      context.setMessages(
        checkpoint.messages.map((m, i) => ({
          id: `${Date.now()}-${i}`,
          role: m.role as 'user' | 'assistant' | 'system',
          content: m.content,
          timestamp: Date.now(),
        }))
      );

      // Restore context files if context manager exists
      if (contextManager) {
        contextManager.clearFiles();
        for (const file of checkpoint.contextFiles) {
          contextManager.addFile(file.path, file.content);
        }
      }

      const output = `✅ Restored checkpoint: "${checkpoint.name}"\n\n` +
        `ID: ${checkpoint.id}\n` +
        `Created: ${new Date(checkpoint.timestamp).toLocaleString()}\n` +
        `Messages: ${checkpoint.messages.length}\n` +
        `Context Files: ${checkpoint.contextFiles.length}\n` +
        `Model: ${checkpoint.sessionInfo.model}\n\n` +
        `Conversation and context have been restored.`;

      context.addMessage({
        role: 'system',
        content: output,
      });

      return { success: true, clearInput: true };
    } catch (error) {
      return {
        success: false,
        error: `Failed to rewind: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  },
};
