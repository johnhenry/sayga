/**
 * /mcp command - Manage MCP servers
 */

import type { SlashCommand, CommandContext, CommandResult } from '../types.js';
import { MCPManager } from '../../mcp/manager.js';

export const mcpCommand: SlashCommand = {
  name: 'mcp',
  aliases: ['servers'],
  description: 'Manage Model Context Protocol (MCP) servers',
  usage: '/mcp [list|info <server>|health <server>|reload]',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    const subcommand = args[0]?.toLowerCase() || 'list';
    const mcpManager = new MCPManager();

    try {
      switch (subcommand) {
        case 'list': {
          const servers = await mcpManager.list();

          let output = '🔌 MCP Servers\n\n';

          if (servers.length === 0) {
            output += 'No MCP servers configured.\n\n';
            output += 'Add servers to ~/.claude/settings.json under "mcp.servers"\n';
          } else {
            for (const server of servers) {
              output += `📦 ${server.name}\n`;
              output += `   Type: ${server.config.command ? 'stdio' : 'sse'}\n`;
              if (server.config.command) {
                output += `   Command: ${server.config.command}\n`;
              }
              if (server.config.url) {
                output += `   URL: ${server.config.url}\n`;
              }
              output += '\n';
            }
            output += `Total: ${servers.length} server${servers.length === 1 ? '' : 's'}\n`;
          }

          context.addMessage({
            role: 'system',
            content: output,
          });

          return { success: true, clearInput: true };
        }

        case 'info': {
          const serverName = args[1];
          if (!serverName) {
            return {
              success: false,
              error: 'Usage: /mcp info <server-name>',
            };
          }

          const servers = await mcpManager.list();
          const server = servers.find(s => s.name === serverName);

          if (!server) {
            return {
              success: false,
              error: `Server "${serverName}" not found`,
            };
          }

          let output = `📦 MCP Server: ${server.name}\n\n`;
          output += `Configuration:\n`;
          output += JSON.stringify(server.config, null, 2);

          context.addMessage({
            role: 'system',
            content: output,
          });

          return { success: true, clearInput: true };
        }

        case 'health': {
          const serverName = args[1];
          if (!serverName) {
            // Health check all servers
            const servers = await mcpManager.list();
            let output = '🏥 MCP Server Health\n\n';

            if (servers.length === 0) {
              output += 'No MCP servers configured.\n';
            } else {
              for (const server of servers) {
                const health = await mcpManager.checkHealth(server.name);
                const status = health.healthy ? '✅' : '❌';
                output += `${status} ${server.name}\n`;
                output += `   ${health.message}\n\n`;
              }
            }

            context.addMessage({
              role: 'system',
              content: output,
            });

            return { success: true, clearInput: true };
          }

          // Health check specific server
          const health = await mcpManager.checkHealth(serverName);
          const status = health.healthy ? '✅ Healthy' : '❌ Unhealthy';

          let output = `🏥 MCP Server Health: ${serverName}\n\n`;
          output += `Status: ${status}\n`;
          output += `Message: ${health.message}\n`;

          context.addMessage({
            role: 'system',
            content: output,
          });

          return { success: true, clearInput: true };
        }

        case 'reload': {
          context.addMessage({
            role: 'system',
            content: 'ℹ️  Restart Sayga to reload MCP servers',
          });
          return { success: true, clearInput: true };
        }

        default:
          return {
            success: false,
            error: `Unknown subcommand: ${subcommand}\nUsage: /mcp [list|info <server>|health <server>|reload]`,
          };
      }
    } catch (error) {
      return {
        success: false,
        error: `MCP error: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  },
};
