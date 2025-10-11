/**
 * /help command - Show available commands
 */

import type { SlashCommand, CommandContext, CommandResult } from '../types.js';

export const helpCommand: SlashCommand = {
  name: 'help',
  aliases: ['h', '?'],
  description: 'Show available commands',
  usage: '/help [command]',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    // Get command handler from context if available
    const handler = (context as any).commandHandler;

    if (!handler) {
      return {
        success: false,
        error: 'Command handler not available',
      };
    }

    // Show help for specific command
    if (args.length > 0) {
      const commandName = args[0]!;
      const command = handler.getCommand(commandName);

      if (!command) {
        return {
          success: false,
          error: `Unknown command: /${commandName}`,
        };
      }

      const aliases = command.aliases?.length ? ` (aliases: /${command.aliases.join(', /')})` : '';
      const output = `
/${command.name}${aliases}
${command.description}

Usage: ${command.usage}
`.trim();

      context.addMessage({
        role: 'system',
        content: output,
      });

      return {
        success: true,
        clearInput: true,
      };
    }

    // Show all commands
    const commands = handler.getCommands();
    const commandList = commands.map((cmd) => {
      const aliases = cmd.aliases?.length ? ` (/${cmd.aliases.join(', /')})` : '';
      return `  /${cmd.name}${aliases} - ${cmd.description}`;
    });

    const output = `
Available Commands:

${commandList.join('\n')}

Type /help <command> for detailed usage information.

Keyboard Shortcuts:
  Ctrl+D       - Exit
  Ctrl+L       - Clear screen
  Ctrl+C       - Cancel/Exit
  Shift+Enter  - New line (multi-line input)
  ↑/↓ arrows   - Navigate command history
`.trim();

    context.addMessage({
      role: 'system',
      content: output,
    });

    return {
      success: true,
      clearInput: true,
    };
  },
};
