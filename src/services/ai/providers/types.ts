/**
 * Provider abstraction layer types
 * Defines the interface that all AI providers must implement
 */

import type {
  MessageCreateParams,
  Message,
} from '@anthropic-ai/sdk/resources/messages';

/**
 * Information about an available model
 */
export interface ModelInfo {
  id: string;                  // Unique model identifier
  name: string;                // Display name
  provider: string;            // 'anthropic' | 'ollama' | 'apple'
  contextWindow?: number;      // Maximum context size
  maxTokens?: number;          // Maximum output tokens
  capabilities?: {
    streaming: boolean;        // Supports streaming responses
    toolCalling: boolean;      // Supports tool/function calling
    vision: boolean;           // Supports image inputs
  };
}

/**
 * Provider health check result
 */
export interface HealthCheckResult {
  healthy: boolean;
  error?: string;
  details?: Record<string, any>;
}

/**
 * Provider interface - all providers must implement this
 * Designed to match Anthropic SDK API for compatibility
 */
export interface AIProvider {
  /** Provider name identifier */
  readonly name: string;

  /**
   * Send a message and get a response
   * Must match Anthropic SDK's messages.create() signature
   */
  sendMessage(params: MessageCreateParams): Promise<Message>;

  /**
   * Stream a message response
   * Must yield Anthropic-compatible stream events
   */
  streamMessage(
    params: MessageCreateParams & { stream: true }
  ): AsyncIterable<any>;

  /**
   * List available models from this provider
   * Anthropic: Returns hardcoded list from ModelManager
   * Ollama: Returns dynamically discovered local models
   */
  listModels(): Promise<ModelInfo[]>;

  /**
   * Get information about a specific model
   * Returns null if model not found
   */
  getModelInfo(modelId: string): Promise<ModelInfo | null>;

  /**
   * Check if provider is available/configured
   */
  isAvailable(): Promise<boolean>;

  /**
   * Comprehensive health check
   */
  healthCheck(): Promise<HealthCheckResult>;

  /**
   * Get the default model for this provider
   * Returns null if no default model is available
   */
  getDefaultModel(): Promise<string | null>;
}
