import Anthropic from '@anthropic-ai/sdk';
import type { MessageCreateParams, Message, MessageParam, Tool } from '@anthropic-ai/sdk/resources/messages';
import { errorHandler } from '../errors/index.js';
import { DEFAULT_MAX_TOKENS, DEFAULT_MODEL } from './constants.js';
import type { AIProvider } from './providers/types.js';
import { AnthropicProvider } from './providers/anthropic/AnthropicProvider.js';
import { OllamaProvider } from './providers/ollama/OllamaProvider.js';
import { AppleProvider } from './providers/apple/AppleProvider.js';

/**
 * Legacy options interface for backward compatibility
 * @deprecated Use AIClient(provider) constructor instead
 */
export interface AIClientOptions {
  apiKey?: string;
  baseURL?: string;
  provider?: 'anthropic' | 'ollama' | 'apple';
  ollamaHost?: string;
}

export interface ToolExecutor {
  execute: (name: string, input: Record<string, any>) => Promise<{ success: boolean; output?: string; error?: string }>;
}

export interface TokenUsage {
  input_tokens: number;
  output_tokens: number;
}

export interface StreamCallbacks {
  onText?: (text: string) => void;
  onToolUse?: (toolName: string, toolInput: any) => void;
  onToolResult?: (toolName: string, result: string, toolResult?: { success: boolean; output?: string; error?: string }) => void;
  onUsage?: (usage: TokenUsage) => void;
}

export class AIClient {
  private provider: AIProvider;
  private toolExecutor?: ToolExecutor;

  /**
   * Create an AI client
   * @param providerOrOptions - Either an AIProvider instance (preferred) or legacy AIClientOptions
   */
  constructor(providerOrOptions: AIProvider | AIClientOptions) {
    // New way: pass provider directly
    if ('sendMessage' in providerOrOptions && 'streamMessage' in providerOrOptions) {
      this.provider = providerOrOptions as AIProvider;
    } else {
      // Legacy way: construct provider from options (backward compatibility)
      const options = providerOrOptions as AIClientOptions;
      const providerType = options.provider || 'anthropic';

      if (providerType === 'ollama') {
        this.provider = new OllamaProvider({
          host: options.ollamaHost,
        });
      } else if (providerType === 'apple') {
        this.provider = new AppleProvider();
      } else {
        // Default to Anthropic
        if (!options.apiKey) {
          throw new Error('API key is required for Anthropic provider');
        }
        this.provider = new AnthropicProvider({
          apiKey: options.apiKey,
          baseURL: options.baseURL,
        });
      }
    }
  }

  /**
   * Get current provider name
   */
  getProviderName(): string {
    return this.provider.name;
  }

  /**
   * Get current provider instance (for direct provider access)
   */
  getProvider(): AIProvider {
    return this.provider;
  }

  /**
   * Set tool executor
   */
  setToolExecutor(executor: ToolExecutor): void {
    this.toolExecutor = executor;
  }

  /**
   * Send a message and get a response (with retry logic)
   */
  async sendMessage(params: MessageCreateParams): Promise<Message> {
    return errorHandler.executeWithRetry(
      () => this.provider.sendMessage(params),
      `${this.provider.name}-api-messages`
    );
  }

  /**
   * Send a message with streaming (with retry logic)
   */
  async *streamMessage(params: MessageCreateParams): AsyncGenerator<string> {
    const stream = await errorHandler.executeWithRetry(
      () => this.provider.streamMessage({
        ...params,
        stream: true,
      }),
      `${this.provider.name}-api-stream`
    );

    try {
      for await (const chunk of stream) {
        if (chunk.type === 'content_block_delta') {
          if (chunk.delta.type === 'text_delta') {
            yield chunk.delta.text;
          }
        }
      }
    } catch (error) {
      // Normalize and re-throw streaming errors
      throw errorHandler.normalizeError(error);
    }
  }

  /**
   * Simple text prompt (convenience method)
   */
  async prompt(
    text: string,
    model: string = DEFAULT_MODEL,
    systemPrompt?: string
  ): Promise<string> {
    const response = await this.sendMessage({
      model,
      max_tokens: DEFAULT_MAX_TOKENS,
      messages: [{ role: 'user', content: text }],
      system: systemPrompt,
    });

    const textContent = response.content.find((c) => c.type === 'text');
    return textContent && textContent.type === 'text' ? textContent.text : '';
  }

  /**
   * Stream a text prompt
   */
  async *streamPrompt(
    text: string,
    model: string = DEFAULT_MODEL,
    systemPrompt?: string
  ): AsyncGenerator<string> {
    yield* this.streamMessage({
      model,
      max_tokens: DEFAULT_MAX_TOKENS,
      messages: [{ role: 'user', content: text }],
      system: systemPrompt,
    });
  }

