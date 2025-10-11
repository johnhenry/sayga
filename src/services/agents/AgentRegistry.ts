/**
 * Agent Registry
 * Central registry for managing agent configurations and state
 */

import type { AgentConfig } from '../../types/agent.js';

export class AgentRegistry {
  private agents: Map<string, AgentConfig> = new Map();
  private activeAgents: Set<string> = new Set();

  /**
   * Register a new agent configuration
   */
  register(config: AgentConfig): void {
    this.agents.set(config.id, config);

    // Auto-activate if configured
    if (config.autoActivate) {
      this.activeAgents.add(config.id);
    }
  }

  /**
   * Unregister an agent
   */
  unregister(id: string): boolean {
    this.activeAgents.delete(id);
    return this.agents.delete(id);
  }

  /**
   * Get agent configuration by ID
   */
  get(id: string): AgentConfig | undefined {
    return this.agents.get(id);
  }

  /**
   * List all registered agents
   */
  list(): AgentConfig[] {
    return Array.from(this.agents.values());
  }

  /**
   * List active agents
   */
  listActive(): AgentConfig[] {
    return Array.from(this.activeAgents)
      .map((id) => this.agents.get(id))
      .filter((agent): agent is AgentConfig => agent !== undefined);
  }

  /**
   * Activate an agent
   */
  activate(id: string): boolean {
    const agent = this.agents.get(id);
    if (!agent) {
      return false;
    }

    this.activeAgents.add(id);
    agent.active = true;
    return true;
  }

  /**
   * Deactivate an agent
   */
  deactivate(id: string): boolean {
    const agent = this.agents.get(id);
    if (!agent) {
      return false;
    }

    this.activeAgents.delete(id);
    agent.active = false;
    return true;
  }

  /**
   * Check if agent is active
   */
  isActive(id: string): boolean {
    return this.activeAgents.has(id);
  }

  /**
   * Search agents by name or description
   */
  search(query: string): AgentConfig[] {
    const lowerQuery = query.toLowerCase();
    return this.list().filter(
      (agent) =>
        agent.name.toLowerCase().includes(lowerQuery) ||
        agent.description.toLowerCase().includes(lowerQuery) ||
        agent.tags?.some((tag) => tag.toLowerCase().includes(lowerQuery))
    );
  }

  /**
   * Find agents by category
   */
  findByCategory(category: string): AgentConfig[] {
    return this.list().filter((agent) => agent.category === category);
  }

  /**
   * Find agents by tag
   */
  findByTag(tag: string): AgentConfig[] {
    return this.list().filter((agent) => agent.tags?.includes(tag));
  }

  /**
   * Find agents by source
   */
  findBySource(source: 'builtin' | 'user' | 'marketplace' | 'plugin'): AgentConfig[] {
    return this.list().filter((agent) => agent.source === source);
  }

  /**
   * Clear all agents
   */
  clear(): void {
    this.agents.clear();
    this.activeAgents.clear();
  }

  /**
   * Get registry statistics
   */
  getStatistics(): {
    total: number;
    active: number;
    byCategory: Record<string, number>;
    bySource: Record<string, number>;
  } {
    const byCategory: Record<string, number> = {};
    const bySource: Record<string, number> = {};

    for (const agent of this.agents.values()) {
      // Count by category
      if (agent.category) {
        byCategory[agent.category] = (byCategory[agent.category] || 0) + 1;
      }

      // Count by source
      if (agent.source) {
        bySource[agent.source] = (bySource[agent.source] || 0) + 1;
      }
    }

    return {
      total: this.agents.size,
      active: this.activeAgents.size,
      byCategory,
      bySource,
    };
  }
}
