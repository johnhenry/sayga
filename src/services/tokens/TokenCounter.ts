/**
 * Token counting service using tiktoken
 * Provides accurate token counts for Claude models
 */

import { Tiktoken, getEncoding } from 'js-tiktoken';

/**
 * Model to encoding mapping
 * Claude models use cl100k_base encoding (same as GPT-4)
 */
const MODEL_ENCODING_MAP: Record<string, string> = {
  'claude-3-opus': 'cl100k_base',
  'claude-3-sonnet': 'cl100k_base',
  'claude-3-haiku': 'cl100k_base',
  'claude-3-5-sonnet': 'cl100k_base',
  'claude-3-5-haiku': 'cl100k_base',
  'claude-opus-4': 'cl100k_base',
  'claude-sonnet-4': 'cl100k_base',
  'claude-sonnet-4-5': 'cl100k_base',
};

/**
 * Default encoding for Claude models
 */
const DEFAULT_ENCODING = 'cl100k_base';

export interface TokenCountResult {
  tokens: number;
  characters: number;
}

export interface MessageTokenCount {
  role: string;
  contentTokens: number;
  overhead: number; // Tokens for role markers and formatting
  total: number;
}

export class TokenCounter {
  private encoding: Tiktoken | null = null;
  private model: string;

  // Token pricing per 1M tokens (as of 2025)
  private static readonly PRICING = {
    'claude-sonnet-4-5-20250929': { input: 3.0, output: 15.0 },
    'claude-3-5-sonnet-20241022': { input: 3.0, output: 15.0 },
    'claude-opus-4-20250514': { input: 15.0, output: 75.0 },
    'claude-3-5-haiku-20241022': { input: 0.8, output: 4.0 },
  } as const;

  constructor(model: string = 'claude-3-5-sonnet-20241022') {
    this.model = model;
    this.initializeEncoding();
  }

  /**
   * Initialize the tiktoken encoding
   */
  private initializeEncoding(): void {
    try {
      // Find the encoding name for this model
      const encodingName = this.getEncodingForModel(this.model);
      this.encoding = getEncoding(encodingName);
    } catch (error) {
      console.error('[TokenCounter] Failed to initialize encoding:', error);
      // Fallback to default encoding
      try {
        this.encoding = getEncoding(DEFAULT_ENCODING);
      } catch (fallbackError) {
        console.error('[TokenCounter] Failed to initialize fallback encoding:', fallbackError);
      }
    }
  }

  /**
   * Get the encoding name for a given model
   */
  private getEncodingForModel(model: string): string {
    // Check exact match first
    if (MODEL_ENCODING_MAP[model]) {
      return MODEL_ENCODING_MAP[model];
    }

    // Check partial matches (e.g., model string contains "opus", "sonnet", etc.)
    for (const [key, encoding] of Object.entries(MODEL_ENCODING_MAP)) {
      if (model.includes(key.replace('claude-', ''))) {
        return encoding;
      }
    }

    // Default to cl100k_base for all Claude models
    return DEFAULT_ENCODING;
  }

  /**
   * Count tokens in a text string
   */
  countTokens(text: string): TokenCountResult {
    if (!this.encoding) {
      // Fallback: rough estimate (4 chars ≈ 1 token)
      const estimated = Math.ceil(text.length / 4);
      return {
        tokens: estimated,
        characters: text.length,
      };
    }

    try {
      const tokens = this.encoding.encode(text);
      return {
        tokens: tokens.length,
        characters: text.length,
      };
    } catch (error) {
      console.error('[TokenCounter] Error counting tokens:', error);
      // Fallback to character-based estimate
      const estimated = Math.ceil(text.length / 4);
      return {
        tokens: estimated,
        characters: text.length,
      };
    }
  }