  /**
   * Stream with tool support - handles tool use automatically
   */
  async *streamWithTools(
    messages: MessageParam[],
    tools: Tool[],
    model: string = DEFAULT_MODEL,
    systemPrompt?: string,
    callbacks?: StreamCallbacks
  ): AsyncGenerator<string> {
    const conversationMessages = [...messages];
    let continueLoop = true;

    while (continueLoop) {
      // Create stream with tools (with retry logic)
      const stream = await errorHandler.executeWithRetry(
        () => this.provider.streamMessage({
          model,
          max_tokens: DEFAULT_MAX_TOKENS,
          system: systemPrompt,
          messages: conversationMessages,
          tools: tools.length > 0 ? tools : undefined,
          stream: true,
        }),
        `${this.provider.name}-api-stream-tools`
      );

      let currentText = '';
      const toolUses: Array<{ id: string; name: string; input: any }> = [];
      let stopReason: string | null = null;
      let usage: TokenUsage | null = null;

      // Process stream with error handling
      try {
        for await (const chunk of stream) {
          if (chunk.type === 'content_block_start') {
            if (chunk.content_block.type === 'tool_use') {
              toolUses.push({
                id: chunk.content_block.id,
                name: chunk.content_block.name,
                input: {},
              });
            }
          } else if (chunk.type === 'content_block_delta') {
            if (chunk.delta.type === 'text_delta') {
              currentText += chunk.delta.text;
              yield chunk.delta.text;
              callbacks?.onText?.(chunk.delta.text);
            } else if (chunk.delta.type === 'input_json_delta') {
              // Accumulate tool input
              const lastTool = toolUses[toolUses.length - 1];
              if (lastTool) {
                if (typeof lastTool.input === 'string') {
                  lastTool.input += chunk.delta.partial_json;
                } else {
                  lastTool.input = chunk.delta.partial_json;
                }
              }
            }
          } else if (chunk.type === 'message_delta') {
            if (chunk.delta.stop_reason) {
              stopReason = chunk.delta.stop_reason;
            }
            // Capture token usage from message_delta
            if (chunk.usage) {
              usage = {
                input_tokens: chunk.usage.input_tokens || 0,
                output_tokens: chunk.usage.output_tokens || 0,
              };
            }
          } else if (chunk.type === 'message_stop') {
            // Final usage data may come in message_stop
            if (chunk.usage) {
              usage = {
                input_tokens: chunk.usage.input_tokens || 0,
                output_tokens: chunk.usage.output_tokens || 0,
              };
            }
          }
        }

        // Emit usage data if we captured it
        if (usage && callbacks?.onUsage) {
          callbacks.onUsage(usage);
        }
      } catch (error) {
        // Normalize and re-throw streaming errors
        throw errorHandler.normalizeError(error);
      }

      // If we have tool uses, execute them
      if (toolUses.length > 0 && this.toolExecutor) {
        // Parse tool inputs
        for (const toolUse of toolUses) {
          if (typeof toolUse.input === 'string') {
            try {
              toolUse.input = JSON.parse(toolUse.input);
            } catch {
              // Keep as string if parse fails
            }
          }
        }

        // Add assistant message with tool uses to conversation
        const assistantContent: any[] = [];
        if (currentText) {
          assistantContent.push({ type: 'text', text: currentText });
        }
        for (const toolUse of toolUses) {
          assistantContent.push({
            type: 'tool_use',
            id: toolUse.id,
            name: toolUse.name,
            input: toolUse.input,
          });
          callbacks?.onToolUse?.(toolUse.name, toolUse.input);
        }

        conversationMessages.push({
          role: 'assistant',
          content: assistantContent,
        });

        // Execute tools and add results with error handling
        const toolResults: any[] = [];
        for (const toolUse of toolUses) {
          try {
            const result = await this.toolExecutor.execute(toolUse.name, toolUse.input);

            const resultContent = result.success
              ? result.output || 'Success'
              : `Error: ${result.error || 'Unknown error'}`;

            toolResults.push({
              type: 'tool_result',
              tool_use_id: toolUse.id,
              content: resultContent,
            });

            callbacks?.onToolResult?.(toolUse.name, resultContent, result);
          } catch (error) {
            // Handle tool execution errors gracefully
            const normalizedError = errorHandler.normalizeError(error);
            const errorMessage = errorHandler.formatError(normalizedError);

            toolResults.push({
              type: 'tool_result',
              tool_use_id: toolUse.id,
              content: `Tool execution failed: ${errorMessage}`,
              is_error: true,
            });

            callbacks?.onToolResult?.(toolUse.name, errorMessage, { success: false, error: errorMessage });
          }
        }

        conversationMessages.push({
          role: 'user',
          content: toolResults,
        });

        // Continue loop to get next response
        continueLoop = true;
      } else {
        // No tool uses, we're done
        continueLoop = false;
      }
    }
  }
}
