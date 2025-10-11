/**
 * Agent Manager
 * Manages agent discovery, loading, execution, and lifecycle
 */

import { readFile, writeFile, readdir, mkdir, access } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { homedir } from 'node:os';
import { AIClient } from '../ai/client.js';
import { AgentRegistry } from './AgentRegistry.js';
import type { AgentConfig, AgentRequest, AgentResult, AgentStatus, AgentDiscovery } from '../../types/agent.js';
import { CLAUDE_CODE_CONFIG_DIR } from '../../config/defaults.js';

const AGENTS_DIR = join(CLAUDE_CODE_CONFIG_DIR, 'agents');
const USER_AGENTS_FILE = join(AGENTS_DIR, 'user-agents.json');

export class AgentManager {
  private registry: AgentRegistry;
  private aiClient: AIClient;
  private usageTracking: Map<string, { count: number; lastUsed: Date }> = new Map();

  constructor() {
    this.registry = new AgentRegistry();
    this.aiClient = new AIClient({
      apiKey: process.env.ANTHROPIC_API_KEY || '',
    });
  }

  /**
   * Initialize agent system
   * Loads built-in and user agents
   */
  async initialize(): Promise<void> {
    // Load built-in agents
    await this.loadBuiltinAgents();

    // Load user agents
    await this.loadUserAgents();
  }

