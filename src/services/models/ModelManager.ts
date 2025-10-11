/**
 * Model Management System
 * Handles model selection, fallback logic, comparison, and cost tracking
 */

export interface ModelInfo {
  id: string;
  name: string;
  family: 'opus' | 'sonnet' | 'haiku';
  version: string;
  capabilities: {
    maxTokens: number;
    maxContextWindow: number;
    supportsCaching: boolean;
    supportsThinking: boolean;
    supportsVision: boolean;
  };
  pricing: {
    inputPerMillion: number; // USD per million input tokens
    outputPerMillion: number; // USD per million output tokens
    cacheWritePerMillion?: number; // USD per million cache write tokens
    cacheReadPerMillion?: number; // USD per million cache read tokens
  };
  released: string; // ISO date
  deprecated?: boolean;
}

export interface ModelComparison {
  model1: string;
  model2: string;
  differences: {
    speed: 'faster' | 'slower' | 'similar';
    cost: 'cheaper' | 'expensive' | 'similar';
    capabilities: string[];
    quality: 'higher' | 'lower' | 'similar';
  };
  recommendation?: string;
}

export interface UsageStats {
  model: string;
  inputTokens: number;
  outputTokens: number;
  cacheWriteTokens: number;
  cacheReadTokens: number;
  cost: number;
  requestCount: number;
  averageLatency: number;
  lastUsed: Date;
}

export class ModelManager {
  private models: Map<string, ModelInfo> = new Map();
  private aliases: Map<string, string> = new Map();
  private currentModel: string = 'claude-sonnet-4-5-20250929';
  private fallbackModel?: string;
  private usageStats: Map<string, UsageStats> = new Map();

  constructor() {
    this.initializeModels();
    this.initializeAliases();
  }

  /**
   * Initialize model definitions
   */
  private initializeModels(): void {
    const models: ModelInfo[] = [
      // Claude Opus 4
      {
        id: 'claude-opus-4-20250514',
        name: 'Claude Opus 4',
        family: 'opus',
        version: '4.0',
        capabilities: {
          maxTokens: 8192,
          maxContextWindow: 200000,
          supportsCaching: true,
          supportsThinking: true,
          supportsVision: true,
        },
        pricing: {
          inputPerMillion: 15.0,
          outputPerMillion: 75.0,
          cacheWritePerMillion: 18.75,
          cacheReadPerMillion: 1.5,
        },
        released: '2025-05-14',
      },
      // Claude Sonnet 4.5
      {
        id: 'claude-sonnet-4-5-20250929',
        name: 'Claude Sonnet 4.5',
        family: 'sonnet',
        version: '4.5',
        capabilities: {
          maxTokens: 8192,
          maxContextWindow: 200000,
          supportsCaching: true,
          supportsThinking: true,
          supportsVision: true,
        },
        pricing: {
          inputPerMillion: 3.0,
          outputPerMillion: 15.0,
          cacheWritePerMillion: 3.75,
          cacheReadPerMillion: 0.3,
        },
        released: '2025-09-29',
      },
      // Claude Sonnet 4
      {
        id: 'claude-sonnet-4-20250514',
        name: 'Claude Sonnet 4',
        family: 'sonnet',
        version: '4.0',
        capabilities: {
          maxTokens: 8192,
          maxContextWindow: 200000,
          supportsCaching: true,
          supportsThinking: true,
          supportsVision: true,
        },
        pricing: {
          inputPerMillion: 3.0,
          outputPerMillion: 15.0,
          cacheWritePerMillion: 3.75,
          cacheReadPerMillion: 0.3,
        },
        released: '2025-05-14',
      },
      // Claude Haiku 4
      {
        id: 'claude-haiku-4-20250514',
        name: 'Claude Haiku 4',
        family: 'haiku',
        version: '4.0',
        capabilities: {
          maxTokens: 8192,
          maxContextWindow: 200000,
          supportsCaching: true,
          supportsThinking: false,
          supportsVision: true,
        },
        pricing: {
          inputPerMillion: 0.8,
          outputPerMillion: 4.0,
          cacheWritePerMillion: 1.0,
          cacheReadPerMillion: 0.08,
        },
        released: '2025-05-14',
      },
      // Claude 3.5 Sonnet
      {
        id: 'claude-3-5-sonnet-20241022',
        name: 'Claude 3.5 Sonnet',
        family: 'sonnet',
        version: '3.5',
        capabilities: {
          maxTokens: 8192,
          maxContextWindow: 200000,
          supportsCaching: true,
          supportsThinking: false,
          supportsVision: true,
        },
        pricing: {
          inputPerMillion: 3.0,
          outputPerMillion: 15.0,
          cacheWritePerMillion: 3.75,
          cacheReadPerMillion: 0.3,
        },
        released: '2024-10-22',
      },
      // Claude 3 Opus
      {
        id: 'claude-3-opus-20240229',
        name: 'Claude 3 Opus',
        family: 'opus',
        version: '3.0',
        capabilities: {
          maxTokens: 4096,
          maxContextWindow: 200000,
          supportsCaching: false,
          supportsThinking: false,
          supportsVision: true,
        },
        pricing: {
          inputPerMillion: 15.0,
          outputPerMillion: 75.0,
        },
        released: '2024-02-29',
        deprecated: true,
      },
      // Claude 3 Sonnet
      {
        id: 'claude-3-sonnet-20240229',
        name: 'Claude 3 Sonnet',
        family: 'sonnet',
        version: '3.0',
        capabilities: {
          maxTokens: 4096,
          maxContextWindow: 200000,
          supportsCaching: false,
          supportsThinking: false,
          supportsVision: true,
        },
        pricing: {
          inputPerMillion: 3.0,
          outputPerMillion: 15.0,
        },
        released: '2024-02-29',
        deprecated: true,
      },
      // Claude 3 Haiku
      {
        id: 'claude-3-haiku-20240307',
        name: 'Claude 3 Haiku',
        family: 'haiku',
        version: '3.0',
        capabilities: {
          maxTokens: 4096,
          maxContextWindow: 200000,
          supportsCaching: false,
          supportsThinking: false,
          supportsVision: true,
        },
        pricing: {
          inputPerMillion: 0.25,
          outputPerMillion: 1.25,
        },
        released: '2024-03-07',
        deprecated: true,
      },
    ];

    for (const model of models) {
      this.models.set(model.id, model);
    }
  }

