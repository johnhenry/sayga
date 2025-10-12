/**
 * Ollama Adapter
 * Main adapter class that orchestrates message conversion and streaming
 */

import { Ollama } from 'ollama';
import type {
  MessageCreateParams,
  Message,
} from '@anthropic-ai/sdk/resources/messages';
import { convertToOllamaRequest, convertToAnthropicMessage } from './message-converter.js';
import { convertStreamToAnthropicEvents } from './stream-adapter.js';

export interface OllamaAdapterOptions {
  host?: string;
}

export class OllamaAdapter {
  private client: Ollama;

  constructor(options: OllamaAdapterOptions = {}) {
    this.client = new Ollama({
      host: options.host || 'http://127.0.0.1:11434',
    });
  }

  /**
   * Create a message (non-streaming)
   * Converts Anthropic format → Ollama → back to Anthropic format
   */
  async createMessage(params: MessageCreateParams): Promise<Message> {
    // Convert Anthropic params to Ollama request
    const ollamaRequest = convertToOllamaRequest(params);

    // Call Ollama API (non-streaming)
    const ollamaResponse = await this.client.chat({ ...ollamaRequest, stream: false });

    // Convert Ollama response back to Anthropic format
    return convertToAnthropicMessage(ollamaResponse, params.model);
  }

  /**
   * Stream a message
   * Converts Anthropic format → Ollama → Anthropic stream events
   */
  async *streamMessage(params: MessageCreateParams & { stream: true }) {
    // Convert Anthropic params to Ollama request (with stream: true)
    const ollamaRequest = convertToOllamaRequest({ ...params, stream: true });

    // Call Ollama streaming API
    const stream = await this.client.chat({ ...ollamaRequest, stream: true });

    // Convert Ollama stream to Anthropic events
    yield* convertStreamToAnthropicEvents(stream, params.model);
  }

  /**
   * Get Ollama client for direct access (e.g., listing models)
   */
  getClient(): Ollama {
    return this.client;
  }
}
