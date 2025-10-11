import { Command } from 'commander';
import { PermissionManager } from '../../services/permissions/PermissionManager.js';
import type { PermissionRule } from '../../services/permissions/types.js';

/**
 * Permissions management command
 */
export function permissionsCommand(): Command {
  const permissions = new Command('permissions');

  permissions
    .description('Manage tool execution permissions')
    .alias('perms');

  // Show current settings
  permissions
    .command('show')
    .description('Show current permission settings')
    .action(async () => {
      const manager = new PermissionManager();
      await manager.loadSettings();
      const settings = manager.getSettings();

      console.log('\nPermission Settings:\n');
      console.log(`Mode: ${settings.mode}`);
      console.log(`Remember choices: ${settings.rememberChoices}\n`);

      if (settings.rules.length > 0) {
        console.log('Rules:');
        settings.rules.forEach((rule, index) => {
          const pattern = rule.pattern ? ` (pattern: ${rule.pattern})` : '';
          const reason = rule.reason ? ` - ${rule.reason}` : '';
          console.log(`  ${index + 1}. [${rule.action}] ${rule.tool}${pattern}${reason}`);
        });
      } else {
        console.log('No rules configured');
      }
      console.log('');
    });

  // Set mode
  permissions
    .command('mode <mode>')
    .description('Set permission mode (prompt, allow-all, deny-all)')
    .action(async (mode: string) => {
      if (!['prompt', 'allow-all', 'deny-all'].includes(mode)) {
        console.error('Invalid mode. Must be: prompt, allow-all, or deny-all');
        process.exit(1);
      }

      const manager = new PermissionManager();
      await manager.loadSettings();
      await manager.setMode(mode as 'prompt' | 'allow-all' | 'deny-all');
      console.log(`✓ Permission mode set to: ${mode}`);
    });

  // Add rule
  permissions
    .command('add')
    .description('Add a permission rule')
    .requiredOption('--tool <tool>', 'Tool name (or * for all)')
    .requiredOption('--action <action>', 'Action: allow or deny')
    .option('--pattern <pattern>', 'Glob pattern for file/command matching')
    .option('--reason <reason>', 'Reason for the rule')
    .action(async (options) => {
      if (!['allow', 'deny'].includes(options.action)) {
        console.error('Invalid action. Must be: allow or deny');
        process.exit(1);
      }

      const rule: PermissionRule = {
        tool: options.tool,
        action: options.action as 'allow' | 'deny',
        pattern: options.pattern,
        reason: options.reason,
      };

      const manager = new PermissionManager();
      await manager.loadSettings();
      await manager.addRule(rule);

      const pattern = rule.pattern ? ` (pattern: ${rule.pattern})` : '';
      console.log(`✓ Added rule: [${rule.action}] ${rule.tool}${pattern}`);
    });

  // Remove rule
  permissions
    .command('remove <index>')
    .description('Remove a permission rule by index (use "show" to see indices)')
    .action(async (indexStr: string) => {
      const index = parseInt(indexStr, 10) - 1; // Convert to 0-based

      if (isNaN(index) || index < 0) {
        console.error('Invalid index. Must be a positive number.');
        process.exit(1);
      }

      const manager = new PermissionManager();
      await manager.loadSettings();
      const settings = manager.getSettings();

      if (index >= settings.rules.length) {
        console.error(`Invalid index. Only ${settings.rules.length} rules configured.`);
        process.exit(1);
      }

      const removedRule = settings.rules[index];
      await manager.removeRule(index);

      const pattern = removedRule.pattern ? ` (pattern: ${removedRule.pattern})` : '';
      console.log(`✓ Removed rule: [${removedRule.action}] ${removedRule.tool}${pattern}`);
    });

  // Clear all rules
  permissions
    .command('clear')
    .description('Clear all permission rules')
    .action(async () => {
      const manager = new PermissionManager();
      await manager.loadSettings();
      const settings = manager.getSettings();
      const count = settings.rules.length;

      // Remove all rules one by one (starting from the end)
      for (let i = count - 1; i >= 0; i--) {
        await manager.removeRule(i);
      }

      console.log(`✓ Cleared ${count} rule(s)`);
    });

  return permissions;
}
