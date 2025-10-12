/**
 * Apple Foundation Models Provider
 * Implements AIProvider interface for Apple Foundation Models using the AppleAdapter
 */

import type {
  MessageCreateParams,
  Message,
} from '@anthropic-ai/sdk/resources/messages';
import type { AIProvider, ModelInfo, HealthCheckResult } from '../types.js';
import { AppleAdapter } from '../../adapters/apple/index.js';
import { platform } from 'node:os';

export interface AppleProviderOptions {
  // Apple Foundation Models doesn't require configuration
}

export class AppleProvider implements AIProvider {
  readonly name = 'apple';

  private adapter: AppleAdapter;

  constructor(options: AppleProviderOptions = {}) {
    this.adapter = new AppleAdapter(options);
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
   * List models - Apple Foundation Models only has one default model
   */
  async listModels(): Promise<ModelInfo[]> {
    // Check if available first
    const available = await this.isAvailable();
    if (!available) {
      return [];
    }

    return [
      {
        id: 'apple-foundation-model',
        name: 'Apple Foundation Model',
        provider: 'apple',
        contextWindow: 4096, // Estimated, actual size may vary
        capabilities: {
          streaming: true,
          toolCalling: false, // Not yet supported via adapter
          vision: false, // Not yet supported via adapter
        },
      },
    ];
  }

  /**
   * Get model info - return default model info
   */
  async getModelInfo(modelId: string): Promise<ModelInfo | null> {
    const models = await this.listModels();
    return models.find(m => m.id === modelId) || null;
  }

  /**
   * Check if Apple Foundation Models is available
   */
  async isAvailable(): Promise<boolean> {
    // First check if we're on macOS
    if (platform() !== 'darwin') {
      return false;
    }

    // Then check if the package is available
    return this.adapter.isAvailable();
  }

  /**
   * Health check - verify Apple Foundation Models is available and ready
   */
  async healthCheck(): Promise<HealthCheckResult> {
    // Check platform first
    if (platform() !== 'darwin') {
      return {
        healthy: false,
        error: 'Apple Foundation Models is only available on macOS',
        details: {
          platform: platform(),
          hint: 'This provider requires macOS 15.0 (Sequoia) or later with Apple Silicon or Intel processor',
        },
      };
    }

    try {
      // Try to import the package
      const appleModels = await import('apple-foundation-models') as any;
      const model = appleModels.SystemLanguageModel.default;
      
      if (!model.isAvailable) {
        return {
          healthy: false,
          error: `Apple Foundation Models not available: ${model.availability}`,
          details: {
            availability: model.availability,
            hint: 'Check that Apple Intelligence is enabled and the model is downloaded',
          },
        };
      }

      return {
        healthy: true,
        details: {
          availability: model.availability,
          platform: platform(),
        },
      };
    } catch (error) {
      return {
        healthy: false,
        error: 'Apple Foundation Models package not installed',
        details: {
          hint: 'Run: npm install --optional apple-foundation-models',
          originalError: error instanceof Error ? error.message : String(error),
        },
      };
    }
  }

  /**
   * Get default model - returns the Apple Foundation Model
   */
  async getDefaultModel(): Promise<string | null> {
    const available = await this.isAvailable();
    return available ? 'apple-foundation-model' : null;
  }

  /**
   * Clean up resources
   */
  async cleanup(): Promise<void> {
    await this.adapter.cleanup();
  }
}