  /**
   * Count tokens in a message (including role overhead)
   * Messages have additional tokens for formatting (role markers, etc.)
   */
  countMessageTokens(role: string, content: string): MessageTokenCount {
    const contentResult = this.countTokens(content);

    // Anthropic message format overhead:
    // - Role token (1 token)
    // - Formatting tokens (~3-4 tokens per message)
    // This is an approximation based on Claude's message format
    const overhead = 4;

    return {
      role,
      contentTokens: contentResult.tokens,
      overhead,
      total: contentResult.tokens + overhead,
    };
  }

  /**
   * Count tokens for multiple messages
   * Returns total tokens including all message overhead
   */
  countMessagesTokens(messages: Array<{ role: string; content: string }>): number {
    let total = 0;

    for (const message of messages) {
      const messageCount = this.countMessageTokens(message.role, message.content);
      total += messageCount.total;
    }

    // Add overhead for message array formatting (~10 tokens)
    const arrayOverhead = 10;

    return total + arrayOverhead;
  }

  /**
   * Count tokens in Anthropic message format
   * Handles both string content and content block arrays
   * Returns a result object with tokens and characters
   */
  countMessages(messages: Array<{ role: string; content: string | any }>): TokenCountResult {
    let totalTokens = 0;
    let totalChars = 0;

    for (const message of messages) {
      // Count role tokens (approximately 4 tokens per message for role + formatting)
      totalTokens += 4;

      // Count content tokens
      if (typeof message.content === 'string') {
        const result = this.countTokens(message.content);
        totalTokens += result.tokens;
        totalChars += result.characters;
      } else if (Array.isArray(message.content)) {
        // Handle content blocks
        for (const block of message.content) {
          if (block.type === 'text' && block.text) {
            const result = this.countTokens(block.text);
            totalTokens += result.tokens;
            totalChars += result.characters;
          } else if (block.type === 'tool_use') {
            // Estimate tool use block tokens
            const toolJson = JSON.stringify(block);
            const result = this.countTokens(toolJson);
            totalTokens += result.tokens;
          } else if (block.type === 'tool_result') {
            // Estimate tool result block tokens
            const resultText = typeof block.content === 'string' ? block.content : JSON.stringify(block.content);
            const result = this.countTokens(resultText);
            totalTokens += result.tokens;
          }
        }
      }
    }

    return {
      tokens: totalTokens,
      characters: totalChars,
    };
  }

  /**
   * Count tokens in system prompt
   * System prompts have slightly different overhead
   */
  countSystemPromptTokens(systemPrompt: string): number {
    const result = this.countTokens(systemPrompt);
    // System prompt overhead (~5 tokens)
    const overhead = 5;
    return result.tokens + overhead;
  }

  /**
   * Count total tokens for a complete API request
   * Includes messages, system prompt, and all overhead
   */
  countRequestTokens(
    messages: Array<{ role: string; content: string }>,
    systemPrompt?: string
  ): {
    messagesTokens: number;
    systemPromptTokens: number;
    totalTokens: number;
  } {
    const messagesTokens = this.countMessagesTokens(messages);
    const systemPromptTokens = systemPrompt ? this.countSystemPromptTokens(systemPrompt) : 0;

    return {
      messagesTokens,
      systemPromptTokens,
      totalTokens: messagesTokens + systemPromptTokens,
    };
  }

  /**
   * Check if a text would exceed a token limit
   */
  wouldExceedLimit(text: string, limit: number): boolean {
    const result = this.countTokens(text);
    return result.tokens > limit;
  }

  /**
   * Truncate text to fit within a token limit
   * Returns truncated text and actual token count
   */
  truncateToLimit(text: string, limit: number): { text: string; tokens: number } {
    if (!this.encoding) {
      // Fallback: character-based truncation
      const maxChars = limit * 4; // Rough estimate
      if (text.length <= maxChars) {
        return { text, tokens: Math.ceil(text.length / 4) };
      }
      const truncated = text.slice(0, maxChars);
      return { text: truncated, tokens: limit };
    }

    try {
      const tokens = this.encoding.encode(text);

      if (tokens.length <= limit) {
        return { text, tokens: tokens.length };
      }

      // Truncate tokens and decode back to text
      const truncatedTokens = tokens.slice(0, limit);
      const truncatedText = this.encoding.decode(truncatedTokens);

      return {
        text: truncatedText,
        tokens: limit,
      };
    } catch (error) {
      console.error('[TokenCounter] Error truncating text:', error);
      // Fallback
      const maxChars = limit * 4;
      const truncated = text.slice(0, maxChars);
      return { text: truncated, tokens: limit };
    }
  }

