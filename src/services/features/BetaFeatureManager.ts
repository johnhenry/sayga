/**
 * Beta Feature Manager
 *
 * Sophisticated beta feature flag system for experimental capabilities.
 * Based on claude-code-architecture.md section 20.
 *
 * Features:
 * - Model-specific beta features
 * - Platform-aware filtering (Bedrock, etc)
 * - Environment variable control
 * - Cached for performance
 */

export type BetaFeature =
  | 'prompt-caching-2024-07-31'  // Prompt caching for 1M models
  | 'interleaved-thinking'        // Interleaved thinking mode
  | 'fine-grained-tool-streaming' // Tool streaming
  | 'preserve-thinking'           // Preserve thinking content
  | 'tool-pear';                  // Experimental tool protocol

export type Platform = 'firstParty' | 'bedrock' | 'vertex';

export interface BetaFeatureConfig {
  model: string;
  platform: Platform;
  enabledFeatures?: BetaFeature[];
}

export class BetaFeatureManager {
  private cache = new Map<string, BetaFeature[]>();

  /**
   * Features not supported on Bedrock
   */
  private static readonly BEDROCK_UNSUPPORTED: Set<BetaFeature> = new Set([
    'fine-grained-tool-streaming',
    'preserve-thinking'
  ]);

  /**
   * Get beta features for a model and platform
   */
  getBetaFeatures(config: BetaFeatureConfig): BetaFeature[] {
    const cacheKey = `${config.model}:${config.platform}`;

    // Check cache
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey)!;
    }

    const features: BetaFeature[] = [];

    // Prompt caching for 1M context models
    if (this.shouldEnablePromptCaching(config.model)) {
      features.push('prompt-caching-2024-07-31');
    }

    // Interleaved thinking
    if (this.shouldEnableInterleavedThinking()) {
      features.push('interleaved-thinking');
    }

    // Fine-grained tool streaming
    if (this.shouldEnableToolStreaming(config.platform)) {
      features.push('fine-grained-tool-streaming');
    }

    // Preserve thinking
    if (this.shouldEnablePreserveThinking(config.platform)) {
      features.push('preserve-thinking');
    }

    // Environment variable betas
    const envBetas = this.getEnvironmentBetas();
    features.push(...envBetas);

    // Override with user-provided features
    if (config.enabledFeatures) {
      config.enabledFeatures.forEach((f) => {
        if (!features.includes(f)) {
          features.push(f);
        }
      });
    }

    // Filter by platform
    const filtered = this.filterByPlatform(features, config.platform);

    // Cache result
    this.cache.set(cacheKey, filtered);

    return filtered;
  }

  /**
   * Check if prompt caching should be enabled
   */
  private shouldEnablePromptCaching(model: string): boolean {
    // Enable for 1M context models
    if (model.includes('[1m]') || model.includes('1m')) {
      return true;
    }

    // Enable for claude-sonnet-4-5 (check feature flag if needed)
    if (model.includes('claude-sonnet-4-5')) {
      // In production, this would check Statsig or similar
      return true;
    }

    return false;
  }

  /**
   * Check if interleaved thinking should be enabled
   */
  private shouldEnableInterleavedThinking(): boolean {
    return process.env.DISABLE_INTERLEAVED_THINKING !== 'true';
  }

  /**
   * Check if tool streaming should be enabled
   */
  private shouldEnableToolStreaming(platform: Platform): boolean {
    if (platform !== 'firstParty') {
      return false;
    }

    return process.env.CLAUDE_CODE_DISABLE_FINE_GRAINED_TOOL_STREAMING !== 'true';
  }

  /**
   * Check if preserve thinking should be enabled
   */
  private shouldEnablePreserveThinking(platform: Platform): boolean {
    if (platform !== 'firstParty') {
      return false;
    }

    // In production, this would check feature flag
    return true;
  }

  /**
   * Get beta features from environment variable
   */
  private getEnvironmentBetas(): BetaFeature[] {
    const envBetas = process.env.ANTHROPIC_BETAS;
    if (!envBetas) {
      return [];
    }

    return envBetas
      .split(',')
      .map((b) => b.trim())
      .filter(Boolean) as BetaFeature[];
  }

  /**
   * Filter features by platform
   */
  private filterByPlatform(features: BetaFeature[], platform: Platform): BetaFeature[] {
    if (platform === 'bedrock') {
      return features.filter((f) => !BetaFeatureManager.BEDROCK_UNSUPPORTED.has(f));
    }

    return features;
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.cache.clear();
  }

  /**
   * Check if a specific feature is enabled
   */
  isFeatureEnabled(feature: BetaFeature, config: BetaFeatureConfig): boolean {
    const features = this.getBetaFeatures(config);
    return features.includes(feature);
  }

  /**
   * Get all available beta features
   */
  static getAllBetaFeatures(): BetaFeature[] {
    return [
      'prompt-caching-2024-07-31',
      'interleaved-thinking',
      'fine-grained-tool-streaming',
      'preserve-thinking',
      'tool-pear'
    ];
  }
}
