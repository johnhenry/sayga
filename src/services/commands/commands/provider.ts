/**
 * Provider command - switch between AI providers at runtime
 */

import type { SlashCommand } from '../types.js';

export const providerCommand: SlashCommand = {
  name: 'provider',
  description: 'Switch between AI providers or view current provider',
  usage: '/provider [anthropic|ollama] [--host <url>]',

  async execute(args: string[], context: any) {
    const providerName = args[0]?.toLowerCase();

    // If no argument, show current provider
    if (!providerName) {
      const currentProvider = context.aiClient?.getProviderName() || 'unknown';
      const modelInfo = context.model || 'unknown';

      return {
        success: true,
        message: `Current provider: ${currentProvider}\nCurrent model: ${modelInfo}\n\nAvailable providers:\n  • anthropic - Anthropic Claude API (requires API key)\n  • ollama - Local Ollama models (requires Ollama running)\n\nUsage: /provider <provider-name>`,
      };
    }

    // Validate provider name
    if (providerName !== 'anthropic' && providerName !== 'ollama') {
      return {
        success: false,
        message: `Invalid provider: ${providerName}\n\nAvailable providers: anthropic, ollama`,
      };
    }

    // Switch provider
    try {
      const { AnthropicProvider } = await import('../../../services/ai/providers/anthropic/AnthropicProvider.js');
      const { OllamaProvider } = await import('../../../services/ai/providers/ollama/OllamaProvider.js');

      if (providerName === 'ollama') {
        // Extract --host flag if provided
        const hostIndex = args.indexOf('--host');
        const host = hostIndex !== -1 && args[hostIndex + 1]
          ? args[hostIndex + 1]
          : 'http://127.0.0.1:11434';

        const provider = new OllamaProvider({ host });

        // Check if Ollama is available
        const isAvailable = await provider.isAvailable();
        if (!isAvailable) {
          return {
            success: false,
            message: `Cannot connect to Ollama at ${host}\n\nMake sure Ollama is running:\n  ollama serve`,
          };
        }

        context.aiClient?.setProvider(provider);

        // Update UI state if setters are available
        if (context.setCurrentProvider) {
          context.setCurrentProvider('ollama');
        }

        // List available models
        const models = await provider.listModels();
        const modelList = models.length > 0
          ? `\n\nAvailable models:\n${models.map(m => `  • ${m.id}`).join('\n')}`
          : '';

        return {
          success: true,
          message: `Switched to Ollama provider (${host})${modelList}\n\nUse /model <name> to select a model.`,
        };
      } else {
        // Switch to Anthropic
        const apiKey = process.env.ANTHROPIC_API_KEY;
        if (!apiKey) {
          return {
            success: false,
            message: 'Cannot switch to Anthropic: No API key found.\n\nSet ANTHROPIC_API_KEY environment variable or run: sayga setup-token',
          };
        }

        const provider = new AnthropicProvider({
          apiKey,
          baseURL: context.baseURL,
        });

        context.aiClient?.setProvider(provider);

        // Update UI state if setters are available
        if (context.setCurrentProvider) {
          context.setCurrentProvider('anthropic');
        }

        return {
          success: true,
          message: 'Switched to Anthropic provider.\n\nAvailable models: opus, sonnet, haiku\n\nUse /model <name> to select a model.',
        };
      }
    } catch (error) {
      return {
        success: false,
        message: `Failed to switch provider: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  },
};