  /**
   * Initialize model aliases
   */
  private initializeAliases(): void {
    // Family aliases
    this.aliases.set('opus', 'claude-opus-4-20250514');
    this.aliases.set('sonnet', 'claude-sonnet-4-5-20250929');
    this.aliases.set('haiku', 'claude-haiku-4-20250514');

    // Short version aliases
    this.aliases.set('opus-4', 'claude-opus-4-20250514');
    this.aliases.set('sonnet-4.5', 'claude-sonnet-4-5-20250929');
    this.aliases.set('sonnet-4', 'claude-sonnet-4-20250514');
    this.aliases.set('haiku-4', 'claude-haiku-4-20250514');
    this.aliases.set('sonnet-3.5', 'claude-3-5-sonnet-20241022');
    this.aliases.set('opus-3', 'claude-3-opus-20240229');
    this.aliases.set('sonnet-3', 'claude-3-sonnet-20240229');
    this.aliases.set('haiku-3', 'claude-3-haiku-20240307');

    // Legacy aliases
    this.aliases.set('latest', 'claude-sonnet-4-5-20250929');
    this.aliases.set('fastest', 'claude-haiku-4-20250514');
    this.aliases.set('smartest', 'claude-opus-4-20250514');
  }

  /**
   * Get current model
   */
  getCurrentModel(): string {
    return this.currentModel;
  }

  /**
   * Set current model
   */
  setCurrentModel(modelId: string): boolean {
    const resolved = this.resolveAlias(modelId);
    if (!this.models.has(resolved)) {
      return false;
    }
    this.currentModel = resolved;
    return true;
  }

  /**
   * Set fallback model
   */
  setFallbackModel(modelId: string | undefined): boolean {
    if (modelId === undefined) {
      this.fallbackModel = undefined;
      return true;
    }

    const resolved = this.resolveAlias(modelId);
    if (!this.models.has(resolved)) {
      return false;
    }
    this.fallbackModel = resolved;
    return true;
  }

  /**
   * Get fallback model
   */
  getFallbackModel(): string | undefined {
    return this.fallbackModel;
  }

  /**
   * Resolve model alias to full ID
   */
  resolveAlias(nameOrAlias: string): string {
    // Check if it's already a full model ID
    if (this.models.has(nameOrAlias)) {
      return nameOrAlias;
    }

    // Check if it's an alias
    const resolved = this.aliases.get(nameOrAlias.toLowerCase());
    if (resolved) {
      return resolved;
    }

    // Return as-is if not found (let validation handle it)
    return nameOrAlias;
  }

