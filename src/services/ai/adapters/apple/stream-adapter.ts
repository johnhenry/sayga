/**
 * Apple Foundation Models Stream Adapter
 * Converts Apple Foundation Models streaming format to Anthropic's streaming events
 */

import { generateMessageId as genMessageId } from '../../../../utils/id.js';

/**
 * Convert Apple Foundation Models streaming response to Anthropic stream events
 * 
 * Apple streams text incrementally, so we convert to Anthropic's event format
 */
export async function* convertStreamToAnthropicEvents(
  stream: AsyncIterable<string>,
  model: string
) {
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
            input_tokens: 0,
            output_tokens: 0,
          },
        },
      };
      messageStarted = true;
    }

    // Content block start (when first text arrives)
    if (!contentBlockStarted && chunk) {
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
    // Note: Apple Foundation Models streams plain strings (tokens/words)
    if (chunk) {
      yield {
        type: 'content_block_delta',
        index: 0,
        delta: {
          type: 'text_delta',
          text: chunk,
        },
      };
    }
  }

  // After stream completes, send final events
  // Content block stop (for text)
  if (contentBlockStarted) {
    yield {
      type: 'content_block_stop',
      index: 0,
    };
  }

  // Message delta (stop reason + usage)
  yield {
    type: 'message_delta',
    delta: {
      stop_reason: 'end_turn',
      stop_sequence: null,
    },
    usage: {
      output_tokens: 0,
    },
  };

  // Message stop
  yield {
    type: 'message_stop',
  };
}

/**
 * Generate unique message ID (Anthropic-compatible)
 */
function generateMessageId(): string {
  return genMessageId();
}
