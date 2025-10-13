/**
 * Apple Foundation Models Message Converter
 * Converts between Anthropic and Apple Foundation Models message formats
 */

import type { MessageCreateParams, Message } from '@anthropic-ai/sdk/resources/messages';
import { generateToolId as genToolId, generateMessageId as genMessageId } from '../../../../utils/id.js';

/**
 * Convert Anthropic MessageCreateParams to Apple Foundation Models prompt
 * Apple uses a simpler API with just a prompt string and optional instructions
 */
export function convertToAppleRequest(params: MessageCreateParams): {
  prompt: string;
  instructions?: string;
} {
  // Extract system prompt as instructions
  const instructions = params.system 
    ? typeof params.system === 'string' 
      ? params.system 
      : params.system.map(block => block.type === 'text' ? block.text : '').join('\n')
    : undefined;

  // Convert messages to a simple prompt format
  // Apple Foundation Models expects a single prompt, so we concatenate the conversation
  const promptParts: string[] = [];

  for (const msg of params.messages) {
    const prefix = msg.role === 'user' ? 'User: ' : 'Assistant: ';
    
    if (typeof msg.content === 'string') {
      promptParts.push(prefix + msg.content);
    } else {
      // Handle complex content blocks
      const textBlocks = msg.content
        .filter((b) => b.type === 'text')
        .map((b) => (b.type === 'text' ? b.text : ''))
        .join('\n');
      
      if (textBlocks) {
        promptParts.push(prefix + textBlocks);
      }
    }
  }

  return {
    prompt: promptParts.join('\n\n'),
    instructions,
  };
}

/**
 * Convert Apple Foundation Models response to Anthropic Message
 */
export function convertToAnthropicMessage(
  response: { content: string },
  model: string
): Message {
  const content = [
    {
      type: 'text' as const,
      text: response.content,
    },
  ];

  return {
    id: generateMessageId(),
    type: 'message',
    role: 'assistant',
    content,
    model,
    stop_reason: 'end_turn',
    stop_sequence: null,
    usage: {
      input_tokens: 0,
      output_tokens: 0,
    },
  };
}

/**
 * Generate unique message ID (Anthropic-compatible)
 */
function generateMessageId(): string {
  return genMessageId();
}

/**
 * Generate unique tool use ID (Anthropic-compatible)
 */
function generateToolId(): string {
  return genToolId();
}
