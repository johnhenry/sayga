/**
 * Prompt Cache Manager
 *
 * Manages API-level prompt caching to optimize costs and reduce latency.
 * Based on claude-code-architecture.md section 5.
 *
 * Features:
 * - Tracks cache creation tokens (writes)
 * - Tracks cache read tokens (hits)
 * - Per-model statistics
 * - Cost calculation
 * - ~90% cost reduction for cached content
 */

export interface UsageMetrics {
  inputTokens: number;
  outputTokens: number;
  cacheReadInputTokens: number;
  cacheCreationInputTokens: number;
  webSearchRequests?: number;
}

export interface ModelUsage {
  [modelId: string]: UsageMetrics;
}

export class PromptCacheManager {
  private usage: ModelUsage = {};

  /**
   * Record usage from API response
   */
  recordUsage(model: string, usage: {
    input_tokens: number;
    output_tokens: number;
    cache_read_input_tokens?: number;
    cache_creation_input_tokens?: number;
  }): void {
    if (!this.usage[model]) {
      this.usage[model] = {
        inputTokens: 0,
        outputTokens: 0,
        cacheReadInputTokens: 0,
        cacheCreationInputTokens: 0,
        webSearchRequests: 0
      };
    }

    const metrics = this.usage[model];
    metrics.inputTokens += usage.input_tokens;
    metrics.outputTokens += usage.output_tokens;
    metrics.cacheReadInputTokens += usage.cache_read_input_tokens || 0;
    metrics.cacheCreationInputTokens += usage.cache_creation_input_tokens || 0;
  }

  /**
   * Record web search request
   */
  recordWebSearch(model: string): void {
    if (!this.usage[model]) {
      this.usage[model] = {
        inputTokens: 0,
        outputTokens: 0,
        cacheReadInputTokens: 0,
        cacheCreationInputTokens: 0,
        webSearchRequests: 0
      };
    }

    this.usage[model].webSearchRequests = (this.usage[model].webSearchRequests || 0) + 1;
  }

  /**
   * Get usage summary
   */
  getUsageSummary(): string {
    if (Object.keys(this.usage).length === 0) {
      return 'Usage:                 0 input, 0 output, 0 cache read, 0 cache write';
    }

    const lines: string[] = ['Usage by model:'];

    for (const [model, metrics] of Object.entries(this.usage)) {
      const cost = this.calculateCost(model, metrics);
      const webSearch = metrics.webSearchRequests
        ? `, ${this.formatNumber(metrics.webSearchRequests)} web search`
        : '';

      lines.push(
        `  ${model.padStart(20)}: ` +
          `${this.formatNumber(metrics.inputTokens)} input, ` +
          `${this.formatNumber(metrics.outputTokens)} output, ` +
          `${this.formatNumber(metrics.cacheReadInputTokens)} cache read, ` +
          `${this.formatNumber(metrics.cacheCreationInputTokens)} cache write` +
          `${webSearch} (${this.formatCost(cost)})`
      );
    }

    return lines.join('\n');
  }

  /**
   * Format large numbers with commas
   */
  private formatNumber(num: number): string {
    return num.toLocaleString('en-US');
  }

  /**
   * Calculate cost in USD
   * Pricing varies by model - these are approximate
   */
  private calculateCost(model: string, metrics: UsageMetrics): number {
    // Pricing per 1M tokens (approximate)
    const pricing = this.getPricing(model);

    const inputCost = (metrics.inputTokens / 1_000_000) * pricing.input;
    const outputCost = (metrics.outputTokens / 1_000_000) * pricing.output;

    // Cache reads are much cheaper (typically 10% of input cost)
    const cacheReadCost = (metrics.cacheReadInputTokens / 1_000_000) * (pricing.input * 0.1);

    // Cache creation costs same as input
    const cacheWriteCost =
      (metrics.cacheCreationInputTokens / 1_000_000) * pricing.input;

    return inputCost + outputCost + cacheReadCost + cacheWriteCost;
  }

  /**
   * Get pricing for a model
   */
  private getPricing(model: string): { input: number; output: number } {
    // Sonnet pricing (per 1M tokens)
    if (model.includes('sonnet')) {
      return { input: 3.0, output: 15.0 };
    }

    // Opus pricing
    if (model.includes('opus')) {
      return { input: 15.0, output: 75.0 };
    }

    // Haiku pricing
    if (model.includes('haiku')) {
      return { input: 0.25, output: 1.25 };
    }

    // Default (Sonnet)
    return { input: 3.0, output: 15.0 };
  }

  /**
   * Format cost as currency
   */
  private formatCost(cost: number): string {
    if (cost < 0.01) {
      return '$' + cost.toFixed(4);
    }
    return '$' + cost.toFixed(2);
  }

  /**
   * Get cache hit rate
   */
  getCacheHitRate(model?: string): number {
    if (model) {
      const metrics = this.usage[model];
      if (!metrics) return 0;

      const totalRequests = metrics.inputTokens + metrics.cacheReadInputTokens;
      if (totalRequests === 0) return 0;

      return metrics.cacheReadInputTokens / totalRequests;
    }

    // Calculate across all models
    let totalCacheReads = 0;
    let totalInput = 0;

    for (const metrics of Object.values(this.usage)) {
      totalCacheReads += metrics.cacheReadInputTokens;
      totalInput += metrics.inputTokens;
    }

    const total = totalInput + totalCacheReads;
    return total === 0 ? 0 : totalCacheReads / total;
  }

  /**
   * Get cache savings (in tokens)
   */
  getCacheSavings(): number {
    let savings = 0;

    for (const metrics of Object.values(this.usage)) {
      // Cache reads cost ~10% of normal input tokens
      // So savings is ~90% of what would have been charged
      savings += metrics.cacheReadInputTokens * 0.9;
    }

    return Math.floor(savings);
  }

  /**
   * Reset all usage
   */
  reset(): void {
    this.usage = {};
  }

  /**
   * Get raw usage data
   */
  getRawUsage(): ModelUsage {
    return { ...this.usage };
  }

  /**
   * Get total tokens across all models
   */
  getTotalTokens(): {
    input: number;
    output: number;
    cacheRead: number;
    cacheWrite: number;
  } {
    let input = 0;
    let output = 0;
    let cacheRead = 0;
    let cacheWrite = 0;

    for (const metrics of Object.values(this.usage)) {
      input += metrics.inputTokens;
      output += metrics.outputTokens;
      cacheRead += metrics.cacheReadInputTokens;
      cacheWrite += metrics.cacheCreationInputTokens;
    }

    return { input, output, cacheRead, cacheWrite };
  }
}
