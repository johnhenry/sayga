/**
 * Provider command - switch between AI providers at runtime
 */

import type { SlashCommand } from '../types.js';

export const providerCommand: SlashCommand = {
  name: 'provider',
  description: 'Switch between AI providers or view current provider',
  usage: '/provider [anthropic|ollama|apple] [--host <url>]',

  async execute(args: string[], context: any) {
    const providerName = args[0]?.toLowerCase();

    // If no argument, show current provider and list available providers with default models
    if (!providerName) {
      const currentProviderName = context.currentProvider?.name || 'unknown';
      const modelInfo = context.model || 'unknown';

      let message = `Current provider: ${currentProviderName}\nCurrent model: ${modelInfo}\n\nAvailable providers:\n`;

      // Try to get default models for each provider
      try {
        const { AnthropicProvider } = await import('../../../services/ai/providers/anthropic/AnthropicProvider.js');
        const { OllamaProvider } = await import('../../../services/ai/providers/ollama/OllamaProvider.js');
        const { AppleProvider } = await import('../../../services/ai/providers/apple/AppleProvider.js');

        // Anthropic
        const anthropicProvider = new AnthropicProvider({
          apiKey: process.env.ANTHROPIC_API_KEY || 'placeholder',
        });
        const anthropicDefault = await anthropicProvider.getDefaultModel();
        message += `  • anthropic - Anthropic Claude API (requires API key)\n`;
        if (anthropicDefault) {
          message += `    Default model: ${anthropicDefault}\n`;
        }

        // Ollama
        const ollamaProvider = new OllamaProvider({ host: context.ollamaHost || 'http://127.0.0.1:11434' });
        const ollamaDefault = await ollamaProvider.getDefaultModel();
        message += `  • ollama - Local Ollama models (requires Ollama running)\n`;
        if (ollamaDefault) {
          message += `    Default model: ${ollamaDefault}\n`;
        } else {
          message += `    Status: No models installed or Ollama not running\n`;
        }

        // Apple
        const appleProvider = new AppleProvider();
        const appleDefault = await appleProvider.getDefaultModel();
        message += `  • apple - Apple Foundation Models (requires macOS 15.0+)\n`;
        if (appleDefault) {
          message += `    Default model: ${appleDefault}\n`;
        } else {
          message += `    Status: Not available on this system\n`;
        }
      } catch (error) {
        message += `  • anthropic - Anthropic Claude API (requires API key)\n`;
        message += `  • ollama - Local Ollama models (requires Ollama running)\n`;
        message += `  • apple - Apple Foundation Models (requires macOS 15.0+)\n`;
      }

      message += `\nUsage: /provider <provider-name>`;

      return {
        success: true,
        message,
      };
    }

    // Validate provider name
    if (providerName !== 'anthropic' && providerName !== 'ollama' && providerName !== 'apple') {
      return {
        success: false,
        message: `Invalid provider: ${providerName}\n\nAvailable providers: anthropic, ollama, apple`,
      };
    }

    // Switch provider
    try {
      const { AnthropicProvider } = await import('../../../services/ai/providers/anthropic/AnthropicProvider.js');
      const { OllamaProvider } = await import('../../../services/ai/providers/ollama/OllamaProvider.js');
      const { AppleProvider } = await import('../../../services/ai/providers/apple/AppleProvider.js');

      if (providerName === 'apple') {
        const provider = new AppleProvider();

        // Check if Apple Foundation Models is available
        const isAvailable = await provider.isAvailable();
        if (!isAvailable) {
          const health = await provider.healthCheck();
          return {
            success: false,
            message: `Cannot use Apple Foundation Models provider:\n\n${health.error}\n\n${health.details?.hint || ''}`,
          };
        }

        // Get default model BEFORE switching provider
        const defaultModel = await provider.getDefaultModel();
        if (!defaultModel) {
          return {
            success: false,
            message: 'Apple Foundation Models provider is available but no default model found',
          };
        }

        // Switch to new provider (handles cleanup of old provider)
        if (context.setCurrentProvider) {
          await context.setCurrentProvider(provider);
        }

        // Set default model
        if (context.setCurrentModel) {
          context.setCurrentModel(defaultModel);
        }

        // List available models
        const models = await provider.listModels();
        const modelList = models.length > 0
          ? `\n\nAvailable models:\n${models.map(m => `  • ${m.id}`).join('\n')}`
          : '';

        return {
          success: true,
          message: `Switched to Apple Foundation Models provider${modelList}\n\nDefault model: ${defaultModel}`,
        };
      } else if (providerName === 'ollama') {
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

        // Get default model BEFORE switching provider
        const defaultModel = await provider.getDefaultModel();

        if (!defaultModel) {
          return {
            success: false,
            message: `Cannot switch to Ollama: No models found.\n\nDownload a model first:\n  ollama pull llama3.2\n  ollama pull codellama\n  ollama pull mistral`,
          };
        }

        // Switch to new provider (handles cleanup of old provider)
        if (context.setCurrentProvider) {
          await context.setCurrentProvider(provider);
        }

        let message = `Switched to Ollama provider (${host})`;

        // Set default model
        if (context.setCurrentModel) {
          context.setCurrentModel(defaultModel);
        }

        // List available models
        const models = await provider.listModels();
        const modelList = `\n\nAvailable models:\n${models.map(m => `  • ${m.id}`).join('\n')}`;
        message += modelList;
        message += `\n\nDefault model: ${defaultModel}`;

        return {
          success: true,
          message,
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

        // Switch to new provider (handles cleanup of old provider)
        if (context.setCurrentProvider) {
          await context.setCurrentProvider(provider);
        }

        // Get default model using the provider's method
        const defaultModel = await provider.getDefaultModel() || 'claude-sonnet-4-5-20250929';
        if (context.setCurrentModel) {
          context.setCurrentModel(defaultModel);
        }

        return {
          success: true,
          message: `Switched to Anthropic provider.\n\nAvailable models: opus, sonnet, haiku\n\nDefault model: ${defaultModel}`,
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
