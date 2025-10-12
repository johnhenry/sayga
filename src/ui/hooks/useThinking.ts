/**
 * Thinking Mode Hook
 *
 * Provides access to thinking mode configuration.
 * Based on claude-code-architecture.md sections 3 & 4 (Extended Thinking).
 */

import { useCallback } from 'react';
import { ThinkingManager, type ThinkingConfig } from '../../services/ai/ThinkingManager.js';

/**
 * Hook for thinking mode operations
 */
export function useThinking() {
  const shouldEnableUltraThink = useCallback((prompt: string, model: string): boolean => {
    return ThinkingManager.shouldEnableUltraThink(prompt, model);
  }, []);

  const getThinkingBudget = useCallback((
    config: ThinkingConfig,
    prompt: string,
    model: string
  ): number => {
    return ThinkingManager.getThinkingBudget(config, prompt, model);
  }, []);

  const hasThinkingContent = useCallback((messages: Array<{
    role: string;
    content: any;
  }>): boolean => {
    return ThinkingManager.hasThinkingContent(messages);
  }, []);

  const buildThinkingParams = useCallback((
    config: ThinkingConfig,
    messages: Array<{ role: string; content: any }>,
    prompt: string,
    model: string
  ) => {
    return ThinkingManager.buildThinkingParams(config, messages, prompt, model);
  }, []);

  const getRainbowColors = useCallback(() => {
    return ThinkingManager.RAINBOW_COLORS;
  }, []);

  const getUltraThinkBudget = useCallback(() => {
    return ThinkingManager.ULTRATHINK_BUDGET;
  }, []);

  const getApiThinkingBudget = useCallback(() => {
    return ThinkingManager.API_THINKING_BUDGET;
  }, []);

  return {
    shouldEnableUltraThink,
    getThinkingBudget,
    hasThinkingContent,
    buildThinkingParams,
    getRainbowColors,
    getUltraThinkBudget,
    getApiThinkingBudget,
  };
}
