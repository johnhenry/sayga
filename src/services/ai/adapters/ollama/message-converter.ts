/**
 * Ollama Message Converter
 * Converts between Anthropic and Ollama message formats
 */

import type { MessageCreateParams, Message } from '@anthropic-ai/sdk/resources/messages';
import type { ChatRequest, ChatResponse, Message as OllamaMessage } from 'ollama';
import { generateToolId as genToolId, generateMessageId as genMessageId } from '../../../../utils/id.js';

/**
 * Convert Anthropic MessageCreateParams to Ollama ChatRequest
 */
export function convertToOllamaRequest(params: MessageCreateParams): ChatRequest {
  const messages: OllamaMessage[] = [];

  // 1. Handle system prompt - convert to system message role
  if (params.system) {
    const systemContent = typeof params.system === 'string' 
      ? params.system 
      : params.system.map(block => block.type === 'text' ? block.text : '').join('\n');
    messages.push({
      role: 'system',
      content: systemContent,
    });
  }

  // 2. Convert each message
  for (const msg of params.messages) {
    // Handle simple text messages
    if (typeof msg.content === 'string') {
      messages.push({
        role: msg.role,
        content: msg.content,
      });
      continue;
    }

    // Handle complex content blocks
    const textBlocks = msg.content.filter((b) => b.type === 'text');
    const imageBlocks = msg.content.filter((b) => b.type === 'image');
    const toolUseBlocks = msg.content.filter((b) => b.type === 'tool_use');
    const toolResultBlocks = msg.content.filter((b) => b.type === 'tool_result');

    // Extract text content
    const text = textBlocks
      .map((b) => (b.type === 'text' ? b.text : ''))
      .join('\n')
      .trim();

    // Extract images
    const images: string[] = [];
    for (const block of imageBlocks) {
      if (block.type === 'image' && block.source.type === 'base64') {
        images.push(block.source.data);
      }
    }

    // Handle tool results - convert to tool role messages
    if (toolResultBlocks.length > 0) {
      for (const block of toolResultBlocks) {
        if (block.type === 'tool_result') {
          const content =
            typeof block.content === 'string'
              ? block.content
              : Array.isArray(block.content)
                ? block.content
                    .map((c) => (c.type === 'text' ? c.text : ''))
                    .join('\n')
                : JSON.stringify(block.content);

          messages.push({
            role: 'tool',
            content,
          });
        }
      }
      continue;
    }

    // Handle tool uses
    if (toolUseBlocks.length > 0) {
      const toolCalls = toolUseBlocks
        .map((b) => {
          if (b.type === 'tool_use') {
            return {
              function: {
                name: b.name,
                arguments: b.input,
              },
            };
          }
          return null;
        })
        .filter((tc): tc is NonNullable<typeof tc> => tc !== null);

      messages.push({
        role: msg.role,
        content: text || ' ', // Ollama requires content
        tool_calls: toolCalls as any,
      });
    } else if (text || images.length > 0) {
      // Regular message with text and/or images
      const message: OllamaMessage = {
        role: msg.role,
        content: text || ' ',
      };

      if (images.length > 0) {
        message.images = images;
      }

      messages.push(message);
    }
  }

  // 3. Build Ollama request
  return {
    model: params.model,
    messages,
    stream: params.stream,
    tools: params.tools ? convertTools(params.tools) : undefined,
    options: {
      temperature: params.temperature,
      top_p: params.top_p,
      top_k: params.top_k,
      num_predict: params.max_tokens,
      stop: params.stop_sequences,
    },
  };
}

/**
 * Convert Ollama ChatResponse to Anthropic Message
 */
export function convertToAnthropicMessage(
  response: ChatResponse,
  model: string
): Message {
  const content: any[] = [];

  // Add text content
  if (response.message.content) {
    content.push({
      type: 'text',
      text: response.message.content,
    });
  }

  // Add tool uses from tool_calls
  if (response.message.tool_calls) {
    for (const toolCall of response.message.tool_calls) {
      content.push({
        type: 'tool_use',
        id: generateToolId(),
        name: toolCall.function.name,
        input: toolCall.function.arguments,
      });
    }
  }

  // Map stop reason
  let stopReason: Message['stop_reason'] = 'end_turn';
  if (response.done_reason === 'stop') {
    stopReason = 'end_turn';
  } else if (response.done_reason === 'length') {
    stopReason = 'max_tokens';
  } else if (response.message.tool_calls && response.message.tool_calls.length > 0) {
    stopReason = 'tool_use';
  }

  return {
    id: generateMessageId(),
    type: 'message',
    role: 'assistant',
    content,
    model,
    stop_reason: stopReason,
    stop_sequence: null,
    usage: {
      input_tokens: response.prompt_eval_count || 0,
      output_tokens: response.eval_count || 0,
    },
  };
}

/**
 * Convert Anthropic tools to Ollama tools
 */
function convertTools(tools: any[]): any[] {
  return tools.map((tool) => ({
    type: 'function',
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.input_schema,
    },
  }));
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
