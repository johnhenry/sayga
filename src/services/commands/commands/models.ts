/**
 * /models command - Advanced model management
 * Handles comparison, recommendations, fallback, and cost tracking
 */

import type { SlashCommand, CommandContext, CommandResult } from '../types.js';
import { ModelManager } from '../../models/ModelManager.js';

const modelManager = new ModelManager();

export const modelsCommand: SlashCommand = {
  name: 'models',
  description: 'Advanced model management and cost tracking',
  usage: '/models [compare|recommend|fallback|cost|stats] [args...]',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    const action = args[0]?.toLowerCase() || 'help';

    switch (action) {
      case 'compare': {
        if (args.length < 3) {
          return {
            success: false,
            error: 'Usage: /models compare <model1> <model2>',
          };
        }

        const model1 = args[1];
        const model2 = args[2];

        const comparison = modelManager.compareModels(model1, model2);
        if (!comparison) {
          return {
            success: false,
            error: `Could not compare models. Check model names:\n  - ${model1}\n  - ${model2}`,
          };
        }

        const m1Info = modelManager.getModelInfo(model1)!;
        const m2Info = modelManager.getModelInfo(model2)!;

        let output = `# Model Comparison\n\n`;
        output += `## ${m1Info.name} vs ${m2Info.name}\n\n`;

        output += `**Speed:** ${m1Info.name} is ${comparison.differences.speed === 'faster' ? '**faster**' : comparison.differences.speed === 'slower' ? '**slower**' : 'similar speed'}\n\n`;
        output += `**Cost:** ${m1Info.name} is ${comparison.differences.cost === 'cheaper' ? '**cheaper**' : comparison.differences.cost === 'expensive' ? '**more expensive**' : 'similarly priced'}\n\n`;
        output += `**Quality:** ${m1Info.name} has ${comparison.differences.quality === 'higher' ? '**higher quality**' : comparison.differences.quality === 'lower' ? '**lower quality**' : 'similar quality'}\n\n`;

        if (comparison.differences.capabilities.length > 0) {
          output += `**Capability Differences:**\n`;
          for (const diff of comparison.differences.capabilities) {
            output += `  - ${diff}\n`;
          }
          output += '\n';
        }

        output += `**Pricing Comparison:**\n`;
        output += `  ${m1Info.name}: $${m1Info.pricing.inputPerMillion}/M input, $${m1Info.pricing.outputPerMillion}/M output\n`;
        output += `  ${m2Info.name}: $${m2Info.pricing.inputPerMillion}/M input, $${m2Info.pricing.outputPerMillion}/M output\n\n`;

        if (comparison.recommendation) {
          output += `**Recommendation:** ${comparison.recommendation}\n`;
        }

        context.addMessage({ role: 'system', content: output });
        return { success: true, clearInput: true };
      }

      case 'recommend': {
        const priority = args[1] as 'speed' | 'cost' | 'quality' | 'balanced' | undefined;
        if (!priority || !['speed', 'cost', 'quality', 'balanced'].includes(priority)) {
          return {
            success: false,
            error: 'Usage: /models recommend <speed|cost|quality|balanced> [--caching] [--thinking] [--vision]',
          };
        }

        const requiresCaching = args.includes('--caching');
        const requiresThinking = args.includes('--thinking');
        const requiresVision = args.includes('--vision');

        const recommended = modelManager.recommendModel({
          priority,
          requiresCaching,
          requiresThinking,
          requiresVision,
        });

        const info = modelManager.getModelInfo(recommended)!;

        let output = `# Model Recommendation\n\n`;
        output += `**Priority:** ${priority}\n`;
        if (requiresCaching || requiresThinking || requiresVision) {
          output += `**Requirements:**\n`;
          if (requiresCaching) output += `  - Prompt caching\n`;
          if (requiresThinking) output += `  - Extended thinking\n`;
          if (requiresVision) output += `  - Vision support\n`;
          output += '\n';
        }

        output += `**Recommended Model:** ${info.name}\n\n`;
        output += `**Why this model:**\n`;

        if (priority === 'speed') {
          output += `  - ${info.family === 'haiku' ? 'Fastest response times' : 'Good speed-quality balance'}\n`;
        } else if (priority === 'cost') {
          output += `  - $${info.pricing.inputPerMillion}/M input tokens (most cost-effective)\n`;
        } else if (priority === 'quality') {
          output += `  - ${info.family === 'opus' ? 'Highest quality reasoning' : 'Excellent quality'}\n`;
        } else {
          output += `  - Balanced speed, cost, and quality\n`;
        }

        output += `\n**Switch to this model:** \`/model ${info.id}\`\n`;

        context.addMessage({ role: 'system', content: output });
        return { success: true, clearInput: true };
      }

      case 'fallback': {
        if (args.length < 2) {
          const current = modelManager.getFallbackModel();
          let output = `# Fallback Model\n\n`;

          if (current) {
            const info = modelManager.getModelInfo(current)!;
            output += `**Current fallback:** ${info.name} (\`${current}\`)\n\n`;
            output += `The fallback model is automatically used when:\n`;
            output += `  - The primary model is overloaded\n`;
            output += `  - The primary model returns an error\n`;
            output += `  - Rate limits are exceeded\n\n`;
            output += `**Remove fallback:** \`/models fallback clear\`\n`;
          } else {
            output += `**No fallback model configured.**\n\n`;
            output += `Set a fallback model: \`/models fallback <model>\`\n`;
          }

          context.addMessage({ role: 'system', content: output });
          return { success: true, clearInput: true };
        }

        const action = args[1].toLowerCase();
        if (action === 'clear') {
          modelManager.setFallbackModel(undefined);
          context.addMessage({
            role: 'system',
            content: '✅ Fallback model cleared.',
          });
          return { success: true, clearInput: true };
        }

        const fallbackModel = args.slice(1).join(' ');
        const success = modelManager.setFallbackModel(fallbackModel);

        if (!success) {
          return {
            success: false,
            error: `Invalid model: ${fallbackModel}\n\nUse \`/model\` to see available models.`,
          };
        }

        const info = modelManager.getModelInfo(modelManager.getFallbackModel()!)!;
        context.addMessage({
          role: 'system',
          content: `✅ Fallback model set to ${info.name} (\`${info.id}\`)`,
        });

        return { success: true, clearInput: true };
      }

      case 'cost': {
        if (args.length === 1) {
          // Show total cost
          const totalCost = modelManager.getTotalCost();
          const stats = modelManager.getUsageStats();

          if (stats.length === 0) {
            context.addMessage({
              role: 'system',
              content: 'No usage data yet. Start a conversation to track costs!',
            });
            return { success: true, clearInput: true };
          }

          let output = `# Cost Tracking\n\n`;
          output += `**Total Cost:** $${totalCost.toFixed(4)}\n\n`;
          output += `**By Model:**\n`;

          for (const stat of stats) {
            const info = modelManager.getModelInfo(stat.model);
            output += `\n**${info?.name || stat.model}**\n`;
            output += `  - Cost: $${stat.cost.toFixed(4)}\n`;
            output += `  - Requests: ${stat.requestCount}\n`;
            output += `  - Input tokens: ${stat.inputTokens.toLocaleString()}\n`;
            output += `  - Output tokens: ${stat.outputTokens.toLocaleString()}\n`;
            if (stat.cacheReadTokens > 0) {
              output += `  - Cache reads: ${stat.cacheReadTokens.toLocaleString()} (saved $${((stat.inputTokens - stat.cacheReadTokens) * (info?.pricing.inputPerMillion || 0) / 1_000_000).toFixed(4)})\n`;
            }
            output += `  - Avg latency: ${stat.averageLatency.toFixed(0)}ms\n`;
            output += `  - Last used: ${stat.lastUsed.toLocaleString()}\n`;
          }

          context.addMessage({ role: 'system', content: output });
          return { success: true, clearInput: true };
        }

        // Calculate hypothetical cost
        if (args[1] === 'calc' || args[1] === 'calculate') {
          if (args.length < 5) {
            return {
              success: false,
              error: 'Usage: /models cost calc <model> <input-tokens> <output-tokens> [cache-write] [cache-read]',
            };
          }

          const model = args[2];
          const inputTokens = parseInt(args[3], 10);
          const outputTokens = parseInt(args[4], 10);
          const cacheWrite = args[5] ? parseInt(args[5], 10) : 0;
          const cacheRead = args[6] ? parseInt(args[6], 10) : 0;

          const cost = modelManager.calculateCost(model, inputTokens, outputTokens, cacheWrite, cacheRead);
          if (cost === null) {
            return {
              success: false,
              error: `Invalid model: ${model}`,
            };
          }

          const info = modelManager.getModelInfo(model)!;

          let output = `# Cost Calculation\n\n`;
          output += `**Model:** ${info.name}\n\n`;
          output += `**Usage:**\n`;
          output += `  - Input tokens: ${inputTokens.toLocaleString()}\n`;
          output += `  - Output tokens: ${outputTokens.toLocaleString()}\n`;
          if (cacheWrite > 0) output += `  - Cache write: ${cacheWrite.toLocaleString()}\n`;
          if (cacheRead > 0) output += `  - Cache read: ${cacheRead.toLocaleString()}\n`;
          output += `\n**Total Cost:** $${cost.toFixed(4)}\n`;

          context.addMessage({ role: 'system', content: output });
          return { success: true, clearInput: true };
        }

        return {
          success: false,
          error: 'Usage:\n  /models cost - Show total costs\n  /models cost calc <model> <input> <output> [cache-write] [cache-read] - Calculate cost',
        };
      }

      case 'stats': {
        const stats = modelManager.getUsageStats();

        if (stats.length === 0) {
          context.addMessage({
            role: 'system',
            content: 'No usage data yet.',
          });
          return { success: true, clearInput: true };
        }

        let output = `# Model Usage Statistics\n\n`;

        for (const stat of stats) {
          const info = modelManager.getModelInfo(stat.model);
          output += `**${info?.name || stat.model}**\n`;
          output += `  - Requests: ${stat.requestCount}\n`;
          output += `  - Total tokens: ${(stat.inputTokens + stat.outputTokens).toLocaleString()}\n`;
          output += `  - Total cost: $${stat.cost.toFixed(4)}\n`;
          output += `  - Avg cost/request: $${(stat.cost / stat.requestCount).toFixed(4)}\n`;
          output += `  - Avg latency: ${stat.averageLatency.toFixed(0)}ms\n`;
          output += `  - Last used: ${stat.lastUsed.toLocaleString()}\n\n`;
        }

        context.addMessage({ role: 'system', content: output });
        return { success: true, clearInput: true };
      }

      case 'export': {
        const json = modelManager.exportUsageStats();
        context.addMessage({
          role: 'system',
          content: `Usage statistics exported:\n\n\`\`\`json\n${json}\n\`\`\`\n\nCopy this data for external analysis.`,
        });
        return { success: true, clearInput: true };
      }

      case 'reset': {
        modelManager.resetUsageStats();
        context.addMessage({
          role: 'system',
          content: '✅ Usage statistics reset.',
        });
        return { success: true, clearInput: true };
      }

      case 'help':
      default: {
        let output = `# Advanced Model Management\n\n`;
        output += `**Commands:**\n\n`;
        output += `**Compare models:**\n`;
        output += `  \`/models compare <model1> <model2>\`\n`;
        output += `  Compare speed, cost, quality, and capabilities\n\n`;
        output += `**Get recommendation:**\n`;
        output += `  \`/models recommend <speed|cost|quality|balanced> [--caching] [--thinking]\`\n`;
        output += `  Get the best model for your needs\n\n`;
        output += `**Fallback model:**\n`;
        output += `  \`/models fallback\` - Show current fallback\n`;
        output += `  \`/models fallback <model>\` - Set fallback model\n`;
        output += `  \`/models fallback clear\` - Remove fallback\n\n`;
        output += `**Cost tracking:**\n`;
        output += `  \`/models cost\` - Show total costs by model\n`;
        output += `  \`/models cost calc <model> <input> <output>\` - Calculate cost\n\n`;
        output += `**Statistics:**\n`;
        output += `  \`/models stats\` - Show usage statistics\n`;
        output += `  \`/models export\` - Export stats as JSON\n`;
        output += `  \`/models reset\` - Reset all statistics\n`;

        context.addMessage({ role: 'system', content: output });
        return { success: true, clearInput: true };
      }
    }
  },
};