  /**
   * Get the current model
   */
  getModel(): string {
    return this.model;
  }

  /**
   * Update the model and reinitialize encoding
   */
  setModel(model: string): void {
    if (model !== this.model) {
      this.model = model;
      this.free(); // Free old encoding
      this.initializeEncoding();
    }
  }

  /**
   * Calculate estimated cost based on token count
   */
  calculateCost(inputTokens: number, outputTokens: number = 0): number {
    const pricing = this.getPricing();
    const inputCost = (inputTokens / 1_000_000) * pricing.input;
    const outputCost = (outputTokens / 1_000_000) * pricing.output;
    return inputCost + outputCost;
  }

  /**
   * Get pricing for current model
   */
  private getPricing(): { input: number; output: number } {
    // Find matching pricing
    for (const [modelPattern, pricing] of Object.entries(TokenCounter.PRICING)) {
      if (this.model.includes(modelPattern) || modelPattern.includes(this.model)) {
        return pricing;
      }
    }

    // Default to Sonnet pricing if model not found
    return TokenCounter.PRICING['claude-sonnet-4-5-20250929'];
  }

  /**
   * Get token limit for current model
   */
  getTokenLimit(): number {
    if (this.model.includes('opus')) {
      return 200000; // Claude Opus 4: 200k context
    } else if (this.model.includes('sonnet')) {
      return 200000; // Claude Sonnet 4.5: 200k context
    } else if (this.model.includes('haiku')) {
      return 200000; // Claude Haiku 3.5: 200k context
    }

    // Default
    return 200000;
  }

  /**
   * Check if token count is approaching limit
   */
  isApproachingLimit(tokens: number, threshold: number = 0.9): boolean {
    const limit = this.getTokenLimit();
    return tokens >= limit * threshold;
  }

  /**
   * Get remaining tokens
   */
  getRemainingTokens(usedTokens: number): number {
    const limit = this.getTokenLimit();
    return Math.max(0, limit - usedTokens);
  }

  /**
   * Format token count for display
   */
  formatTokenCount(tokens: number): string {
    if (tokens >= 1000000) {
      return `${(tokens / 1000000).toFixed(2)}M`;
    } else if (tokens >= 1000) {
      return `${(tokens / 1000).toFixed(1)}K`;
    }
    return tokens.toString();
  }

  /**
   * Format cost for display
   */
  formatCost(cost: number): string {
    if (cost < 0.01) {
      return `$${(cost * 100).toFixed(2)}c`;
    }
    return `$${cost.toFixed(4)}`;
  }

  /**
   * Check if using actual tiktoken or estimation
   */
  isUsingTiktoken(): boolean {
    return this.encoding !== null;
  }

  /**
   * Free the encoding resources
   * Call this when done to release memory
   */
  free(): void {
    if (this.encoding) {
      try {
        this.encoding.free();
      } catch (error) {
        console.error('[TokenCounter] Error freeing encoding:', error);
      }
      this.encoding = null;
    }
  }

  /**
   * Alias for free() to match old interface
   */
  dispose(): void {
    this.free();
  }
}

/**
 * Create a singleton instance for the default model
 */
let defaultInstance: TokenCounter | null = null;

export function getTokenCounter(model?: string): TokenCounter {
  if (model) {
    return new TokenCounter(model);
  }

  if (!defaultInstance) {
    defaultInstance = new TokenCounter();
  }

  return defaultInstance;
}

/**
 * Convenience function for quick token counting
 */
export function countTokens(text: string, model?: string): TokenCountResult {
  const counter = getTokenCounter(model);
  return counter.countTokens(text);
}
