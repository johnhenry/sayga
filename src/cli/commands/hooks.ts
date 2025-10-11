/**
 * Hooks CLI Commands
 */

import { Command } from 'commander';
import { HookManager } from '../../services/hooks/HookManager.js';
import type { Hook, HookType } from '../../services/hooks/types.js';

export function createHooksCommand(): Command {
  const command = new Command('hooks')
    .description('Manage execution hooks');

  // List hooks
  command
    .command('list')
    .description('List all hooks')
    .option('-t, --type <type>', 'Filter by hook type')
    .option('-e, --enabled-only', 'Show only enabled hooks')
    .action(async (options) => {
      const manager = new HookManager();
      const stats = manager.getStats();

      console.log('\n🪝 Hook Statistics');
      console.log(`Total: ${stats.total}`);
      console.log(`Enabled: ${stats.enabled}`);
      console.log(`Disabled: ${stats.disabled}\n`);

      const types: HookType[] = options.type
        ? [options.type as HookType]
        : ['PreToolUse', 'PostToolUse', 'UserPromptSubmit', 'Notification', 'Stop', 'SubagentStop', 'SessionStart', 'SessionEnd'];

      types.forEach(type => {
        const hooks = manager.getHooks(type);

        if (hooks.length === 0) {
          return;
        }

        console.log(`\n${type} Hooks (${hooks.length}):`);
        console.log('─'.repeat(60));

        hooks.forEach((hook, index) => {
          if (options.enabledOnly && !hook.enabled) {
            return;
          }

          const status = hook.enabled ? '✓' : '✗';
          const priority = hook.priority || 100;

          console.log(`\n${index + 1}. ${status} ${hook.name} (priority: ${priority})`);

          if (hook.description) {
            console.log(`   ${hook.description}`);
          }

          if (hook.matcher) {
            if (hook.matcher.toolName) {
              console.log(`   Tool: ${Array.isArray(hook.matcher.toolName) ? hook.matcher.toolName.join(', ') : hook.matcher.toolName}`);
            }
            if (hook.matcher.pattern) {
              console.log(`   Pattern: ${hook.matcher.pattern}`);
            }
            if (hook.matcher.regex) {
              console.log(`   Regex: ${hook.matcher.regex}`);
            }
          }

          if (hook.command) {
            console.log(`   Command: ${hook.command.command}`);
          } else if (hook.script) {
            const scriptPreview = hook.script.substring(0, 60) + (hook.script.length > 60 ? '...' : '');
            console.log(`   Script: ${scriptPreview}`);
          }
        });
      });

      console.log('\n');
    });

  // Add hook
  command
    .command('add')
    .description('Add a new hook')
    .requiredOption('-n, --name <name>', 'Hook name')
    .requiredOption('-t, --type <type>', 'Hook type (PreToolUse, PostToolUse, etc.)')
    .option('-c, --command <command>', 'Shell command to execute')
    .option('-s, --script <script>', 'Inline script to execute')
    .option('--tool <tool>', 'Tool name to match (for tool hooks)')
    .option('--pattern <pattern>', 'Glob pattern to match')
    .option('--regex <regex>', 'Regular expression to match')
    .option('--priority <priority>', 'Execution priority (lower = earlier)', '100')
    .option('--description <description>', 'Hook description')
    .option('--disabled', 'Create hook in disabled state')
    .action(async (options) => {
      const manager = new HookManager();

      if (!options.command && !options.script) {
        console.error('Error: Either --command or --script is required');
        process.exit(1);
      }

      const hook: Hook = {
        name: options.name,
        type: options.type as HookType,
        enabled: !options.disabled,
        priority: parseInt(options.priority),
        description: options.description,
      };

      // Add matcher if any matching options are provided
      if (options.tool || options.pattern || options.regex) {
        hook.matcher = {};
        if (options.tool) {
          hook.matcher.toolName = options.tool;
        }
        if (options.pattern) {
          hook.matcher.pattern = options.pattern;
        }
        if (options.regex) {
          hook.matcher.regex = options.regex;
        }
      }

      // Add command or script
      if (options.command) {
        hook.command = {
          command: options.command,
          captureOutput: true,
        };
      } else if (options.script) {
        hook.script = options.script;
      }

      try {
        manager.registerHook(hook);
        console.log(`✓ Hook "${options.name}" added successfully`);
      } catch (error: any) {
        console.error('Error:', error.message);
        process.exit(1);
      }
    });

  // Remove hook
  command
    .command('remove')
    .description('Remove a hook')
    .requiredOption('-t, --type <type>', 'Hook type')
    .requiredOption('-n, --name <name>', 'Hook name')
    .action(async (options) => {
      const manager = new HookManager();

      const removed = manager.unregisterHook(options.type as HookType, options.name);

      if (removed) {
        console.log(`✓ Hook "${options.name}" removed successfully`);
      } else {
        console.error(`Error: Hook "${options.name}" not found in ${options.type} hooks`);
        process.exit(1);
      }
    });

  // Enable/disable hook
  command
    .command('enable')
    .description('Enable a hook')
    .requiredOption('-t, --type <type>', 'Hook type')
    .requiredOption('-n, --name <name>', 'Hook name')
    .action(async (options) => {
      const manager = new HookManager();

      const result = manager.setHookEnabled(options.type as HookType, options.name, true);

      if (result) {
        console.log(`✓ Hook "${options.name}" enabled successfully`);
      } else {
        console.error(`Error: Hook "${options.name}" not found in ${options.type} hooks`);
        process.exit(1);
      }
    });

  command
    .command('disable')
    .description('Disable a hook')
    .requiredOption('-t, --type <type>', 'Hook type')
    .requiredOption('-n, --name <name>', 'Hook name')
    .action(async (options) => {
      const manager = new HookManager();

      const result = manager.setHookEnabled(options.type as HookType, options.name, false);

      if (result) {
        console.log(`✓ Hook "${options.name}" disabled successfully`);
      } else {
        console.error(`Error: Hook "${options.name}" not found in ${options.type} hooks`);
        process.exit(1);
      }
    });

  // Clear hooks
  command
    .command('clear')
    .description('Clear all hooks')
    .option('-t, --type <type>', 'Clear only hooks of specified type')
    .option('-y, --yes', 'Skip confirmation')
    .action(async (options) => {
      if (!options.yes) {
        console.log('This will remove all hooks. Use --yes to confirm.');
        return;
      }

      const manager = new HookManager();

      if (options.type) {
        manager.clearHooks(options.type as HookType);
        console.log(`✓ All ${options.type} hooks cleared`);
      } else {
        manager.clearHooks();
        console.log('✓ All hooks cleared');
      }
    });

  // Import hooks
  command
    .command('import <file>')
    .description('Import hooks from JSON file')
    .action(async (file) => {
      const manager = new HookManager();

      try {
        const count = manager.importHooks(file);
        console.log(`✓ Imported ${count} hooks from ${file}`);
      } catch (error: any) {
        console.error('Error:', error.message);
        process.exit(1);
      }
    });

  // Export hooks
  command
    .command('export <file>')
    .description('Export hooks to JSON file')
    .option('-t, --type <type>', 'Export only hooks of specified type')
    .action(async (file, options) => {
      const manager = new HookManager();

      try {
        manager.exportHooks(file, options.type as HookType | undefined);
        console.log(`✓ Exported hooks to ${file}`);
      } catch (error: any) {
        console.error('Error:', error.message);
        process.exit(1);
      }
    });

  // Show config
  command
    .command('config')
    .description('Show hook configuration')
    .action(async () => {
      const manager = new HookManager();
      const config = manager.getConfig();

      console.log('\n🪝 Hook Configuration\n');
      console.log(`Hooks Directory: ${config.hooksDirectory}`);
      console.log(`Enabled by Default: ${config.enabledByDefault}`);
      console.log(`Max Execution Time: ${config.maxExecutionTime}ms`);
      console.log(`Allow Parallel: ${config.allowParallel}`);
      console.log(`Stop on Error: ${config.stopOnError}`);
      console.log('');
    });

  return command;
}
