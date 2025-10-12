/**
 * /model command - Switch AI model
 */

import type { SlashCommand, CommandContext, CommandResult } from '../types.js';
import { ModelManager } from '../../models/ModelManager.js';

const modelManager = new ModelManager();

/**
 * Helper function to get default model output (legacy behavior)
 */
function getDefaultModelOutput(currentModel: string, manager: ModelManager): string {
  const current = manager.getModelInfo(currentModel);
  const models = manager.listModels();
  const aliases = Array.from(manager.getAliases().entries());

  let output = `**Current Model:** ${current?.name || currentModel}\n\n`;
  output += `**Available Models:**\n`;

  // Group by family
  const byFamily: Record<string, any[]> = {};
  for (const model of models) {
    if (!byFamily[model.family]) {
      byFamily[model.family] = [];
    }
    byFamily[model.family].push(model);
  }

  for (const [family, familyModels] of Object.entries(byFamily)) {
    output += `\n  **${family.charAt(0).toUpperCase() + family.slice(1)}:**\n`;
    for (const model of familyModels) {
      const isCurrent = model.id === currentModel ? ' ✓' : '';
      output += `    - ${model.name} (\`${model.id}\`)${isCurrent}\n`;
    }
  }

  output += `\n**Aliases:**\n`;
  const aliasGroups = [
    ['opus', 'sonnet', 'haiku'],
    ['latest', 'fastest', 'smartest'],
  ];

  for (const group of aliasGroups) {
    output += '  ';
    for (const alias of group) {
      const target = aliases.find(([a]) => a === alias)?.[1];
      if (target) {
        const info = manager.getModelInfo(target);
        output += `\`${alias}\` → ${info?.name} | `;
      }
    }
    output = output.slice(0, -3) + '\n';
  }

  return output;
}

