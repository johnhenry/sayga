/**
 * Utility functions for provider management
 */

import type { AIProvider } from './types.js';

/**
 * Safely switch from one provider to another, handling cleanup
 *
 * @param oldProvider - The current provider (may be null on first initialization)
 * @param newProvider - The new provider to switch to
 * @returns The new provider (for convenience)
 */
export async function switchProvider(
  oldProvider: AIProvider | null,
  newProvider: AIProvider
): Promise<AIProvider> {
  // Cleanup old provider if it has a cleanup method
  if (oldProvider && 'cleanup' in oldProvider && typeof oldProvider.cleanup === 'function') {
    try {
      await oldProvider.cleanup();
    } catch (error) {
      console.error(`Warning: Failed to cleanup ${oldProvider.name} provider:`, error);
      // Continue anyway - cleanup failure shouldn't prevent switching
    }
  }

  return newProvider;
}
