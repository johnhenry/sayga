/**
 * Agent type definitions for the sub-agent system
 */

import type { Anthropic } from '@anthropic-ai/sdk';

/**
 * Agent configuration defining behavior and capabilities
 */
export interface AgentConfig {
  id: string;
  name: string;
  description: string;
  version: string;
  author?: string;

  // Agent behavior
  systemPrompt: string;
  model?: string; // Default model for this agent
  maxTokens?: number;
  temperature?: number;

  // Tool access control
  allowedTools?: string[]; // If specified, only these tools are available
  deniedTools?: string[]; // Tools explicitly denied

  // Agent metadata
  tags?: string[]; // For categorization and search
  category?: 'general' | 'code' | 'research' | 'testing' | 'documentation' | 'custom';

  // Usage examples
  examples?: AgentExample[];

  // Configuration
  active?: boolean; // Whether agent is currently active
  autoActivate?: boolean; // Activate on startup

  // Source tracking
  source?: 'builtin' | 'user' | 'marketplace' | 'plugin';
  filePath?: string; // Path to agent definition file
}

/**
 * Example usage for an agent
 */
export interface AgentExample {
  title: string;
  description: string;
  prompt: string;
  expectedOutcome?: string;
}

/**
 * Agent execution request
 */
export interface AgentRequest {
  agentId: string;
  prompt: string;
  description?: string;
  context?: Record<string, any>;

  // Execution options
  maxTokens?: number;
  temperature?: number;
  stream?: boolean;
}

/**
 * Agent execution result
 */
export interface AgentResult {
  success: boolean;
  output?: string;
  error?: string;

  // Execution metadata
  agentId: string;
  agentName: string;
  duration?: number;
  tokensUsed?: number;
  model?: string;
}

/**
 * Agent status information
 */
export interface AgentStatus {
  config: AgentConfig;
  active: boolean;
  lastUsed?: Date;
  usageCount?: number;
}

/**
 * Agent marketplace entry
 */
export interface MarketplaceAgent {
  id: string;
  name: string;
  description: string;
  author: string;
  version: string;
  category: string;
  tags: string[];
  downloads?: number;
  rating?: number;
  url: string; // URL to download agent definition
  installed: boolean;
}

/**
 * Agent discovery result
 */
export interface AgentDiscovery {
  builtin: AgentConfig[];
  user: AgentConfig[];
  marketplace: MarketplaceAgent[];
  plugin: AgentConfig[];
}

/**
 * Agent registry for managing all agents
 */
export interface AgentRegistry {
  agents: Map<string, AgentConfig>;
  activeAgents: Set<string>;

  // Lifecycle
  register(config: AgentConfig): void;
  unregister(id: string): boolean;
  get(id: string): AgentConfig | undefined;
  list(): AgentConfig[];

  // Activation
  activate(id: string): boolean;
  deactivate(id: string): boolean;
  isActive(id: string): boolean;

  // Search
  search(query: string): AgentConfig[];
  findByCategory(category: string): AgentConfig[];
  findByTag(tag: string): AgentConfig[];
}