export const modelCommand: SlashCommand = {
  name: 'model',
  description: 'View or switch AI model',
  usage: '/model [model-name-or-alias]',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    const currentModel = (context as any).currentModel || modelManager.getCurrentModel();

    if (args.length === 0) {
      let output = '';

      // Try to get provider-specific models if aiClient is available
      if (context.aiClient) {
        try {
          const provider = context.aiClient.getProvider();
          const providerName = context.aiClient.getProviderName();
          const providerModels = await provider.listModels();

          output += `**Current Provider:** ${providerName}\n`;
          output += `**Current Model:** ${currentModel}\n\n`;
          output += `**Available Models:**\n`;

          if (providerModels.length === 0) {
            output += '  No models available from this provider\n';
          } else {
            for (const model of providerModels) {
              const isCurrent = model.id === currentModel ? ' ✓' : '';
              output += `  - ${model.name} (\`${model.id}\`)${isCurrent}\n`;
            }
          }

          // Show aliases only for Anthropic provider
          if (providerName === 'anthropic') {
            const aliases = Array.from(modelManager.getAliases().entries());
            output += `\n**Aliases:**\n`;
            const aliasGroups = [
              ['opus', 'sonnet', 'haiku'],
              ['latest', 'fastest', 'smartest'],
            ];

            for (const group of aliasGroups) {
              output += '  ';
              for (const alias of group) {
                const target = aliases.find(([a]) => a === alias)?.[1];
                if (target) {
                  const info = modelManager.getModelInfo(target);
                  output += `\`${alias}\` → ${info?.name} | `;
                }
              }
              output = output.slice(0, -3) + '\n';
            }
          }

        } catch (error) {
          // Fall back to ModelManager if provider query fails
          output = getDefaultModelOutput(currentModel, modelManager);
        }
      } else {
        // No aiClient available, use ModelManager (legacy behavior)
        output = getDefaultModelOutput(currentModel, modelManager);
      }

      output += `\n**Usage:**\n`;
      output += `  /model <name-or-alias> - Switch model\n`;
      output += `  /models - Advanced model management\n`;

      context.addMessage({
        role: 'system',
        content: output,
      });

      return { success: true, clearInput: true };
    }

    const requestedModel = args.join(' ');

    // Check if we have a provider-specific context
    if (context.aiClient) {
      const provider = context.aiClient.getProvider();
      const providerName = context.aiClient.getProviderName();

      // For Anthropic provider, use ModelManager for alias resolution and detailed info
      if (providerName === 'anthropic') {
        const resolved = modelManager.resolveAlias(requestedModel);
        const modelInfo = modelManager.getModelInfo(resolved);

        if (!modelInfo) {
          // Try to find suggestions
          const models = modelManager.listModels();
          const suggestions = models.filter((m) => m.name.toLowerCase().includes(requestedModel.toLowerCase()));

          let error = `❌ Model not found: ${requestedModel}\n\n`;

          if (suggestions.length > 0) {
            error += `**Did you mean:**\n`;
            for (const s of suggestions.slice(0, 3)) {
              error += `  - ${s.name} (\`${s.id}\`)\n`;
            }
          } else {
            error += `Use \`/model\` to see available models and aliases.`;
          }

          return {
            success: false,
            error,
          };
        }

        // Switch model
        modelManager.setCurrentModel(resolved);

        // Show detailed model info
        let output = `✅ **Switched to ${modelInfo.name}**\n\n`;
        output += `**Capabilities:**\n`;
        output += `  - Max tokens: ${modelInfo.capabilities.maxTokens.toLocaleString()}\n`;
        output += `  - Context window: ${modelInfo.capabilities.maxContextWindow.toLocaleString()}\n`;
        output += `  - Caching: ${modelInfo.capabilities.supportsCaching ? '✓' : '✗'}\n`;
        output += `  - Extended thinking: ${modelInfo.capabilities.supportsThinking ? '✓' : '✗'}\n`;
        output += `  - Vision: ${modelInfo.capabilities.supportsVision ? '✓' : '✗'}\n`;

        output += `\n**Pricing:**\n`;
        output += `  - Input: $${modelInfo.pricing.inputPerMillion.toFixed(2)}/M tokens\n`;
        output += `  - Output: $${modelInfo.pricing.outputPerMillion.toFixed(2)}/M tokens\n`;

        if (modelInfo.pricing.cacheReadPerMillion) {
          output += `  - Cache read: $${modelInfo.pricing.cacheReadPerMillion.toFixed(2)}/M tokens\n`;
        }

        context.addMessage({
          role: 'system',
          content: output,
        });

        // Update UI state
        if (context.setCurrentModel) {
          context.setCurrentModel(resolved);
        }

        return { success: true, clearInput: true };
      } else {
        // For non-Anthropic providers (Apple, Ollama), query provider directly
        try {
          const providerModels = await provider.listModels();
          const matchedModel = providerModels.find(
            (m) => m.id === requestedModel || m.name.toLowerCase() === requestedModel.toLowerCase()
          );

          if (!matchedModel) {
            let error = `❌ Model not found: ${requestedModel}\n\n`;
            error += `**Available models from ${providerName}:**\n`;
            for (const m of providerModels.slice(0, 5)) {
              error += `  - ${m.name} (\`${m.id}\`)\n`;
            }
            error += `\nUse \`/model\` to see all available models.`;

            return {
              success: false,
              error,
            };
          }

          // Show provider-specific model info
          let output = `✅ **Switched to ${matchedModel.name}**\n\n`;
          output += `**Provider:** ${providerName}\n`;
          output += `**Model ID:** \`${matchedModel.id}\`\n\n`;

          if (matchedModel.capabilities) {
            output += `**Capabilities:**\n`;
            output += `  - Streaming: ${matchedModel.capabilities.streaming ? '✓' : '✗'}\n`;
            output += `  - Tool calling: ${matchedModel.capabilities.toolCalling ? '✓' : '✗'}\n`;
            output += `  - Vision: ${matchedModel.capabilities.vision ? '✓' : '✗'}\n`;
          }

          if (matchedModel.contextWindow) {
            output += `\n**Context window:** ${matchedModel.contextWindow.toLocaleString()} tokens\n`;
          }

          context.addMessage({
            role: 'system',
            content: output,
          });

          // Update UI state
          if (context.setCurrentModel) {
            context.setCurrentModel(matchedModel.id);
          }

          return { success: true, clearInput: true };
        } catch (error) {
          return {
            success: false,
            error: `Failed to query models from ${providerName}: ${error instanceof Error ? error.message : String(error)}`,
          };
        }
      }
    }

    // Legacy fallback if no aiClient (shouldn't happen in normal usage)
    const resolved = modelManager.resolveAlias(requestedModel);
    const modelInfo = modelManager.getModelInfo(resolved);

    if (!modelInfo) {
      return {
        success: false,
        error: `❌ Model not found: ${requestedModel}\n\nUse \`/model\` to see available models.`,
      };
    }

    modelManager.setCurrentModel(resolved);

    context.addMessage({
      role: 'system',
      content: `✅ Switched to ${modelInfo.name}`,
    });

    if (context.setCurrentModel) {
      context.setCurrentModel(resolved);
    }

    return { success: true, clearInput: true };
  },
};