  /**
   * Get model information
   */
  getModelInfo(modelId: string): ModelInfo | undefined {
    const resolved = this.resolveAlias(modelId);
    return this.models.get(resolved);
  }

  /**
   * List all models
   */
  listModels(includeDeprecated: boolean = false): ModelInfo[] {
    return Array.from(this.models.values()).filter(
      (model) => includeDeprecated || !model.deprecated
    );
  }

  /**
   * List models by family
   */
  listModelsByFamily(family: 'opus' | 'sonnet' | 'haiku', includeDeprecated: boolean = false): ModelInfo[] {
    return this.listModels(includeDeprecated).filter((model) => model.family === family);
  }

  /**
   * Get all aliases
   */
  getAliases(): Map<string, string> {
    return new Map(this.aliases);
  }

  /**
   * Compare two models
   */
  compareModels(model1Id: string, model2Id: string): ModelComparison | null {
    const m1 = this.getModelInfo(model1Id);
    const m2 = this.getModelInfo(model2Id);

    if (!m1 || !m2) {
      return null;
    }

    // Calculate speed based on family and version
    let speed: 'faster' | 'slower' | 'similar';
    const speedRank = { haiku: 3, sonnet: 2, opus: 1 };
    const rank1 = speedRank[m1.family];
    const rank2 = speedRank[m2.family];

    if (rank1 > rank2) {
      speed = 'faster';
    } else if (rank1 < rank2) {
      speed = 'slower';
    } else {
      speed = 'similar';
    }

    // Calculate cost comparison (using input token pricing)
    let cost: 'cheaper' | 'expensive' | 'similar';
    const priceDiff = m1.pricing.inputPerMillion - m2.pricing.inputPerMillion;

    if (Math.abs(priceDiff) < 0.5) {
      cost = 'similar';
    } else if (priceDiff < 0) {
      cost = 'cheaper';
    } else {
      cost = 'expensive';
    }

    // Capability differences
    const differences: string[] = [];
    if (m1.capabilities.supportsCaching !== m2.capabilities.supportsCaching) {
      differences.push(
        `Caching: ${m1.capabilities.supportsCaching ? 'supported' : 'not supported'} vs ${m2.capabilities.supportsCaching ? 'supported' : 'not supported'}`
      );
    }
    if (m1.capabilities.supportsThinking !== m2.capabilities.supportsThinking) {
      differences.push(
        `Extended Thinking: ${m1.capabilities.supportsThinking ? 'supported' : 'not supported'} vs ${m2.capabilities.supportsThinking ? 'supported' : 'not supported'}`
      );
    }
    if (m1.capabilities.maxTokens !== m2.capabilities.maxTokens) {
      differences.push(`Max tokens: ${m1.capabilities.maxTokens} vs ${m2.capabilities.maxTokens}`);
    }

    // Quality comparison (based on family and version)
    let quality: 'higher' | 'lower' | 'similar';
    const qualityRank = { opus: 3, sonnet: 2, haiku: 1 };
    const qRank1 = qualityRank[m1.family];
    const qRank2 = qualityRank[m2.family];

    if (qRank1 > qRank2) {
      quality = 'higher';
    } else if (qRank1 < qRank2) {
      quality = 'lower';
    } else {
      quality = 'similar';
    }

    // Generate recommendation
    let recommendation: string | undefined;
    if (m1.family === 'opus' && m2.family !== 'opus') {
      recommendation = `${m1.name} offers highest quality but ${cost === 'expensive' ? 'costs more' : 'costs similarly'}`;
    } else if (m1.family === 'haiku' && m2.family !== 'haiku') {
      recommendation = `${m1.name} is fastest and most cost-effective for simple tasks`;
    } else if (m1.family === 'sonnet') {
      recommendation = `${m1.name} provides balanced performance and cost`;
    }

    return {
      model1: m1.id,
      model2: m2.id,
      differences: {
        speed,
        cost,
        capabilities: differences,
        quality,
      },
      recommendation,
    };
  }

