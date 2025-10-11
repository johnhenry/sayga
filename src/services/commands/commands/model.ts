/**
 * /model command - Switch AI model
 */

import type { SlashCommand, CommandContext, CommandResult } from '../types.js';
import { ModelManager } from '../../models/ModelManager.js';

const modelManager = new ModelManager();

export const modelCommand: SlashCommand = {
  name: 'model',
  description: 'View or switch AI model',
  usage: '/model [model-name-or-alias]',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    const currentModel = (context as any).currentModel || modelManager.getCurrentModel();

    if (args.length === 0) {
      // Show current model and available options
      const current = modelManager.getModelInfo(currentModel);
      const models = modelManager.listModels();
      const aliases = Array.from(modelManager.getAliases().entries());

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
            const info = modelManager.getModelInfo(target);
            output += `\`${alias}\` → ${info?.name} | `;
          }
        }
        output = output.slice(0, -3) + '\n';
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

    // Try to resolve the model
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

    // Show model info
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

    // Update UI state if setter is available
    if (context.setCurrentModel) {
      context.setCurrentModel(resolved);
    }

    // Update context model (if available - legacy)
    if (typeof (context as any).setModel === 'function') {
      (context as any).setModel(resolved);
    }

    return { success: true, clearInput: true };
  },
};
