/**
 * Ollama Stream Adapter
 * Converts Ollama's streaming format to Anthropic's streaming events
 */

import type { ChatResponse } from 'ollama';
import { generateToolId as genToolId, generateMessageId as genMessageId } from '../../../../utils/id.js';

/**
 * Convert Ollama streaming response to Anthropic stream events
 *
 * Ollama streams line-delimited JSON with cumulative text
 * Anthropic streams typed events with text deltas
 */
export async function* convertStreamToAnthropicEvents(
  stream: AsyncIterable<ChatResponse>,
  model: string
) {
  let previousText = '';
  let messageStarted = false;
  let contentBlockStarted = false;
  const messageId = generateMessageId();

  for await (const chunk of stream) {
    // Message start (first chunk only)
    if (!messageStarted) {
      yield {
        type: 'message_start',
        message: {
          id: messageId,
          type: 'message',
          role: 'assistant',
          content: [],
          model,
          stop_reason: null,
          stop_sequence: null,
          usage: {
            input_tokens: chunk.prompt_eval_count || 0,
            output_tokens: 0,
          },
        },
      };
      messageStarted = true;
    }

    // Content block start (when first text arrives)
    if (!contentBlockStarted && chunk.message.content) {
      yield {
        type: 'content_block_start',
        index: 0,
        content_block: {
          type: 'text',
          text: '',
        },
      };
      contentBlockStarted = true;
    }

    // Content block delta (incremental text)
    if (chunk.message.content) {
      const currentText = chunk.message.content;
      const delta = currentText.substring(previousText.length);

      if (delta) {
        yield {
          type: 'content_block_delta',
          index: 0,
          delta: {
            type: 'text_delta',
            text: delta,
          },
        };
        previousText = currentText;
      }
    }

    // Handle tool calls
    if (chunk.message.tool_calls && chunk.message.tool_calls.length > 0) {
      // For each new tool call, emit tool_use block
      for (let i = 0; i < chunk.message.tool_calls.length; i++) {
        const toolCall = chunk.message.tool_calls[i];

        // Tool use block start
        yield {
          type: 'content_block_start',
          index: i + 1, // After text block
          content_block: {
            type: 'tool_use',
            id: generateToolId(),
            name: toolCall.function.name,
            input: {},
          },
        };

        // Tool use input (as JSON delta)
        yield {
          type: 'content_block_delta',
          index: i + 1,
          delta: {
            type: 'input_json_delta',
            partial_json: JSON.stringify(toolCall.function.arguments),
          },
        };

        // Tool use block stop
        yield {
          type: 'content_block_stop',
          index: i + 1,
        };
      }
    }

    // Final message (when done: true)
    if (chunk.done) {
      // Content block stop (for text)
      if (contentBlockStarted) {
        yield {
          type: 'content_block_stop',
          index: 0,
        };
      }

      // Map stop reason
      let stopReason: string = 'end_turn';
      if (chunk.done_reason === 'stop') {
        stopReason = 'end_turn';
      } else if (chunk.done_reason === 'length') {
        stopReason = 'max_tokens';
      } else if (chunk.message.tool_calls && chunk.message.tool_calls.length > 0) {
        stopReason = 'tool_use';
      }

      // Message delta (stop reason + usage)
      yield {
        type: 'message_delta',
        delta: {
          stop_reason: stopReason,
          stop_sequence: null,
        },
        usage: {
          output_tokens: chunk.eval_count || 0,
        },
      };

      // Message stop
      yield {
        type: 'message_stop',
      };
    }
  }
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