  /**
   * Record model usage
   */
  recordUsage(
    modelId: string,
    inputTokens: number,
    outputTokens: number,
    cacheWriteTokens: number = 0,
    cacheReadTokens: number = 0,
    latency: number = 0
  ): void {
    const model = this.getModelInfo(modelId);
    if (!model) return;

    // Calculate cost
    const cost =
      (inputTokens * model.pricing.inputPerMillion) / 1_000_000 +
      (outputTokens * model.pricing.outputPerMillion) / 1_000_000 +
      (cacheWriteTokens * (model.pricing.cacheWritePerMillion || 0)) / 1_000_000 +
      (cacheReadTokens * (model.pricing.cacheReadPerMillion || 0)) / 1_000_000;

    const stats = this.usageStats.get(modelId) || {
      model: modelId,
      inputTokens: 0,
      outputTokens: 0,
      cacheWriteTokens: 0,
      cacheReadTokens: 0,
      cost: 0,
      requestCount: 0,
      averageLatency: 0,
      lastUsed: new Date(),
    };

    stats.inputTokens += inputTokens;
    stats.outputTokens += outputTokens;
    stats.cacheWriteTokens += cacheWriteTokens;
    stats.cacheReadTokens += cacheReadTokens;
    stats.cost += cost;
    stats.requestCount += 1;
    stats.averageLatency = (stats.averageLatency * (stats.requestCount - 1) + latency) / stats.requestCount;
    stats.lastUsed = new Date();

    this.usageStats.set(modelId, stats);
  }

  /**
   * Get usage statistics
   */
  getUsageStats(modelId?: string): UsageStats[] {
    if (modelId) {
      const stats = this.usageStats.get(this.resolveAlias(modelId));
      return stats ? [stats] : [];
    }

    return Array.from(this.usageStats.values()).sort((a, b) => b.cost - a.cost);
  }

  /**
   * Get total cost across all models
   */
  getTotalCost(): number {
    return Array.from(this.usageStats.values()).reduce((sum, stats) => sum + stats.cost, 0);
  }

  /**
   * Calculate cost for a hypothetical usage
   */
  calculateCost(
    modelId: string,
    inputTokens: number,
    outputTokens: number,
    cacheWriteTokens: number = 0,
    cacheReadTokens: number = 0
  ): number | null {
    const model = this.getModelInfo(modelId);
    if (!model) return null;

    return (
      (inputTokens * model.pricing.inputPerMillion) / 1_000_000 +
      (outputTokens * model.pricing.outputPerMillion) / 1_000_000 +
      (cacheWriteTokens * (model.pricing.cacheWritePerMillion || 0)) / 1_000_000 +
      (cacheReadTokens * (model.pricing.cacheReadPerMillion || 0)) / 1_000_000
    );
  }

  /**
   * Get recommended model for task
   */
  recommendModel(criteria: {
    priority: 'speed' | 'cost' | 'quality' | 'balanced';
    requiresCaching?: boolean;
    requiresThinking?: boolean;
    requiresVision?: boolean;
  }): string {
    const { priority, requiresCaching = false, requiresThinking = false, requiresVision = false } = criteria;

    const candidates = this.listModels().filter((model) => {
      if (requiresCaching && !model.capabilities.supportsCaching) return false;
      if (requiresThinking && !model.capabilities.supportsThinking) return false;
      if (requiresVision && !model.capabilities.supportsVision) return false;
      return true;
    });

    if (candidates.length === 0) {
      return this.currentModel; // Fallback to current
    }

    switch (priority) {
      case 'speed':
        // Prefer Haiku, then Sonnet, then Opus
        return (
          candidates.find((m) => m.family === 'haiku')?.id ||
          candidates.find((m) => m.family === 'sonnet')?.id ||
          candidates[0].id
        );

      case 'cost':
        // Find cheapest input token price
        return candidates.reduce((best, current) =>
          current.pricing.inputPerMillion < best.pricing.inputPerMillion ? current : best
        ).id;

      case 'quality':
        // Prefer Opus, then Sonnet, then Haiku
        return (
          candidates.find((m) => m.family === 'opus')?.id ||
          candidates.find((m) => m.family === 'sonnet')?.id ||
          candidates[0].id
        );

      case 'balanced':
      default:
        // Prefer Sonnet
        return candidates.find((m) => m.family === 'sonnet')?.id || candidates[0].id;
    }
  }

  /**
   * Reset usage statistics
   */
  resetUsageStats(): void {
    this.usageStats.clear();
  }

  /**
   * Export usage statistics
   */
  exportUsageStats(): string {
    return JSON.stringify(
      {
        totalCost: this.getTotalCost(),
        stats: Array.from(this.usageStats.values()),
        exported: new Date().toISOString(),
      },
      null,
      2
    );
  }
}
