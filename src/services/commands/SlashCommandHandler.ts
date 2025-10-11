/**
 * Slash command handler
 * Manages registration and execution of slash commands
 */

import type { SlashCommand, CommandContext, CommandResult, CommandRegistry } from './types.js';

export class SlashCommandHandler {
  private commands: CommandRegistry = {};

  /**
   * Register a slash command
   */
  register(command: SlashCommand): void {
    this.commands[command.name] = command;

    // Register aliases
    if (command.aliases) {
      for (const alias of command.aliases) {
        this.commands[alias] = command;
      }
    }
  }

  /**
   * Check if input is a slash command
   */
  isCommand(input: string): boolean {
    return input.trim().startsWith('/');
  }

  /**
   * Parse command input into name and args
   */
  private parse(input: string): { name: string; args: string[] } {
    const trimmed = input.trim();
    if (!trimmed.startsWith('/')) {
      throw new Error('Not a command');
    }

    const parts = trimmed.slice(1).split(/\s+/);
    const name = parts[0]?.toLowerCase() || '';
    const args = parts.slice(1);

    return { name, args };
  }

  /**
   * Execute a slash command
   */
  async execute(input: string, context: CommandContext): Promise<CommandResult> {
    try {
      const { name, args } = this.parse(input);

      const command = this.commands[name];
      if (!command) {
        return {
          success: false,
          error: `Unknown command: /${name}. Type /help for available commands.`,
        };
      }

      return await command.execute(args, context);
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Command execution failed',
      };
    }
  }

  /**
   * Get all registered commands
   */
  getCommands(): SlashCommand[] {
    // Return unique commands (excluding aliases)
    const seen = new Set<string>();
    const commands: SlashCommand[] = [];

    for (const command of Object.values(this.commands)) {
      if (!seen.has(command.name)) {
        seen.add(command.name);
        commands.push(command);
      }
    }

    return commands.sort((a, b) => a.name.localeCompare(b.name));
  }

  /**
   * Get command by name
   */
  getCommand(name: string): SlashCommand | undefined {
    return this.commands[name.toLowerCase()];
  }
}
