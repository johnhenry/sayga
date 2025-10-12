import { Command } from 'commander';
import { VERSION } from './version.js';
import { mcpCommand } from './commands/mcp.js';
import { pluginCommand } from './commands/plugin.js';
import { doctorCommand } from './commands/doctor.js';
import { updateCommand } from './commands/update.js';
import { installCommand } from './commands/install.js';
import { setupTokenCommand } from './commands/setup-token.js';
import { migrateInstallerCommand } from './commands/migrate-installer.js';
import { permissionsCommand } from './commands/permissions.js';
import { createHooksCommand } from './commands/hooks.js';
import { chatCommand } from './commands/chat.js';

/**
 * Create and configure the CLI program
 */
export function createProgram(): Command {
  const program = new Command();

  program
    .name('sayga')
    .description(
      'Sayga - starts an interactive session by default, use -p/--print for non-interactive output'
    )
    .version(VERSION, '-v, --version', 'Output the version number')
    .helpOption('-h, --help', 'Display help for command');

  // Global options
  program
    .option(
      '-d, --debug [filter]',
      'Enable debug mode with optional category filtering (e.g., "api,hooks" or "!statsig,!file")'
    )
    .option('--verbose', 'Override verbose mode setting from config')
    .option(
      '-p, --print',
      'Print response and exit (useful for pipes). Note: The workspace trust dialog is skipped when Claude is run with the -p mode. Only use this flag in directories you trust.'
    )
    .option(
      '--output-format <format>',
      'Output format (only works with --print): "text" (default), "json" (single result), or "stream-json" (realtime streaming)',
      'text'
    )
    .option(
      '--include-partial-messages',
      'Include partial message chunks as they arrive (only works with --print and --output-format=stream-json)'
    )
    .option(
      '--input-format <format>',
      'Input format (only works with --print): "text" (default), or "stream-json" (realtime streaming input)',
      'text'
    )
    .option(
      '--mcp-debug',
      '[DEPRECATED. Use --debug instead] Enable MCP debug mode (shows MCP server errors)'
    )
    .option(
      '--dangerously-skip-permissions',
      'Bypass all permission checks. Recommended only for sandboxes with no internet access.'
    )
    .option(
      '--replay-user-messages',
      'Re-emit user messages from stdin back on stdout for acknowledgment (only works with --input-format=stream-json and --output-format=stream-json)'
    )
    .option(
      '--allowedTools, --allowed-tools <tools...>',
      'Comma or space-separated list of tool names to allow (e.g. "Bash(git:*) Edit")'
    )
    .option(
      '--disallowedTools, --disallowed-tools <tools...>',
      'Comma or space-separated list of tool names to deny (e.g. "Bash(git:*) Edit")'
    )
    .option(
      '--mcp-config <configs...>',
      'Load MCP servers from JSON files or strings (space-separated)'
    )
    .option('--system-prompt <prompt>', 'System prompt to use for the session')
    .option('--append-system-prompt <prompt>', 'Append a system prompt to the default system prompt')
    .option(
      '--permission-mode <mode>',
      'Permission mode to use for the session',
      'default'
    )
    .option('-c, --continue', 'Continue the most recent conversation')
    .option(
      '-r, --resume [sessionId]',
      'Resume a conversation - provide a session ID or interactively select a conversation to resume'
    )
    .option(
      '--fork-session',
      'When resuming, create a new session ID instead of reusing the original (use with --resume or --continue)'
    )
    .option(
      '--model <model>',
      "Model for the current session. Provide an alias for the latest model (e.g. 'sonnet' or 'opus') or a model's full name (e.g. 'claude-sonnet-4-5-20250929')."
    )
    .option(
      '--fallback-model <model>',
      'Enable automatic fallback to specified model when default model is overloaded (only works with --print)'
    )
    .option(
      '--provider <provider>',
      'AI provider to use: "anthropic" (default), "ollama", or "apple"',
      'anthropic'
    )
    .option(
      '--ollama-host <url>',
      'Ollama server URL (default: http://127.0.0.1:11434)',
      'http://127.0.0.1:11434'
    )
    .option(
      '--settings <file-or-json>',
      'Path to a settings JSON file or a JSON string to load additional settings from'
    )
    .option('--add-dir <directories...>', 'Additional directories to allow tool access to')
    .option(
      '--ide',
      'Automatically connect to IDE on startup if exactly one valid IDE is available'
    )
    .option(
      '--strict-mcp-config',
      'Only use MCP servers from --mcp-config, ignoring all other MCP configurations'
    )
    .option(
      '--session-id <uuid>',
      'Use a specific session ID for the conversation (must be a valid UUID)'
    )
    .option(
      '--agents <json>',
      'JSON object defining custom agents (e.g. \'{"reviewer": {"description": "Reviews code", "prompt": "You are a code reviewer"}}\')'
    )
    .option(
      '--setting-sources <sources>',
      'Comma-separated list of setting sources to load (user, project, local).'
    );

  // Argument for prompt
  program.argument('[prompt]', 'Your prompt');

  // Add subcommands
  program.addCommand(mcpCommand());
  program.addCommand(pluginCommand());
  program.addCommand(migrateInstallerCommand());
  program.addCommand(setupTokenCommand());
  program.addCommand(permissionsCommand());
  program.addCommand(createHooksCommand());
  program.addCommand(doctorCommand());
  program.addCommand(updateCommand());
  program.addCommand(installCommand());

  // Default action (chat mode)
  program.action(chatCommand);

  return program;
}