  /**
   * Load built-in agent definitions
   */
  private async loadBuiltinAgents(): Promise<void> {
    const builtinAgents: AgentConfig[] = [
      {
        id: 'general-purpose',
        name: 'General Purpose Agent',
        description: 'Multi-step task execution with access to all tools',
        version: '1.0.0',
        author: 'Sayga',
        systemPrompt: `You are a helpful assistant tasked with completing a specific objective autonomously.
You have access to all available tools and should use them as needed to complete the task.
Work step-by-step, and provide a clear final report of what you accomplished.
Focus on completing the task efficiently and accurately.`,
        category: 'general',
        tags: ['general', 'multi-step', 'autonomous'],
        source: 'builtin',
        autoActivate: true,
        examples: [
          {
            title: 'Code Refactoring',
            description: 'Refactor a function to improve readability',
            prompt: 'Refactor the calculateTotal function in src/utils.ts to be more readable and maintainable',
          },
          {
            title: 'Multi-file Changes',
            description: 'Make changes across multiple files',
            prompt: 'Update all import statements to use the new module path structure',
          },
        ],
      },
      {
        id: 'code-search',
        name: 'Code Search Agent',
        description: 'Search codebases for patterns, functions, and implementations',
        version: '1.0.0',
        author: 'Sayga',
        systemPrompt: `You are a specialized code search agent.
Your task is to search through codebases to find specific code patterns, functions, or implementations.
Use Glob and Grep tools effectively to locate code.
Provide a clear summary of what you found, with file paths and line numbers.
Always format your findings in a structured way for easy reference.`,
        category: 'code',
        tags: ['search', 'code', 'grep', 'glob'],
        allowedTools: ['Glob', 'Grep', 'Read'],
        source: 'builtin',
        examples: [
          {
            title: 'Find Function',
            description: 'Locate a specific function definition',
            prompt: 'Find all definitions of the processData function',
          },
          {
            title: 'Pattern Search',
            description: 'Search for code patterns',
            prompt: 'Find all files that use the deprecated API method',
          },
        ],
      },
      {
        id: 'research',
        name: 'Research Agent',
        description: 'Gather and synthesize information from web sources',
        version: '1.0.0',
        author: 'Sayga',
        systemPrompt: `You are a research specialist agent.
Your task is to gather and synthesize information from multiple sources.
Use WebSearch and WebFetch tools to gather information.
Provide a well-organized summary with sources cited.
Be thorough but concise, focusing on the most relevant information.`,
        category: 'research',
        tags: ['research', 'web', 'search', 'documentation'],
        allowedTools: ['WebSearch', 'WebFetch', 'Read', 'Write'],
        source: 'builtin',
        examples: [
          {
            title: 'Technology Research',
            description: 'Research a new technology or framework',
            prompt: 'Research the latest features in React 19 and summarize key changes',
          },
          {
            title: 'Best Practices',
            description: 'Find best practices for a topic',
            prompt: 'Research best practices for TypeScript error handling',
          },
        ],
      },
      {
        id: 'test-runner',
        name: 'Test Runner Agent',
        description: 'Execute and analyze test suites',
        version: '1.0.0',
        author: 'Sayga',
        systemPrompt: `You are a test execution specialist agent.
Your task is to run tests, analyze failures, and provide actionable debugging information.
Use Bash tool to execute test commands and Read tool to analyze test files.
Provide clear summaries of test results, failure analysis, and suggested fixes.`,
        category: 'testing',
        tags: ['testing', 'jest', 'vitest', 'debugging'],
        allowedTools: ['Bash', 'Read', 'Grep'],
        source: 'builtin',
        examples: [
          {
            title: 'Run Tests',
            description: 'Execute test suite and analyze failures',
            prompt: 'Run the test suite and analyze any failures',
          },
          {
            title: 'Debug Test',
            description: 'Debug a specific failing test',
            prompt: 'Debug why the authentication test is failing',
          },
        ],
      },
      {
        id: 'documenter',
        name: 'Documentation Agent',
        description: 'Generate and update code documentation',
        version: '1.0.0',
        author: 'Sayga',
        systemPrompt: `You are a documentation specialist agent.
Your task is to create comprehensive, clear documentation for code.
Read code files to understand functionality and generate appropriate documentation.
Follow standard documentation formats (JSDoc, TSDoc, etc.) and best practices.
Ensure documentation is accurate, helpful, and maintainable.`,
        category: 'documentation',
        tags: ['documentation', 'jsdoc', 'tsdoc', 'comments'],
        allowedTools: ['Read', 'Write', 'Edit', 'Glob'],
        source: 'builtin',
        examples: [
          {
            title: 'Generate JSDoc',
            description: 'Add JSDoc comments to functions',
            prompt: 'Add comprehensive JSDoc comments to all functions in src/utils.ts',
          },
          {
            title: 'Update README',
            description: 'Update project README',
            prompt: 'Update the README.md with current project structure and usage examples',
          },
        ],
      },
      {
        id: 'code-reviewer',
        name: 'Code Review Agent',
        description: 'Review code for quality, bugs, and best practices',
        version: '1.0.0',
        author: 'Sayga',
        systemPrompt: `You are a code review specialist agent.
Your task is to review code for quality, potential bugs, and adherence to best practices.
Analyze code structure, logic, performance, security, and maintainability.
Provide constructive feedback with specific suggestions for improvement.
Highlight both strengths and areas for improvement.`,
        category: 'code',
        tags: ['review', 'quality', 'security', 'best-practices'],
        allowedTools: ['Read', 'Grep', 'Glob'],
        source: 'builtin',
        examples: [
          {
            title: 'Review PR',
            description: 'Review a pull request',
            prompt: 'Review the changes in src/auth/ for security issues and code quality',
          },
          {
            title: 'Security Audit',
            description: 'Audit code for security vulnerabilities',
            prompt: 'Audit the API endpoints for security vulnerabilities',
          },
        ],
      },
      {
        id: 'refactorer',
        name: 'Refactoring Agent',
        description: 'Refactor code to improve structure and maintainability',
        version: '1.0.0',
        author: 'Sayga',
        systemPrompt: `You are a code refactoring specialist agent.
Your task is to refactor code to improve its structure, readability, and maintainability.
Identify code smells, duplication, and opportunities for improvement.
Apply appropriate refactoring patterns and best practices.
Ensure all changes are safe and preserve existing functionality.`,
        category: 'code',
        tags: ['refactoring', 'code-quality', 'patterns'],
        allowedTools: ['Read', 'Write', 'Edit', 'Grep', 'Glob'],
        source: 'builtin',
        examples: [
          {
            title: 'Extract Function',
            description: 'Extract repeated code into functions',
            prompt: 'Refactor src/components/ to extract repeated validation logic',
          },
          {
            title: 'Apply Pattern',
            description: 'Apply a design pattern',
            prompt: 'Refactor the data layer to use the Repository pattern',
          },
        ],
      },
    ];

    for (const agent of builtinAgents) {
      this.registry.register(agent);
    }
  }

  /**
   * Load user-defined agents
   */
  private async loadUserAgents(): Promise<void> {
    try {
      await access(USER_AGENTS_FILE);
      const content = await readFile(USER_AGENTS_FILE, 'utf-8');
      const userAgents: AgentConfig[] = JSON.parse(content);

      for (const agent of userAgents) {
        agent.source = 'user';
        this.registry.register(agent);
      }
    } catch {
      // No user agents file yet, that's okay
    }
  }

  /**
   * Save user agents to file
   */
  private async saveUserAgents(): Promise<void> {
    const userAgents = this.registry.findBySource('user');

    // Ensure directory exists
    await mkdir(dirname(USER_AGENTS_FILE), { recursive: true });

    await writeFile(USER_AGENTS_FILE, JSON.stringify(userAgents, null, 2), 'utf-8');
  }

  /**
   * Get agent configuration by ID
   */
  getAgent(id: string): AgentConfig | undefined {
    return this.registry.get(id);
  }

  /**
   * List all agents
   */
  listAgents(): AgentConfig[] {
    return this.registry.list();
  }

  /**
   * List active agents
   */
  listActiveAgents(): AgentConfig[] {
    return this.registry.listActive();
  }

