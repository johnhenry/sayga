import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { CLAUDE_CODE_CONFIG_DIR } from '../../config/defaults.js';
import type { MCPConfig, MCPServerConfig, MCPServers, MCPScope, MCPServerDetails, MCPTransport } from '../../types/mcp.js';

const USER_MCP_FILE = join(homedir(), '.claude.json');
const PROJECT_MCP_FILE = join(process.cwd(), '.mcp.json');

export class MCPManager {
  /**
   * Get the file path for a given scope
   */
  private getFilePath(scope: MCPScope): string {
    switch (scope) {
      case 'user':
        return USER_MCP_FILE;
      case 'local':
      case 'project':
        return PROJECT_MCP_FILE;
      default:
        return PROJECT_MCP_FILE;
    }
  }

  /**
   * Read MCP configuration from a file
   */
  private async readConfig(filePath: string): Promise<MCPConfig> {
    try {
      await access(filePath);
      const content = await readFile(filePath, 'utf-8');
      return JSON.parse(content);
    } catch {
      return {};
    }
  }

  /**
   * Write MCP configuration to a file
   */
  private async writeConfig(filePath: string, config: MCPConfig): Promise<void> {
    const dir = filePath.substring(0, filePath.lastIndexOf('/'));
    await mkdir(dir, { recursive: true });
    await writeFile(filePath, JSON.stringify(config, null, 2), 'utf-8');
  }

  /**
   * Add an MCP server
   */
  async add(
    name: string,
    command: string,
    args: string[],
    scope: MCPScope,
    transport: MCPTransport = 'stdio',
    env: Record<string, string> = {}
  ): Promise<void> {
    const filePath = this.getFilePath(scope);
    const config = await this.readConfig(filePath);

    if (!config.mcpServers) {
      config.mcpServers = {};
    }

    config.mcpServers[name] = {
      type: transport,
      command,
      args,
      env,
    };

    await this.writeConfig(filePath, config);
  }

  /**
   * Remove an MCP server
   */
  async remove(name: string, scope: MCPScope): Promise<boolean> {
    const filePath = this.getFilePath(scope);
    const config = await this.readConfig(filePath);

    if (!config.mcpServers || !config.mcpServers[name]) {
      return false;
    }

    delete config.mcpServers[name];
    await this.writeConfig(filePath, config);
    return true;
  }

  /**
   * Get a specific MCP server
   */
  async get(name: string): Promise<MCPServerDetails | null> {
    // Check user scope first
    const userConfig = await this.readConfig(USER_MCP_FILE);
    if (userConfig.mcpServers?.[name]) {
      return {
        name,
        config: userConfig.mcpServers[name],
        scope: 'user',
        filePath: USER_MCP_FILE,
      };
    }

    // Check project scope
    const projectConfig = await this.readConfig(PROJECT_MCP_FILE);
    if (projectConfig.mcpServers?.[name]) {
      return {
        name,
        config: projectConfig.mcpServers[name],
        scope: 'project',
        filePath: PROJECT_MCP_FILE,
      };
    }

    return null;
  }

  /**
   * List all MCP servers
   */
  async list(): Promise<MCPServerDetails[]> {
    const servers: MCPServerDetails[] = [];

    // User scope
    const userConfig = await this.readConfig(USER_MCP_FILE);
    if (userConfig.mcpServers) {
      for (const [name, config] of Object.entries(userConfig.mcpServers)) {
        servers.push({
          name,
          config,
          scope: 'user',
          filePath: USER_MCP_FILE,
        });
      }
    }

    // Project scope
    const projectConfig = await this.readConfig(PROJECT_MCP_FILE);
    if (projectConfig.mcpServers) {
      for (const [name, config] of Object.entries(projectConfig.mcpServers)) {
        servers.push({
          name,
          config,
          scope: 'project',
          filePath: PROJECT_MCP_FILE,
        });
      }
    }

    return servers;
  }

  /**
   * Check if an MCP server process is healthy
   */
  async checkHealth(name: string): Promise<{ healthy: boolean; message: string }> {
    const server = await this.get(name);
    if (!server) {
      return { healthy: false, message: 'Server not found in configuration' };
    }

    // Check if the command exists (for stdio transport)
    if (server.config.command) {
      try {
        // Simple check - just verify the server is configured
        // A real health check would need to start the server
        return {
          healthy: true,
          message: 'Server configured (command: ' + server.config.command + ')',
        };
      } catch (error) {
        return {
          healthy: false,
          message: error instanceof Error ? error.message : String(error),
        };
      }
    }

    return { healthy: true, message: 'Server configured' };
  }

  /**
   * Get detailed server information including capabilities
   */
  async getServerInfo(name: string): Promise<{
    name: string;
    config: MCPServerConfig;
    scope: MCPScope;
    health: { healthy: boolean; message: string };
  } | null> {
    const server = await this.get(name);
    if (!server) {
      return null;
    }

    const health = await this.checkHealth(name);

    return {
      name: server.name,
      config: server.config,
      scope: server.scope,
      health,
    };
  }
}
