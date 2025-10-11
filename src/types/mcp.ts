/**
 * MCP (Model Context Protocol) server configuration types
 */

export type MCPTransport = 'stdio' | 'sse' | 'http';
export type MCPScope = 'local' | 'user' | 'project';

export interface MCPServerConfig {
  type: MCPTransport;
  command: string;
  args: string[];
  env: Record<string, string>;
}

export interface MCPServers {
  [name: string]: MCPServerConfig;
}

export interface MCPConfig {
  mcpServers?: MCPServers;
  [key: string]: unknown;
}

export interface MCPServerDetails {
  name: string;
  config: MCPServerConfig;
  scope: MCPScope;
  filePath: string;
}
