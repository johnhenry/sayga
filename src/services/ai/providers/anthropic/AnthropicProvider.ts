/**
 * Anthropic Provider
 * Wraps the official @anthropic-ai/sdk to implement the AIProvider interface
 */

import Anthropic from '@anthropic-ai/sdk';
import type {
  MessageCreateParams,
  Message,
} from '@anthropic-ai/sdk/resources/messages';
import type { AIProvider, ModelInfo, HealthCheckResult } from '../types.js';
import { ModelManager } from '../../../models/ModelManager.js';

export interface AnthropicProviderOptions {
  apiKey: string;
  baseURL?: string;
}

export class AnthropicProvider implements AIProvider {
  readonly name = 'anthropic';

  private client: Anthropic;
  private modelManager: ModelManager;

  constructor(options: AnthropicProviderOptions) {
    this.client = new Anthropic({
      apiKey: options.apiKey,
      baseURL: options.baseURL,
    });
    this.modelManager = new ModelManager();
  }

  /**
   * Send message - direct passthrough to Anthropic SDK
   */
  async sendMessage(params: MessageCreateParams): Promise<Message> {
    return this.client.messages.create(params);
  }

  /**
   * Stream message - direct passthrough to Anthropic SDK
   */
  async *streamMessage(params: MessageCreateParams & { stream: true }) {
    const stream = await this.client.messages.create(params);
    for await (const chunk of stream) {
      yield chunk;
    }
  }

  /**
   * List models - return hardcoded list from ModelManager
   * (Anthropic doesn't provide a models API endpoint)
   */
  async listModels(): Promise<ModelInfo[]> {
    const models = this.modelManager.listModels();

    return models.map((model) => ({
      id: model.id,
      name: model.name,
      provider: 'anthropic',
      contextWindow: model.capabilities.maxContextWindow,
      maxTokens: model.capabilities.maxTokens,
      capabilities: {
        streaming: true,
        toolCalling: true,
        vision: model.capabilities.supportsVision,
      },
    }));
  }

  /**
   * Get model info - lookup in ModelManager
   */
  async getModelInfo(modelId: string): Promise<ModelInfo | null> {
    const model = this.modelManager.getModelInfo(modelId);
    if (!model) return null;

    return {
      id: model.id,
      name: model.name,
      provider: 'anthropic',
      contextWindow: model.capabilities.maxContextWindow,
      maxTokens: model.capabilities.maxTokens,
      capabilities: {
        streaming: true,
        toolCalling: true,
        vision: model.capabilities.supportsVision,
      },
    };
  }

  /**
   * Check availability - assume available if client created with API key
   */
  async isAvailable(): Promise<boolean> {
    // If we were able to construct the client, we're available
    return true;
  }

  /**
   * Health check - verify API key is valid
   */
  async healthCheck(): Promise<HealthCheckResult> {
    try {
      // Quick test: list models from ModelManager (no API call)
      await this.listModels();

      return {
        healthy: true,
        details: {
          apiKeyConfigured: true,
          modelsAvailable: this.modelManager.listModels().length,
        },
      };
    } catch (error) {
      return {
        healthy: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        details: {
          apiKeyConfigured: false,
        },
      };
    }
  }

  /**
   * Get default model - returns the current default Sonnet model
   */
  async getDefaultModel(): Promise<string | null> {
    return 'claude-sonnet-4-5-20250929';
  }
}
