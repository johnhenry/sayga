/**
 * /agents command - Manage AI subagents
 */

import type { SlashCommand, CommandContext, CommandResult } from '../types.js';
import { AgentManager } from '../../agents/AgentManager.js';

// Singleton agent manager
let agentManager: AgentManager | null = null;

async function getAgentManager(): Promise<AgentManager> {
  if (!agentManager) {
    agentManager = new AgentManager();
    await agentManager.initialize();
  }
  return agentManager;
}

export const agentsCommand: SlashCommand = {
  name: 'agents',
  aliases: ['agent', 'subagents'],
  description: 'List and manage AI subagents',
  usage: '/agents [list|info <id>|activate <id>|deactivate <id>|search <query>|stats]',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    const action = args[0]?.toLowerCase() || 'list';

    try {
      const manager = await getAgentManager();
      let output = '';

      switch (action) {
        case 'list': {
          const agents = manager.listAgents();
          output = this.formatAgentList(agents, manager);
          break;
        }

        case 'info': {
          const agentId = args[1];
          if (!agentId) {
            return {
              success: false,
              error: 'Usage: /agents info <agent-id>',
            };
          }

          const status = manager.getAgentStatus(agentId);
          if (!status) {
            return {
              success: false,
              error: `Agent not found: ${agentId}`,
            };
          }

          output = this.formatAgentInfo(status);
          break;
        }

        case 'activate': {
          const agentId = args[1];
          if (!agentId) {
            return {
              success: false,
              error: 'Usage: /agents activate <agent-id>',
            };
          }

          const success = manager.activateAgent(agentId);
          if (!success) {
            return {
              success: false,
              error: `Failed to activate agent: ${agentId}`,
            };
          }

          output = `✅ Activated agent: ${agentId}`;
          break;
        }

        case 'deactivate': {
          const agentId = args[1];
          if (!agentId) {
            return {
              success: false,
              error: 'Usage: /agents deactivate <agent-id>',
            };
          }

          const success = manager.deactivateAgent(agentId);
          if (!success) {
            return {
              success: false,
              error: `Failed to deactivate agent: ${agentId}`,
            };
          }

          output = `✅ Deactivated agent: ${agentId}`;
          break;
        }

        case 'search': {
          const query = args.slice(1).join(' ');
          if (!query) {
            return {
              success: false,
              error: 'Usage: /agents search <query>',
            };
          }

          const results = manager.searchAgents(query);
          output = this.formatSearchResults(results, query);
          break;
        }

        case 'stats': {
          const stats = manager.getStatistics();
          output = this.formatStatistics(stats);
          break;
        }

        case 'category': {
          const category = args[1];
          if (!category) {
            return {
              success: false,
              error: 'Usage: /agents category <category-name>',
            };
          }

          const agents = manager.getAgentsByCategory(category);
          output = this.formatAgentList(agents, manager, `Category: ${category}`);
          break;
        }

        default:
          return {
            success: false,
            error: `Unknown action: ${action}\nUsage: ${this.usage}`,
          };
      }

      context.addMessage({
        role: 'system',
        content: output,
      });

      return { success: true, clearInput: true };
    } catch (error) {
      return {
        success: false,
        error: `Agent command failed: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  },

  /**
   * Format agent list
   */
  formatAgentList(agents: any[], manager: AgentManager, title?: string): string {
    let output = `🤖 ${title || 'AI Subagents'}\n\n`;

    if (agents.length === 0) {
      output += 'No agents found.\n';
      return output;
    }

    // Group by category
    const byCategory: Record<string, any[]> = {};
    for (const agent of agents) {
      const category = agent.category || 'other';
      if (!byCategory[category]) {
        byCategory[category] = [];
      }
      byCategory[category].push(agent);
    }

    // Display by category
    for (const [category, categoryAgents] of Object.entries(byCategory)) {
      output += `\n**${category.charAt(0).toUpperCase() + category.slice(1)}**\n`;

      for (const agent of categoryAgents) {
        const isActive = manager.getAgentStatus(agent.id)?.active;
        const activeMarker = isActive ? '✅' : '⚪';
        const source = agent.source === 'builtin' ? '' : ` [${agent.source}]`;

        output += `  ${activeMarker} **${agent.id}** - ${agent.description}${source}\n`;
      }
    }

    output += '\n📖 Usage:\n';
    output += '  /agents info <id> - View agent details\n';
    output += '  /agents activate <id> - Activate an agent\n';
    output += '  /agents deactivate <id> - Deactivate an agent\n';
    output += '  /agents search <query> - Search agents\n';
    output += '  /agents stats - View statistics\n';

    return output;
  },

  /**
   * Format agent info
   */
  formatAgentInfo(status: any): string {
    const agent = status.config;
    let output = `🤖 Agent: ${agent.name}\n\n`;

    output += `**ID:** ${agent.id}\n`;
    output += `**Description:** ${agent.description}\n`;
    output += `**Version:** ${agent.version}\n`;

    if (agent.author) {
      output += `**Author:** ${agent.author}\n`;
    }

    output += `**Category:** ${agent.category || 'general'}\n`;
    output += `**Source:** ${agent.source || 'unknown'}\n`;
    output += `**Status:** ${status.active ? '✅ Active' : '⚪ Inactive'}\n`;

    if (agent.tags && agent.tags.length > 0) {
      output += `**Tags:** ${agent.tags.join(', ')}\n`;
    }

    if (status.usageCount > 0) {
      output += `\n**Usage Statistics:**\n`;
      output += `  • Total executions: ${status.usageCount}\n`;
      if (status.lastUsed) {
        output += `  • Last used: ${status.lastUsed.toLocaleString()}\n`;
      }
    }

    if (agent.allowedTools && agent.allowedTools.length > 0) {
      output += `\n**Allowed Tools:** ${agent.allowedTools.join(', ')}\n`;
    }

    if (agent.examples && agent.examples.length > 0) {
      output += `\n**Examples:**\n`;
      for (const example of agent.examples) {
        output += `\n  **${example.title}**\n`;
        output += `  ${example.description}\n`;
        output += `  \`${example.prompt.substring(0, 100)}${example.prompt.length > 100 ? '...' : ''}\`\n`;
      }
    }

    return output;
  },

  /**
   * Format search results
   */
  formatSearchResults(results: any[], query: string): string {
    let output = `🔍 Search Results for "${query}"\n\n`;

    if (results.length === 0) {
      output += 'No agents found matching your query.\n';
      return output;
    }

    output += `Found ${results.length} agent${results.length === 1 ? '' : 's'}:\n\n`;

    for (const agent of results) {
      output += `  • **${agent.id}** - ${agent.description}\n`;
      if (agent.tags && agent.tags.length > 0) {
        output += `    Tags: ${agent.tags.join(', ')}\n`;
      }
    }

    return output;
  },

  /**
   * Format statistics
   */
  formatStatistics(stats: any): string {
    let output = '📊 Agent Statistics\n\n';

    output += `**Total Agents:** ${stats.total}\n`;
    output += `**Active Agents:** ${stats.active}\n\n`;

    if (Object.keys(stats.byCategory).length > 0) {
      output += '**By Category:**\n';
      for (const [category, count] of Object.entries(stats.byCategory)) {
        output += `  • ${category}: ${count}\n`;
      }
      output += '\n';
    }

    if (Object.keys(stats.bySource).length > 0) {
      output += '**By Source:**\n';
      for (const [source, count] of Object.entries(stats.bySource)) {
        output += `  • ${source}: ${count}\n`;
      }
    }

    return output;
  },
};
