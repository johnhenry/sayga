import { Command } from 'commander';
import { MCPManager } from '../../services/mcp/manager.js';
import type { MCPScope, MCPTransport } from '../../types/mcp.js';
import { homedir, platform } from 'node:os';
import { join } from 'node:path';
import { access, readFile, writeFile, unlink } from 'node:fs/promises';
import { createInterface } from 'node:readline';

/**
 * MCP server management command
 */
export function mcpCommand(): Command {
  const mcp = new Command('mcp');
  const manager = new MCPManager();

  mcp.description('Configure and manage MCP servers');

  // mcp serve
  mcp
    .command('serve')
    .description('Start the Claude Code MCP server')
    .option('--stdio', 'Use stdio transport (default)')
    .action(async (options) => {
      try {
        // Dynamic import to avoid loading the server unless needed
        const { MCPServer } = await import('../../services/mcp/server.js');

        const server = new MCPServer();
        server.start();

        // Server runs indefinitely until stdin closes
      } catch (error) {
        console.error('Error starting MCP server:', error instanceof Error ? error.message : String(error));
        process.exit(1);
      }
    });

  // mcp add
  mcp
    .command('add <name> <commandOrUrl> [args...]')
    .description('Add a server')
    .option('-s, --scope <scope>', 'Configuration scope (local, user, or project)', 'local')
    .option('-t, --transport <transport>', 'Transport type (stdio, sse, http)', 'stdio')
    .option('-e, --env <env...>', 'Set environment variables (e.g. -e KEY=value)')
    .option('-H, --header <header...>', 'Set WebSocket headers')
    .action(async (name, commandOrUrl, args, options) => {
      try {
        const scope = (options.scope || 'local') as MCPScope;
        const transport = (options.transport || 'stdio') as MCPTransport;

        // Parse environment variables
        const env: Record<string, string> = {};
        if (options.env) {
          for (const envVar of options.env) {
            const [key, value] = envVar.split('=');
            if (key && value) {
              env[key] = value;
            }
          }
        }

        await manager.add(name, commandOrUrl, args || [], scope, transport, env);

        console.log(`Added ${transport} MCP server ${name} with command: ${commandOrUrl} ${(args || []).join(' ')} to ${scope} config`);

        const filePath = scope === 'user'
          ? `${homedir()}/.claude.json`
          : `${process.cwd()}/${scope === 'local' ? '.claude.json' : '.mcp.json'}`;
        console.log(`File modified: ${filePath} [project: ${process.cwd()}]`);
      } catch (error) {
        console.error('Error adding MCP server:', error instanceof Error ? error.message : String(error));
        process.exit(1);
      }
    });

  // mcp remove
  mcp
    .command('remove <name>')
    .description('Remove an MCP server')
    .option('-s, --scope <scope>', 'Configuration scope (local, user, or project)', 'local')
    .action(async (name, options) => {
      try {
        const scope = (options.scope || 'local') as MCPScope;
        const removed = await manager.remove(name, scope);

        if (!removed) {
          const scopeDesc = scope === 'local' || scope === 'project' ? 'project-local' : scope;
          console.error(`No ${scopeDesc} MCP server found with name: ${name}`);
          process.exit(1);
        }

        console.log(`Removed MCP server ${name} from ${scope} config`);

        const filePath = scope === 'user'
          ? `${homedir()}/.claude.json`
          : `${process.cwd()}/.claude.json`;
        console.log(`File modified: ${filePath}`);
      } catch (error) {
        console.error('Error removing MCP server:', error instanceof Error ? error.message : String(error));
        process.exit(1);
      }
    });

  // mcp list
  mcp
    .command('list')
    .description('List configured MCP servers')
    .action(async () => {
      try {
        console.log('Checking MCP server health...\n');

        const servers = await manager.list();

        if (servers.length === 0) {
          console.log('No MCP servers configured.');
          return;
        }

        for (const server of servers) {
          const isHealthy = await manager.checkHealth(server.name);
          const status = isHealthy ? '✓ Connected' : '✗ Failed';
          const commandStr = `${server.config.command} ${server.config.args.join(' ')}`.trim();
          console.log(`${server.name}: ${commandStr} - ${status}`);
        }
      } catch (error) {
        console.error('Error listing MCP servers:', error instanceof Error ? error.message : String(error));
        process.exit(1);
      }
    });

  // mcp get
  mcp
    .command('get <name>')
    .description('Get details about an MCP server')
    .action(async (name) => {
      try {
        const server = await manager.get(name);

        if (!server) {
          console.error(`MCP server not found: ${name}`);
          process.exit(1);
        }

        const isHealthy = await manager.checkHealth(name);
        const status = isHealthy ? '✓ Connected' : '✗ Failed';
        const scopeDesc = server.scope === 'user'
          ? 'User config (available in all your projects)'
          : 'Project config (local to this project)';

        console.log(`${name}:`);
        console.log(`  Scope: ${scopeDesc}`);
        console.log(`  Status: ${status}`);
        console.log(`  Type: ${server.config.type}`);
        console.log(`  Command: ${server.config.command}`);
        if (server.config.args.length > 0) {
          console.log(`  Args: ${server.config.args.join(', ')}`);
        }
        console.log(`  Environment:`);
        if (Object.keys(server.config.env).length === 0) {
          console.log('');
        } else {
          for (const [key, value] of Object.entries(server.config.env)) {
            console.log(`    ${key}=${value}`);
          }
        }
        console.log(`\nTo remove this server, run: claude mcp remove "${name}" -s ${server.scope}`);
      } catch (error) {
        console.error('Error getting MCP server:', error instanceof Error ? error.message : String(error));
        process.exit(1);
      }
    });

  // mcp add-json
  mcp
    .command('add-json <name> <json>')
    .description('Add an MCP server (stdio or SSE) with a JSON string')
    .option('-s, --scope <scope>', 'Configuration scope (local, user, or project)', 'local')
    .action(async (name, json, options) => {
      try {
        const config = JSON.parse(json);
        const scope = (options.scope || 'local') as MCPScope;

        if (!config.command) {
          console.error('Error: JSON must contain a "command" field');
          process.exit(1);
        }

        const transport = (config.type || 'stdio') as MCPTransport;
        const command = config.command;
        const args = config.args || [];
        const env = config.env || {};

        await manager.add(name, command, args, scope, transport, env);

        console.log(`Added ${transport} MCP server ${name} to ${scope} config`);
      } catch (error) {
        if (error instanceof SyntaxError) {
          console.error('Error: Invalid JSON string');
        } else {
          console.error('Error adding MCP server:', error instanceof Error ? error.message : String(error));
        }
        process.exit(1);
      }
    });

  // mcp add-from-claude-desktop
  mcp
    .command('add-from-claude-desktop')
    .description('Import MCP servers from Claude Desktop (Mac and WSL only)')
    .option('-s, --scope <scope>', 'Target scope for imported servers', 'user')
    .action(async (options) => {
      try {
        const scope = (options.scope || 'user') as MCPScope;

        // Detect platform and find Claude Desktop config
        let configPath: string;

        if (platform() === 'darwin') {
          // macOS
          configPath = join(homedir(), 'Library', 'Application Support', 'Claude', 'claude_desktop_config.json');
        } else if (platform() === 'linux') {
          // WSL or Linux - check for WSL-specific path
          const wslPath = '/mnt/c/Users';
          try {
            await access(wslPath);
            // Likely WSL - try Windows AppData path
            const username = process.env.USER || process.env.USERNAME;
            configPath = `/mnt/c/Users/${username}/AppData/Roaming/Claude/claude_desktop_config.json`;
          } catch {
            // Regular Linux
            configPath = join(homedir(), '.config', 'Claude', 'claude_desktop_config.json');
          }
        } else {
          console.error('Error: This command only supports macOS and WSL.');
          console.error('For Windows, please use WSL or manually import your servers.');
          process.exit(1);
        }

        // Try to read the config file
        console.log(`Looking for Claude Desktop config at: ${configPath}`);

        try {
          await access(configPath);
        } catch {
          console.error('Error: Claude Desktop config file not found.');
          console.error(`Expected location: ${configPath}`);
          console.error('\nMake sure Claude Desktop is installed and has been run at least once.');
          process.exit(1);
        }

        const content = await readFile(configPath, 'utf-8');
        const config = JSON.parse(content);

        if (!config.mcpServers || Object.keys(config.mcpServers).length === 0) {
          console.log('No MCP servers found in Claude Desktop config.');
          return;
        }

        console.log(`\nFound ${Object.keys(config.mcpServers).length} MCP server(s) to import:\n`);

        let imported = 0;
        for (const [name, serverConfig] of Object.entries(config.mcpServers)) {
          const server = serverConfig as any;

          // Check if server already exists
          const existing = await manager.get(name);
          if (existing && existing.scope === scope) {
            console.log(`⚠️  Skipping ${name} (already exists in ${scope} config)`);
            continue;
          }

          try {
            await manager.add(
              name,
              server.command,
              server.args || [],
              scope,
              (server.type || 'stdio') as MCPTransport,
              server.env || {}
            );
            console.log(`✓ Imported ${name}`);
            imported++;
          } catch (error) {
            console.error(`✗ Failed to import ${name}: ${error instanceof Error ? error.message : String(error)}`);
          }
        }

        console.log(`\n✅ Successfully imported ${imported} MCP server(s) to ${scope} config.`);

        if (imported > 0) {
          console.log('\nRun `sayga mcp list` to see all configured servers.');
        }
      } catch (error) {
        if (error instanceof SyntaxError) {
          console.error('Error: Invalid JSON in Claude Desktop config file');
        } else {
          console.error(`Error importing servers: ${error instanceof Error ? error.message : String(error)}`);
        }
        process.exit(1);
      }
    });

  // mcp reset-project-choices
  mcp
    .command('reset-project-choices')
    .description(
      'Reset all approved and rejected project-scoped (.mcp.json) servers within this project'
    )
    .action(async () => {
      try {
        const projectMcpFile = join(process.cwd(), '.mcp.json');
        const claudeJsonFile = join(process.cwd(), '.claude.json');

        let resetCount = 0;

        // Check for .mcp.json (project-scoped servers)
        try {
          await access(projectMcpFile);
          console.log(`Found project MCP config: ${projectMcpFile}`);

          const content = await readFile(projectMcpFile, 'utf-8');
          const config = JSON.parse(content);

          if (config.mcpServers && Object.keys(config.mcpServers).length > 0) {
            const serverCount = Object.keys(config.mcpServers).length;
            console.log(`  Contains ${serverCount} MCP server(s)`);

            // Ask for confirmation
            const rl = createInterface({
              input: process.stdin,
              output: process.stdout,
            });

            const answer = await new Promise<string>((resolve) => {
              rl.question('Remove .mcp.json file? (y/N): ', resolve);
            });
            rl.close();

            if (answer.toLowerCase() === 'y' || answer.toLowerCase() === 'yes') {
              await unlink(projectMcpFile);
              console.log('✓ Removed .mcp.json');
              resetCount++;
            } else {
              console.log('  Skipped');
            }
          } else {
            console.log('  No servers configured');
          }
        } catch {
          console.log('No .mcp.json file found');
        }

        // Check for local .claude.json
        try {
          await access(claudeJsonFile);
          const content = await readFile(claudeJsonFile, 'utf-8');
          const config = JSON.parse(content);

          if (config.mcpServers && Object.keys(config.mcpServers).length > 0) {
            console.log(`\nFound local Claude config: ${claudeJsonFile}`);
            const serverCount = Object.keys(config.mcpServers).length;
            console.log(`  Contains ${serverCount} MCP server(s)`);

            const rl = createInterface({
              input: process.stdin,
              output: process.stdout,
            });

            const answer = await new Promise<string>((resolve) => {
              rl.question('Clear MCP servers from .claude.json? (y/N): ', resolve);
            });
            rl.close();

            if (answer.toLowerCase() === 'y' || answer.toLowerCase() === 'yes') {
              delete config.mcpServers;
              await writeFile(claudeJsonFile, JSON.stringify(config, null, 2), 'utf-8');
              console.log('✓ Cleared MCP servers from .claude.json');
              resetCount++;
            } else {
              console.log('  Skipped');
            }
          }
        } catch {
          // No local .claude.json or no mcpServers
        }

        if (resetCount === 0) {
          console.log('\n✓ No project-scoped MCP configurations to reset.');
        } else {
          console.log(`\n✅ Reset ${resetCount} project-scoped MCP configuration(s).`);
        }
      } catch (error) {
        console.error(`Error resetting project choices: ${error instanceof Error ? error.message : String(error)}`);
        process.exit(1);
      }
    });

  return mcp;
}
