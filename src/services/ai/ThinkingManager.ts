/**
 * Thinking Manager
 *
 * Manages Extended Thinking modes including:
 * - UltraThink mode (31,999 tokens)
 * - API thinking budgets (1,024 tokens)
 *
 * Based on claude-code-architecture.md sections 3 and 4.
 */

export interface ThinkingConfig {
  ultraThinkEnabled: boolean;
  apiThinkingBudget: number;
  alwaysThinkingEnabled: boolean;
}

export interface ThinkingBlock {
  type: 'thinking' | 'redacted_thinking';
  thinking?: string;
}

export class ThinkingManager {
  private static readonly ULTRATHINK_BUDGET = 31999;
  private static readonly API_THINKING_BUDGET = 1024;
  private static readonly ULTRATHINK_PATTERN = /\bultrathink\b/gi;

  /**
   * Rainbow colors for UltraThink mode
   */
  static readonly RAINBOW_COLORS = [
    'rainbow_red',
    'rainbow_orange',
    'rainbow_yellow',
    'rainbow_green',
    'rainbow_blue',
    'rainbow_indigo',
    'rainbow_violet'
  ];

  static readonly RAINBOW_SHIMMER_COLORS = [
    'rainbow_red_shimmer',
    'rainbow_orange_shimmer',
    'rainbow_yellow_shimmer',
    'rainbow_green_shimmer',
    'rainbow_blue_shimmer',
    'rainbow_indigo_shimmer',
    'rainbow_violet_shimmer'
  ];

  /**
   * Check if UltraThink mode should be enabled
   */
  static shouldEnableUltraThink(prompt: string, model: string): boolean {
    // Check for ultrathink keyword
    if (ThinkingManager.ULTRATHINK_PATTERN.test(prompt)) {
      return true;
    }

    // Default for claude-sonnet-4-5
    if (model.includes('claude-sonnet-4-5')) {
      return true;
    }

    return false;
  }

  /**
   * Get thinking budget for a request
   */
  static getThinkingBudget(
    config: ThinkingConfig,
    prompt: string,
    model: string
  ): number {
    // Check for UltraThink mode
    if (
      config.ultraThinkEnabled ||
      ThinkingManager.shouldEnableUltraThink(prompt, model)
    ) {
      return ThinkingManager.ULTRATHINK_BUDGET;
    }

    // Check env override
    const maxThinkingTokens = process.env.MAX_THINKING_TOKENS;
    if (maxThinkingTokens) {
      const parsed = parseInt(maxThinkingTokens, 10);
      if (!isNaN(parsed) && parsed > 0) {
        return parsed;
      }
    }

    // Use API thinking budget
    if (config.apiThinkingBudget > 0) {
      return config.apiThinkingBudget;
    }

    return 0;
  }

  /**
   * Check if messages contain thinking blocks
   */
  static hasThinkingContent(messages: Array<{ role: string; content: any }>): boolean {
    for (const message of messages) {
      if (message.role === 'assistant' && Array.isArray(message.content)) {
        for (const block of message.content) {
          if (
            typeof block === 'object' &&
            block !== null &&
            'type' in block &&
            (block.type === 'thinking' || block.type === 'redacted_thinking')
          ) {
            return true;
          }
        }
      }
    }
    return false;
  }

  /**
   * Build thinking parameters for API request
   */
  static buildThinkingParams(
    config: ThinkingConfig,
    messages: Array<{ role: string; content: any }>,
    prompt: string,
    model: string
  ): { thinking?: { type: string; budget_tokens: number } } {
    const budget = ThinkingManager.getThinkingBudget(config, prompt, model);

    // Skip if budget is 0
    if (budget === 0 && !config.alwaysThinkingEnabled) {
      return {};
    }

    // Check if messages already have thinking
    const hasThinking = ThinkingManager.hasThinkingContent(messages);

    // Return thinking parameters
    if (hasThinking || config.alwaysThinkingEnabled || budget > 0) {
      return {
        thinking: {
          type: 'enabled',
          budget_tokens: budget || ThinkingManager.API_THINKING_BUDGET
        }
      };
    }

    return {};
  }

  /**
   * Get default config
   */
  static getDefaultConfig(): ThinkingConfig {
    const alwaysEnabled = process.env.ALWAYS_THINKING_ENABLED === 'true';

    return {
      ultraThinkEnabled: false,
      apiThinkingBudget: ThinkingManager.API_THINKING_BUDGET,
      alwaysThinkingEnabled: alwaysEnabled
    };
  }

  /**
   * Extract thinking blocks from response
   */
  static extractThinkingBlocks(content: any[]): ThinkingBlock[] {
    const blocks: ThinkingBlock[] = [];

    for (const item of content) {
      if (
        typeof item === 'object' &&
        item !== null &&
        'type' in item &&
        (item.type === 'thinking' || item.type === 'redacted_thinking')
      ) {
        blocks.push(item as ThinkingBlock);
      }
    }

    return blocks;
  }

  /**
   * Format thinking for display
   */
  static formatThinking(blocks: ThinkingBlock[]): string {
    if (blocks.length === 0) {
      return '';
    }

    const lines: string[] = ['', '=== Thinking ===', ''];

    for (const block of blocks) {
      if (block.type === 'redacted_thinking') {
        lines.push('[Thinking redacted]');
      } else if (block.thinking) {
        lines.push(block.thinking);
      }
    }

    lines.push('', '=== End Thinking ===', '');
    return lines.join('\n');
  }
}
