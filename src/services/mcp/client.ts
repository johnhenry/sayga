import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import type { MCPServerConfig } from '../../types/mcp.js';
import type { Tool, Resource, Prompt } from '@modelcontextprotocol/sdk/types.js';

/**
 * MCP Client wrapper using the official MCP TypeScript SDK
 */
export class MCPClient {
  private client: Client;
  private transport: StdioClientTransport | null = null;
  private tools: Tool[] = [];
  private resources: Resource[] = [];
  private prompts: Prompt[] = [];
  private connected = false;
  private lastHealthCheck: Date | null = null;
  private isHealthy = false;

  constructor(
    private name: string,
    private config: MCPServerConfig
  ) {
    // Create the MCP client
    this.client = new Client(
      {
        name: 'sayga',
        version: '1.0.0',
      },
      {
        capabilities: {},
      }
    );
  }

  /**
   * Connect to the MCP server
   */
  async connect(): Promise<void> {
    if (this.connected) {
      return; // Already connected
    }

    // Create stdio transport
    this.transport = new StdioClientTransport({
      command: this.config.command,
      args: this.config.args,
      env: { ...process.env, ...this.config.env },
      stderr: 'pipe', // Capture stderr
    });

    // Handle transport events
    this.transport.onerror = (error) => {
      console.error(`[MCP Client ${this.name}] Transport error:`, error);
    };

    this.transport.onclose = () => {
      console.error(`[MCP Client ${this.name}] Transport closed`);
      this.connected = false;
    };

    // Connect client to transport
    await this.client.connect(this.transport);

    this.connected = true;

    // Load available capabilities
    await this.loadTools();
    await this.loadResources();
    await this.loadPrompts();

    // Mark as healthy after successful connection
    this.isHealthy = true;
    this.lastHealthCheck = new Date();
  }

  /**
   * Load available tools from the MCP server
   */
  private async loadTools(): Promise<void> {
    try {
      const result = await this.client.listTools();
      this.tools = result.tools || [];
    } catch (error) {
      console.error(`[MCP Client ${this.name}] Failed to load tools:`, error);
      this.tools = [];
    }
  }

  /**
   * Load available resources from the MCP server
   */
  private async loadResources(): Promise<void> {
    try {
      const result = await this.client.listResources();
      this.resources = result.resources || [];
    } catch (error) {
      console.error(`[MCP Client ${this.name}] Failed to load resources:`, error);
      this.resources = [];
    }
  }

  /**
   * Load available prompts from the MCP server
   */
  private async loadPrompts(): Promise<void> {
    try {
      const result = await this.client.listPrompts();
      this.prompts = result.prompts || [];
    } catch (error) {
      console.error(`[MCP Client ${this.name}] Failed to load prompts:`, error);
      this.prompts = [];
    }
  }

  /**
   * Get available tools
   */
  getTools(): Tool[] {
    return this.tools;
  }

  /**
   * Get available resources
   */
  getResources(): Resource[] {
    return this.resources;
  }

  /**
   * Get available prompts
   */
  getPrompts(): Prompt[] {
    return this.prompts;
  }

  /**
   * Call a tool on the MCP server
   */
  async callTool(name: string, args: Record<string, any>): Promise<any> {
    if (!this.connected) {
      throw new Error('MCP client not connected');
    }

    const result = await this.client.callTool({
      name,
      arguments: args,
    });

    return result;
  }

  /**
   * Read a resource from the MCP server
   */
  async readResource(uri: string): Promise<any> {
    if (!this.connected) {
      throw new Error('MCP client not connected');
    }

    const result = await this.client.readResource({ uri });
    return result;
  }

  /**
   * Get a prompt from the MCP server
   */
  async getPrompt(name: string, args?: Record<string, string>): Promise<any> {
    if (!this.connected) {
      throw new Error('MCP client not connected');
    }

    const result = await this.client.getPrompt({
      name,
      arguments: args,
    });

    return result;
  }

  /**
   * Check server health by attempting to list tools
   */
  async checkHealth(): Promise<boolean> {
    if (!this.connected) {
      this.isHealthy = false;
      return false;
    }

    try {
      await this.client.listTools();
      this.isHealthy = true;
      this.lastHealthCheck = new Date();
      return true;
    } catch (error) {
      console.error(`[MCP Client ${this.name}] Health check failed:`, error);
      this.isHealthy = false;
      this.lastHealthCheck = new Date();
      return false;
    }
  }

  /**
   * Get health status
   */
  getHealthStatus(): { healthy: boolean; lastCheck: Date | null } {
    return {
      healthy: this.isHealthy,
      lastCheck: this.lastHealthCheck,
    };
  }

  /**
   * Disconnect from the MCP server
   */
  async disconnect(): Promise<void> {
    if (this.transport) {
      await this.transport.close();
      this.transport = null;
    }
    this.connected = false;
    this.isHealthy = false;
    this.tools = [];
    this.resources = [];
    this.prompts = [];
  }

  /**
   * Check if client is connected
   */
  isConnected(): boolean {
    return this.connected;
  }

  /**
   * Get server name
   */
  getName(): string {
    return this.name;
  }

  /**
   * Get full server info including all capabilities
   */
  getServerInfo(): {
    name: string;
    connected: boolean;
    healthy: boolean;
    lastHealthCheck: Date | null;
    toolCount: number;
    resourceCount: number;
    promptCount: number;
  } {
    return {
      name: this.name,
      connected: this.connected,
      healthy: this.isHealthy,
      lastHealthCheck: this.lastHealthCheck,
      toolCount: this.tools.length,
      resourceCount: this.resources.length,
      promptCount: this.prompts.length,
    };
  }
}
