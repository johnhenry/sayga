/**
 * /usage command - Show token usage and costs
 */

import type { SlashCommand, CommandContext, CommandResult } from '../types.js';

export const usageCommand: SlashCommand = {
  name: 'usage',
  aliases: ['tokens', 'cost'],
  description: 'Show token usage and estimated costs',
  usage: '/usage',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    const contextManager = (context as any).contextManager;
    const inputTokens = (context as any).cumulativeInputTokens || 0;
    const outputTokens = (context as any).cumulativeOutputTokens || 0;

    let output = '📊 Token Usage & Costs\n\n';

    // Session totals (from cumulative tracking)
    if (inputTokens > 0 || outputTokens > 0) {
      const totalTokens = inputTokens + outputTokens;
      output += `🔢 Session Totals:\n`;
      output += `   Input Tokens:  ${inputTokens.toLocaleString()}\n`;
      output += `   Output Tokens: ${outputTokens.toLocaleString()}\n`;
      output += `   Total Tokens:  ${totalTokens.toLocaleString()}\n\n`;
    }

    // Current context usage
    if (contextManager) {
      try {
        const stats = contextManager.getStats(context.messages);
        output += `💬 Current Context:\n`;
        output += `   Messages: ${context.messages.length}\n`;
        output += `   Files: ${stats.fileCount}\n`;
        output += `   Message Tokens: ${stats.messageTokens.toLocaleString()}\n`;
        output += `   Total Tokens: ${stats.totalTokens.toLocaleString()}\n`;
        output += `   Estimated Cost: $${stats.totalCost.toFixed(4)}\n\n`;

        // Usage percentage
        const usage = contextManager.getUsagePercentage(context.messages);
        const usageBar = this.createProgressBar(usage, 20);
        output += `📈 Context Usage: ${usage}%\n`;
        output += `   ${usageBar}\n\n`;

        // Warnings
        if (usage > 90) {
          output += `⚠️  Warning: Context usage above 90%!\n`;
          output += `   Consider using /compact or /context clear\n\n`;
        } else if (usage > 70) {
          output += `ℹ️  Context usage above 70%\n`;
          output += `   Monitor carefully to avoid hitting limits\n\n`;
        }
      } catch (error) {
        output += `💬 Current Context: Unable to calculate\n\n`;
      }
    }

    // Pricing info (using current model pricing)
    output += `💰 Pricing (Claude Sonnet 4.5):\n`;
    output += `   Input:  $3.00 per 1M tokens\n`;
    output += `   Output: $15.00 per 1M tokens\n\n`;

    // Session cost estimate
    if (inputTokens > 0 || outputTokens > 0) {
      const inputCost = (inputTokens / 1_000_000) * 3.0;
      const outputCost = (outputTokens / 1_000_000) * 15.0;
      const totalCost = inputCost + outputCost;

      output += `💵 Session Cost Estimate:\n`;
      output += `   Input:  $${inputCost.toFixed(4)}\n`;
      output += `   Output: $${outputCost.toFixed(4)}\n`;
      output += `   Total:  $${totalCost.toFixed(4)}\n`;
    }

    context.addMessage({
      role: 'system',
      content: output,
    });

    return { success: true, clearInput: true };
  },

  /**
   * Create a simple ASCII progress bar
   */
  createProgressBar(percentage: number, width: number): string {
    const filled = Math.round((percentage / 100) * width);
    const empty = width - filled;
    return '[' + '█'.repeat(filled) + '░'.repeat(empty) + ']';
  },
};
