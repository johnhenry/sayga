/**
 * /status command - Show system status
 */

import type { SlashCommand, CommandContext, CommandResult } from '../types.js';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Read version from package.json
let version = '0.0.0';
try {
  const packageJsonPath = join(process.cwd(), 'package.json');
  const packageJson = JSON.parse(readFileSync(packageJsonPath, 'utf-8'));
  version = packageJson.version;
} catch {
  // Fallback version
}

export const statusCommand: SlashCommand = {
  name: 'status',
  description: 'Show system status and diagnostics',
  usage: '/status',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    const contextManager = (context as any).contextManager;
    const sessionManager = (context as any).sessionManager;
    const fileHistoryManager = (context as any).fileHistoryManager;
    const checkpointManager = (context as any).checkpointManager;
    const toolManager = (context as any).toolManager;
    const mcpClients = (context as any).mcpClients || [];

    let output = '🔍 System Status\n\n';

    // Version info
    output += `📦 Version: v${version}\n`;
    output += `💻 Platform: ${process.platform} ${process.arch}\n`;
    output += `🟢 Node: ${process.version}\n\n`;

    // Session info
    if (sessionManager) {
      const sessionId = sessionManager.getCurrentSessionId?.() || 'unknown';
      output += `📂 Session ID: ${sessionId}\n`;
    }

    // Message count
    output += `💬 Messages: ${context.messages.length}\n\n`;

    // Context manager status
    if (contextManager) {
      try {
        const stats = contextManager.getStats(context.messages);
        output += `🧠 Context:\n`;
        output += `   Files: ${stats.fileCount}\n`;
        output += `   Tokens: ${stats.totalTokens.toLocaleString()}\n`;
        output += `   Cost: $${stats.totalCost.toFixed(4)}\n\n`;
      } catch (error) {
        output += `🧠 Context: Not available\n\n`;
      }
    }

    // File history status
    if (fileHistoryManager) {
      try {
        const histStats = fileHistoryManager.getStats();
        output += `📝 File History:\n`;
        output += `   Snapshots: ${histStats.totalSnapshots}\n`;
        output += `   Tracked Files: ${histStats.trackedFiles}\n`;
        output += `   Total Backups: ${histStats.totalBackups}\n\n`;
      } catch (error) {
        output += `📝 File History: Not initialized\n\n`;
      }
    }

    // Git checkpoint status
    if (checkpointManager) {
      try {
        const state = checkpointManager.getState();
        const checkpoints = Object.values(state.checkpoints);
        output += `🔖 Git Checkpoints:\n`;
        output += `   Status: ${state.status}\n`;
        output += `   Checkpoints: ${checkpoints.length}\n\n`;
      } catch (error) {
        output += `🔖 Git Checkpoints: Not initialized\n\n`;
      }
    }

    // Tool manager status
    if (toolManager) {
      try {
        const tools = toolManager.getToolDefinitions();
        output += `🔧 Tools:\n`;
        output += `   Available: ${tools.length}\n\n`;
      } catch (error) {
        output += `🔧 Tools: Not available\n\n`;
      }
    }

    // MCP client status
    if (mcpClients.length > 0) {
      output += `🔌 MCP Clients:\n`;
      for (const client of mcpClients) {
        const name = client.getName ? client.getName() : 'unknown';
        const connected = client.isConnected ? client.isConnected() : false;
        output += `   ${connected ? '✓' : '✗'} ${name}\n`;
      }
      output += '\n';
    }

    // Working directory
    output += `📁 Working Directory:\n`;
    output += `   ${process.cwd()}\n\n`;

    // Memory usage
    const mem = process.memoryUsage();
    output += `💾 Memory:\n`;
    output += `   RSS: ${Math.round(mem.rss / 1024 / 1024)}MB\n`;
    output += `   Heap: ${Math.round(mem.heapUsed / 1024 / 1024)}MB / ${Math.round(mem.heapTotal / 1024 / 1024)}MB\n`;

    context.addMessage({
      role: 'system',
      content: output,
    });

    return { success: true, clearInput: true };
  },
};
