/**
 * Prompt Cache Hook
 *
 * Provides access to prompt caching operations.
 * Based on claude-code-architecture.md section 5 (Prompt Caching System).
 */

import { useRef, useCallback } from 'react';
import { PromptCacheManager } from '../../services/ai/PromptCacheManager.js';

// Global prompt cache manager instance
let globalPromptCacheManager: PromptCacheManager | null = null;

/**
 * Get or create the global prompt cache manager
 */
function getPromptCacheManager(): PromptCacheManager {
  if (!globalPromptCacheManager) {
    globalPromptCacheManager = new PromptCacheManager();
  }
  return globalPromptCacheManager;
}

/**
 * Hook for prompt caching operations
 */
export function usePromptCache() {
  const manager = useRef(getPromptCacheManager());

  const recordUsage = useCallback((model: string, usage: {
    input_tokens: number;
    output_tokens: number;
    cache_read_input_tokens?: number;
    cache_creation_input_tokens?: number;
  }) => {
    manager.current.recordUsage(model, usage);
  }, []);

  const recordWebSearch = useCallback((model: string) => {
    manager.current.recordWebSearch(model);
  }, []);

  const getUsageSummary = useCallback((): string => {
    return manager.current.getUsageSummary();
  }, []);

  const getCacheHitRate = useCallback((model?: string): number => {
    return manager.current.getCacheHitRate(model);
  }, []);

  const getCacheSavings = useCallback((): number => {
    return manager.current.getCacheSavings();
  }, []);

  const getTotalTokens = useCallback(() => {
    return manager.current.getTotalTokens();
  }, []);

  const getRawUsage = useCallback(() => {
    return manager.current.getRawUsage();
  }, []);

  const reset = useCallback(() => {
    manager.current.reset();
  }, []);

  return {
    recordUsage,
    recordWebSearch,
    getUsageSummary,
    getCacheHitRate,
    getCacheSavings,
    getTotalTokens,
    getRawUsage,
    reset,
  };
}
