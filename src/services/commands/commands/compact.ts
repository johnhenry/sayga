/**
 * /compact command - Compact conversation history
 */

import type { SlashCommand, CommandContext, CommandResult } from '../types.js';
import { ConversationSummarizer } from '../../ai/ConversationSummarizer.js';

export const compactCommand: SlashCommand = {
  name: 'compact',
  aliases: ['compress', 'summarize'],
  description: 'Compact conversation by AI summarization or keeping recent messages',
  usage: '/compact [--ai|keep-count] - Use --ai for AI summarization or specify message count (default: 10)',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    if (context.messages.length === 0) {
      return {
        success: false,
        error: 'No messages to compact',
      };
    }

    // Check for --ai flag for AI summarization
    if (args[0] === '--ai' || args[0] === '-a') {
      try {
        // Initialize summarizer
        const summarizer = new ConversationSummarizer({
          model: 'claude-sonnet-4-5-20250929',
          apiKey: process.env.ANTHROPIC_API_KEY || '',
        });

        // Show progress
        context.addMessage({
          role: 'system',
          content: '⏳ Compacting conversation with AI summarization...',
        });

        // Summarize conversation
        const summary = await summarizer.summarize(context.messages);

        // Replace conversation with summary
        context.setMessages([
          {
            role: 'system',
            content: `📦 **Conversation Summary**\n\n${summary.summary}\n\n_Original: ${summary.originalLength} messages (${summary.originalTokens.toLocaleString()} tokens)_\n_Compressed to: ${summary.summaryLength} characters (${summary.summaryTokens.toLocaleString()} tokens)_\n_Compression ratio: ${summary.compressionRatio}:1_`,
          },
        ]);

        return { success: true, clearInput: true };
      } catch (error) {
        return {
          success: false,
          error: `Failed to compact conversation: ${error instanceof Error ? error.message : String(error)}`,
        };
      }
    }

    // Simple mode: keep recent N messages
    const keepCount = args[0] ? parseInt(args[0], 10) : 10;

    if (isNaN(keepCount) || keepCount < 1) {
      return {
        success: false,
        error: 'Invalid count. Usage: /compact [--ai|keep-count]',
      };
    }

    const messageCount = context.messages.length;

    if (messageCount <= keepCount) {
      context.addMessage({
        role: 'system',
        content: `No need to compact. Current messages: ${messageCount}, Keep: ${keepCount}`,
      });
      return { success: true, clearInput: true };
    }

    // Keep only the most recent messages
    const keptMessages = context.messages.slice(-keepCount);
    const removedCount = messageCount - keepCount;

    context.setMessages(keptMessages);

    context.addMessage({
      role: 'system',
      content: `✅ Conversation compacted!\n\nRemoved: ${removedCount} messages\nKept: ${keepCount} most recent messages\nTotal now: ${keptMessages.length} messages`,
    });

    return { success: true, clearInput: true };
  },
};