  /**
   * Get agent status
   */
  getAgentStatus(id: string): AgentStatus | null {
    const config = this.registry.get(id);
    if (!config) {
      return null;
    }

    const usage = this.usageTracking.get(id);

    return {
      config,
      active: this.registry.isActive(id),
      lastUsed: usage?.lastUsed,
      usageCount: usage?.count || 0,
    };
  }

  /**
   * Activate an agent
   */
  activateAgent(id: string): boolean {
    return this.registry.activate(id);
  }

  /**
   * Deactivate an agent
   */
  deactivateAgent(id: string): boolean {
    return this.registry.deactivate(id);
  }

  /**
   * Add a new custom agent
   */
  async addAgent(config: AgentConfig): Promise<void> {
    config.source = 'user';
    this.registry.register(config);
    await this.saveUserAgents();
  }

  /**
   * Remove a custom agent
   */
  async removeAgent(id: string): Promise<boolean> {
    const agent = this.registry.get(id);
    if (!agent || agent.source === 'builtin') {
      return false; // Cannot remove built-in agents
    }

    const removed = this.registry.unregister(id);
    if (removed) {
      await this.saveUserAgents();
    }

    return removed;
  }

  /**
   * Update an agent configuration
   */
  async updateAgent(id: string, updates: Partial<AgentConfig>): Promise<boolean> {
    const agent = this.registry.get(id);
    if (!agent || agent.source === 'builtin') {
      return false; // Cannot update built-in agents
    }

    // Apply updates
    Object.assign(agent, updates);
    agent.id = id; // Ensure ID doesn't change

    await this.saveUserAgents();
    return true;
  }

  /**
   * Execute an agent
   */
  async executeAgent(request: AgentRequest): Promise<AgentResult> {
    const agent = this.registry.get(request.agentId);
    if (!agent) {
      return {
        success: false,
        error: `Agent not found: ${request.agentId}`,
        agentId: request.agentId,
        agentName: 'Unknown',
      };
    }

    const startTime = Date.now();

    try {
      // Update usage tracking
      const usage = this.usageTracking.get(agent.id) || { count: 0, lastUsed: new Date() };
      usage.count++;
      usage.lastUsed = new Date();
      this.usageTracking.set(agent.id, usage);

      // Create message
      const message = {
        role: 'user' as const,
        content: request.prompt,
      };

      // Determine model
      const model = agent.model || 'claude-sonnet-4-5-20250929';
      const maxTokens = request.maxTokens || agent.maxTokens || 4096;
      const temperature = request.temperature ?? agent.temperature;

      // Execute agent
      let output = '';

      if (request.stream) {
        // Streaming execution
        for await (const chunk of this.aiClient.streamMessage({
          model,
          max_tokens: maxTokens,
          temperature,
          system: agent.systemPrompt,
          messages: [message],
        })) {
          output += chunk;
        }
      } else {
        // Non-streaming execution
        for await (const chunk of this.aiClient.streamMessage({
          model,
          max_tokens: maxTokens,
          temperature,
          system: agent.systemPrompt,
          messages: [message],
        })) {
          output += chunk;
        }
      }

      const duration = Date.now() - startTime;

      return {
        success: true,
        output,
        agentId: agent.id,
        agentName: agent.name,
        duration,
        model,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        agentId: agent.id,
        agentName: agent.name,
        duration: Date.now() - startTime,
      };
    }
  }

  /**
   * Search agents
   */
  searchAgents(query: string): AgentConfig[] {
    return this.registry.search(query);
  }

  /**
   * Get agents by category
   */
  getAgentsByCategory(category: string): AgentConfig[] {
    return this.registry.findByCategory(category);
  }

  /**
   * Get agents by tag
   */
  getAgentsByTag(tag: string): AgentConfig[] {
    return this.registry.findByTag(tag);
  }

  /**
   * Discover all available agents
   */
  async discoverAgents(): Promise<AgentDiscovery> {
    return {
      builtin: this.registry.findBySource('builtin'),
      user: this.registry.findBySource('user'),
      marketplace: [], // TODO: Implement marketplace discovery
      plugin: this.registry.findBySource('plugin'),
    };
  }

  /**
   * Get registry statistics
   */
  getStatistics() {
    return this.registry.getStatistics();
  }

  /**
   * Export agent configuration
   */
  exportAgent(id: string): string | null {
    const agent = this.registry.get(id);
    if (!agent) {
      return null;
    }

    return JSON.stringify(agent, null, 2);
  }

  /**
   * Import agent from JSON
   */
  async importAgent(json: string): Promise<AgentConfig> {
    const config: AgentConfig = JSON.parse(json);

    // Validate required fields
    if (!config.id || !config.name || !config.description || !config.systemPrompt) {
      throw new Error('Invalid agent configuration: missing required fields');
    }

    await this.addAgent(config);
    return config;
  }
}
