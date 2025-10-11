/**
 * /retry command - Retry last request
 */

import type { SlashCommand, CommandContext, CommandResult } from '../types.js';

export const retryCommand: SlashCommand = {
  name: 'retry',
  description: 'Retry last user message',
  usage: '/retry',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    // Find last user message
    const lastUserMessage = [...context.messages].reverse().find((msg) => msg.role === 'user');

    if (!lastUserMessage) {
      return {
        success: false,
        error: 'No previous message to retry',
      };
    }

    // Remove last assistant response if it exists
    const messages = [...context.messages];
    const lastIndex = messages.length - 1;

    if (lastIndex >= 0 && messages[lastIndex]?.role === 'assistant') {
      messages.pop();
    }

    context.setMessages(messages);

    // Set the input to the last user message
    context.setInput(lastUserMessage.content);

    context.addMessage({
      role: 'system',
      content: 'Retrying last message. Press Enter to send.',
    });

    return {
      success: true,
      clearInput: false, // Keep the message in input
    };
  },
};
