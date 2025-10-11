/**
 * Task/Agent tool handler
 * Spawns sub-agents to handle complex, multi-step tasks
 */

import { AgentManager } from '../../agents/AgentManager.js';
import type { ToolHandler, ToolExecutionContext, ToolResult } from '../types.js';

// Global agent manager instance
let agentManager: AgentManager | null = null;

/**
 * Get or create agent manager instance
 */
async function getAgentManager(): Promise<AgentManager> {
  if (!agentManager) {
    agentManager = new AgentManager();
    await agentManager.initialize();
  }
  return agentManager;
}

export const taskHandler: ToolHandler = {
  async execute(input: Record<string, any>, context: ToolExecutionContext): Promise<ToolResult> {
    const { description, prompt, subagent_type = 'general-purpose' } = input;

    if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
      return {
        success: false,
        error: 'Task prompt is required and must be a non-empty string',
      };
    }

    try {
      // Get agent manager
      const manager = await getAgentManager();

      // Check if agent exists
      const agent = manager.getAgent(subagent_type);
      if (!agent) {
        return {
          success: false,
          error: `Unknown agent type: ${subagent_type}. Use /agents list to see available agents.`,
        };
      }

      // Execute the agent
      const result = await manager.executeAgent({
        agentId: subagent_type,
        prompt,
        description,
      });

      if (!result.success) {
        return {
          success: false,
          error: result.error || 'Agent execution failed',
        };
      }

      // Format the response
      let output = `# ${result.agentName} Report`;
      if (description) {
        output += `: ${description}`;
      }
      output += '\n\n';
      output += `**Task:** ${prompt.substring(0, 200)}${prompt.length > 200 ? '...' : ''}\n\n`;
      output += '---\n\n';
      output += result.output;

      if (result.duration) {
        output += `\n\n---\n\n*Completed in ${(result.duration / 1000).toFixed(2)}s*`;
      }

      return {
        success: true,
        output,
      };
    } catch (error) {
      return {
        success: false,
        error: `Task execution failed: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  },
};
