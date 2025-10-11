import { Command } from 'commander';
import { readFile, access } from 'node:fs/promises';
import { PluginManager } from '../../services/plugins/PluginManager.js';

/**
 * Plugin management command
 */
export function pluginCommand(): Command {
  const plugin = new Command('plugin');

  plugin.description('Manage Claude Code plugins');

  // plugin list
  plugin
    .command('list')
    .description('List all installed plugins')
    .action(async () => {
      const manager = new PluginManager();
      await manager.initialize();

      // Discover and load plugins
      const pluginDirs = await manager.discover();

      for (const dir of pluginDirs) {
        await manager.load(dir);
      }

      console.log(manager.format());
    });

  // plugin load <name>
  plugin
    .command('load <name>')
    .description('Load a plugin')
    .action(async (name) => {
      const manager = new PluginManager();
      await manager.initialize();

      const loaded = await manager.load(name);

      if (loaded) {
        console.log(`✅ Plugin loaded: ${name}`);
      } else {
        console.error(`❌ Failed to load plugin: ${name}`);
        process.exit(1);
      }
    });

  // plugin enable <name>
  plugin
    .command('enable <name>')
    .description('Enable a plugin')
    .action(async (name) => {
      const manager = new PluginManager();
      await manager.initialize();

      // Load all plugins first
      const pluginDirs = await manager.discover();
      for (const dir of pluginDirs) {
        await manager.load(dir);
      }

      const enabled = await manager.enable(name);

      if (enabled) {
        console.log(`✅ Plugin enabled: ${name}`);
      } else {
        console.error(`❌ Failed to enable plugin: ${name}`);
        process.exit(1);
      }
    });

  // plugin disable <name>
  plugin
    .command('disable <name>')
    .description('Disable a plugin')
    .action(async (name) => {
      const manager = new PluginManager();
      await manager.initialize();

      // Load all plugins first
      const pluginDirs = await manager.discover();
      for (const dir of pluginDirs) {
        await manager.load(dir);
      }

      const disabled = await manager.disable(name);

      if (disabled) {
        console.log(`✅ Plugin disabled: ${name}`);
      } else {
        console.error(`❌ Failed to disable plugin: ${name}`);
        process.exit(1);
      }
    });

  // plugin info <name>
  plugin
    .command('info <name>')
    .description('Show plugin information')
    .action(async (name) => {
      const manager = new PluginManager();
      await manager.initialize();

      // Load all plugins first
      const pluginDirs = await manager.discover();
      for (const dir of pluginDirs) {
        await manager.load(dir);
      }

      const pluginInfo = manager.get(name);

      if (!pluginInfo) {
        console.error(`❌ Plugin not found: ${name}`);
        process.exit(1);
      }

      console.log(`Plugin: ${pluginInfo.manifest.name}`);
      console.log(`Version: ${pluginInfo.manifest.version}`);
      console.log(`Description: ${pluginInfo.manifest.description}`);
      console.log(`Status: ${pluginInfo.enabled ? '✅ Enabled' : '❌ Disabled'}`);

      if (pluginInfo.manifest.author) {
        console.log(`Author: ${pluginInfo.manifest.author}`);
      }

      if (pluginInfo.manifest.main) {
        console.log(`Entry point: ${pluginInfo.manifest.main}`);
      }

      if (pluginInfo.module) {
        const toolCount = pluginInfo.module.tools?.length || 0;
        const cmdCount = pluginInfo.module.commands?.length || 0;

        console.log(`\nProvides:`);
        console.log(`  Tools: ${toolCount}`);
        console.log(`  Commands: ${cmdCount}`);
      }

      console.log(`\nPath: ${pluginInfo.path}`);
    });

  // plugin stats
  plugin
    .command('stats')
    .description('Show plugin statistics')
    .action(async () => {
      const manager = new PluginManager();
      await manager.initialize();

      // Load all plugins
      const pluginDirs = await manager.discover();
      for (const dir of pluginDirs) {
        await manager.load(dir);
      }

      const stats = manager.getStats();

      console.log('Plugin Statistics:');
      console.log(`  Total Plugins: ${stats.totalPlugins}`);
      console.log(`  Enabled: ${stats.enabledPlugins}`);
      console.log(`  Disabled: ${stats.disabledPlugins}`);
      console.log(`  Custom Tools: ${stats.customTools}`);
      console.log(`  Custom Commands: ${stats.customCommands}`);
    });

  // plugin validate
  plugin
    .command('validate <path>')
    .description('Validate a plugin or marketplace manifest')
    .action(async (path) => {
      try {
        // Check if file exists
        await access(path);

        // Read and parse JSON
        const content = await readFile(path, 'utf-8');
        const manifest = JSON.parse(content);

        // Basic validation
        const required = ['name', 'version', 'description'];
        const missing = required.filter((field) => !manifest[field]);

        if (missing.length > 0) {
          console.log(`✗ Invalid manifest: missing required fields: ${missing.join(', ')}`);
          process.exit(1);
        }

        console.log(`✓ Valid plugin manifest: ${manifest.name} v${manifest.version}`);
        console.log(`  Description: ${manifest.description}`);

        if (manifest.main) {
          console.log(`  Entry point: ${manifest.main}`);
        }

        if (manifest.author) {
          console.log(`  Author: ${manifest.author}`);
        }
      } catch (error) {
        if (error instanceof SyntaxError) {
          console.error('✗ Invalid JSON in manifest file');
        } else {
          console.error(`✗ Error validating plugin: ${error instanceof Error ? error.message : String(error)}`);
        }
        process.exit(1);
      }
    });

  return plugin;
}
