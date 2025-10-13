/**
 * Apple Foundation Models Adapter
 * Main adapter class that orchestrates message conversion and streaming
 */

import type {
  MessageCreateParams,
  Message,
} from '@anthropic-ai/sdk/resources/messages';
import { convertToAppleRequest, convertToAnthropicMessage } from './message-converter.js';
import { convertStreamToAnthropicEvents } from './stream-adapter.js';

export interface AppleAdapterOptions {
  // Apple Foundation Models doesn't require configuration options
}

/**
 * Type definitions for Apple Foundation Models
 * These will be dynamically imported only on macOS
 */
interface AppleLanguageModelSession {
  respond(prompt: string): Promise<{ content: string }>;
  streamResponse(prompt: string): AsyncIterable<{ content: string; done?: boolean }>;
  close(): Promise<void>;
}

interface AppleSystemLanguageModel {
  isAvailable: boolean;
  availability: string;
}

interface AppleInstructions {
  new(instructions: string): any;
}

interface AppleFoundationModels {
  SystemLanguageModel: {
    default: AppleSystemLanguageModel;
  };
  LanguageModelSession: {
    new(
      model?: AppleSystemLanguageModel,
      guardrails?: any,
      tools?: any[],
      instructions?: any
    ): AppleLanguageModelSession;
  };
  Instructions: AppleInstructions;
}

export class AppleAdapter {
  private appleModels?: AppleFoundationModels;
  private session?: AppleLanguageModelSession;

  constructor(options: AppleAdapterOptions = {}) {
    // Will initialize session lazily on first use
  }

  /**
   * Initialize Apple Foundation Models session
   */
  private async initSession(instructions?: string): Promise<AppleLanguageModelSession> {
    if (this.session) {
      return this.session;
    }

    // Dynamically import apple-foundation-models
    try {
      this.appleModels = await import('apple-foundation-models') as any;
    } catch (error) {
      throw new Error(
        'Apple Foundation Models not available. This package is only supported on macOS.'
      );
    }

    const model = this.appleModels!.SystemLanguageModel.default;
    
    if (!model.isAvailable) {
      throw new Error(
        `Apple Foundation Models not available: ${model.availability}`
      );
    }

    // Create session with optional instructions
    if (instructions) {
      const instructionsObj = new this.appleModels!.Instructions(instructions);
      this.session = new this.appleModels!.LanguageModelSession(
        model,
        undefined, // guardrails (use default)
        [], // tools
        instructionsObj
      );
    } else {
      this.session = new this.appleModels!.LanguageModelSession(model);
    }

    return this.session;
  }

  /**
   * Create a message (non-streaming)
   * Converts Anthropic format → Apple → back to Anthropic format
   */
  async createMessage(params: MessageCreateParams): Promise<Message> {
    // Convert Anthropic params to Apple request
    const appleRequest = convertToAppleRequest(params);

    // Initialize session with instructions
    const session = await this.initSession(appleRequest.instructions);

    // Call Apple API (non-streaming)
    const appleResponse = await session.respond(appleRequest.prompt);

    // Convert Apple response back to Anthropic format
    return convertToAnthropicMessage(appleResponse, params.model);
  }

  /**
   * Stream a message
   * Converts Anthropic format → Apple → Anthropic stream events
   */
  async *streamMessage(params: MessageCreateParams & { stream: true }) {
    // Convert Anthropic params to Apple request
    const appleRequest = convertToAppleRequest(params);

    // Initialize session with instructions
    const session = await this.initSession(appleRequest.instructions);

    // Call Apple streaming API
    const stream = session.streamResponse(appleRequest.prompt);

    // Convert Apple stream to Anthropic events
    yield* convertStreamToAnthropicEvents(stream, params.model);
  }

  /**
   * Check if Apple Foundation Models is available
   */
  async isAvailable(): Promise<boolean> {
    try {
      const appleModels = await import('apple-foundation-models') as any;
      const model = appleModels.SystemLanguageModel.default;
      return model.isAvailable;
    } catch (error) {
      return false;
    }
  }

  /**
   * Get the Apple model instance for direct access
   */
  async getModel(): Promise<AppleSystemLanguageModel | null> {
    try {
      if (!this.appleModels) {
        this.appleModels = await import('apple-foundation-models') as any;
      }
      return this.appleModels!.SystemLanguageModel.default;
    } catch (error) {
      return null;
    }
  }

  /**
   * Clean up session
   */
  async cleanup(): Promise<void> {
    if (this.session) {
      await this.session.close();
      this.session = undefined;
    }
  }
}
