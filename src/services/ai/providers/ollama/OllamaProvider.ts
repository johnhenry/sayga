/**
 * Ollama Provider
 * Implements AIProvider interface for Ollama using the OllamaAdapter
 */

import type {
  MessageCreateParams,
  Message,
} from '@anthropic-ai/sdk/resources/messages';
import type { AIProvider, ModelInfo, HealthCheckResult } from '../types.js';
import { OllamaAdapter } from '../../adapters/ollama/index.js';

export interface OllamaProviderOptions {
  host?: string;
}

export class OllamaProvider implements AIProvider {
  readonly name = 'ollama';

  private adapter: OllamaAdapter;

  constructor(options: OllamaProviderOptions = {}) {
    this.adapter = new OllamaAdapter(options);
  }

  /**
   * Send message - uses adapter to convert formats
   */
  async sendMessage(params: MessageCreateParams): Promise<Message> {
    return this.adapter.createMessage(params);
  }

  /**
   * Stream message - uses adapter to convert stream events
   */
  async *streamMessage(params: MessageCreateParams & { stream: true }) {
    yield* this.adapter.streamMessage(params);
  }

  /**
   * List models - dynamically fetch from Ollama
   */
  async listModels(): Promise<ModelInfo[]> {
    try {
      const client = this.adapter.getClient();
      const response = await client.list();

      return response.models.map((model) => ({
        id: model.name,
        name: model.name,
        provider: 'ollama',
        contextWindow: model.details?.parameter_size
          ? this.estimateContextWindow(model.details.parameter_size)
          : undefined,
        capabilities: {
          streaming: true,
          toolCalling: true, // Most modern Ollama models support tools
          vision: model.name.includes('vision') || model.name.includes('llava'),
        },
      }));
    } catch (error) {
      // If Ollama isn't running or accessible, return empty list
      return [];
    }
  }

  /**
   * Get model info - fetch specific model details
   */
  async getModelInfo(modelId: string): Promise<ModelInfo | null> {
    try {
      const client = this.adapter.getClient();
      const response = await client.show({ name: modelId });

      return {
        id: modelId,
        name: modelId,
        provider: 'ollama',
        contextWindow: response.details?.parameter_size
          ? this.estimateContextWindow(response.details.parameter_size)
          : undefined,
        capabilities: {
          streaming: true,
          toolCalling: true,
          vision: modelId.includes('vision') || modelId.includes('llava'),
        },
      };
    } catch (error) {
      return null;
    }
  }

  /**
   * Check if Ollama is available
   */
  async isAvailable(): Promise<boolean> {
    try {
      const client = this.adapter.getClient();
      await client.list();
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Health check - verify Ollama is running and has models
   */
  async healthCheck(): Promise<HealthCheckResult> {
    try {
      const client = this.adapter.getClient();
      const response = await client.list();

      return {
        healthy: true,
        details: {
          modelsAvailable: response.models.length,
          models: response.models.map((m) => m.name),
        },
      };
    } catch (error) {
      return {
        healthy: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        details: {
          hint: 'Is Ollama running? Try: ollama serve',
        },
      };
    }
  }

  /**
   * Get default model - returns the first available model or null
   */
  async getDefaultModel(): Promise<string | null> {
    const models = await this.listModels();
    return models.length > 0 ? models[0].id : null;
  }

  /**
   * Estimate context window based on parameter size
   * This is a rough heuristic
   */
  private estimateContextWindow(parameterSize: string): number {
    // Extract number from strings like "7B", "13B", "70B"
    const match = parameterSize.match(/(\d+)B/i);
    if (!match) return 4096; // Default fallback

    const billions = parseInt(match[1], 10);

    // Rough estimates based on typical model sizes
    if (billions <= 7) return 4096;
    if (billions <= 13) return 8192;
    if (billions <= 34) return 16384;
    return 32768; // 70B+ models typically have large contexts
  }
}
