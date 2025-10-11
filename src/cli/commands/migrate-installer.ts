import { Command } from 'commander';
import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { access, readFile, copyFile, mkdir } from 'node:fs/promises';
import fs from 'node:fs';

const execAsync = promisify(exec);

/**
 * Migrate installer command
 */
export function migrateInstallerCommand(): Command {
  const migrate = new Command('migrate-installer');

  migrate
    .description('Migrate from global npm installation to local installation')
    .option('--unlink', 'Unlink global installation')
    .option('--dry-run', 'Show what would be done without making changes')
    .action(async (options) => {
      console.log('Sayga Installation Migration Helper\n');

      const dryRun = options.dryRun || false;
      const shouldUnlink = options.unlink || false;

      // Step 1: Check for global installation
      console.log('Step 1: Checking for global installation...\n');

      let globalPath: string | null = null;
      let globalVersion: string | null = null;

      try {
        const { stdout } = await execAsync('which sayga 2>/dev/null || where sayga 2>nul');
        if (stdout.trim()) {
          globalPath = stdout.trim();
          console.log(`✓ Found global installation: ${globalPath}`);

          try {
            const { stdout: versionOut } = await execAsync('sayga --version 2>/dev/null');
            globalVersion = versionOut.trim();
            console.log(`  Version: ${globalVersion}\n`);
          } catch {
            console.log('  Version: Unable to determine\n');
          }
        }
      } catch {
        console.log('✗ No global installation found\n');
      }

      // Step 2: Check for local installation
      console.log('Step 2: Checking for local installation...\n');

      let hasLocalBuild = false;

      try {
        const localPath = join(process.cwd(), 'dist', 'index.js');
        await access(localPath);
        hasLocalBuild = true;
        console.log(`✓ Found local build: ${localPath}\n`);
      } catch {
        console.log('✗ No local build found\n');
      }

      // Step 3: Check configuration files
      console.log('Step 3: Checking configuration files...\n');

      const claudeDir = join(homedir(), '.claude');
      const saygaDir = join(homedir(), '.sayga');

      let hasClaudeConfig = false;
      let hasSaygaConfig = false;

      try {
        await access(claudeDir);
        hasClaudeConfig = true;
        console.log(`✓ Found Claude config directory: ${claudeDir}`);
      } catch {
        console.log(`✗ No Claude config directory found`);
      }

      try {
        await access(saygaDir);
        hasSaygaConfig = true;
        console.log(`✓ Found Sayga config directory: ${saygaDir}`);
      } catch {
        console.log(`✗ No Sayga config directory found`);
      }

      console.log('');

      // Step 4: Determine migration path
      console.log('Step 4: Migration Analysis\n');

      if (!globalPath && hasLocalBuild) {
        console.log('✓ Already using local installation. No migration needed.\n');
        console.log('To use the local build:');
        console.log('  ./dist/index.js --help\n');
        console.log('Or create an alias:');
        console.log('  alias sayga="node ./dist/index.js"\n');
        return;
      }

      if (!globalPath && !hasLocalBuild) {
        console.log('⚠️  Neither global nor local installation found.\n');
        console.log('To set up a local installation:');
        console.log('  1. git clone <repository-url>');
        console.log('  2. cd sayga');
        console.log('  3. npm install');
        console.log('  4. npm run build\n');
        return;
      }

      if (globalPath && !hasLocalBuild) {
        console.log('You have a global installation but no local build.\n');
        console.log('To create a local installation:');
        console.log('  1. git clone <repository-url>');
        console.log('  2. cd sayga');
        console.log('  3. npm install');
        console.log('  4. npm run build\n');
        console.log('Then run this command again to complete the migration.\n');
        return;
      }

      // Both exist - provide migration instructions
      console.log('Migration Path: Global → Local\n');
      console.log('Your global installation can coexist with the local build.');
      console.log('Configuration files (~/.claude) are already shared.\n');

      console.log('Recommended steps:\n');
      console.log('1. **Test Local Build**');
      console.log('   ./dist/index.js --version');
      console.log('   ./dist/index.js doctor\n');

      console.log('2. **Create Alias** (optional)');
      console.log('   Add to your ~/.bashrc or ~/.zshrc:');
      console.log('   alias sayga="node /path/to/sayga/dist/index.js"\n');

      console.log('3. **Unlink Global Installation** (optional)');
      if (shouldUnlink) {
        if (dryRun) {
          console.log('   [DRY RUN] Would run: npm uninstall -g sayga\n');
        } else {
          try {
            console.log('   Unlinking global installation...');
            await execAsync('npm uninstall -g sayga');
            console.log('   ✓ Global installation removed\n');
          } catch (error) {
            console.error(`   ✗ Failed to unlink: ${error instanceof Error ? error.message : String(error)}\n`);
          }
        }
      } else {
        console.log('   Run with --unlink flag to remove global installation:');
        console.log('   sayga migrate-installer --unlink\n');
      }

      // Step 5: Configuration migration check
      if (hasClaudeConfig && !hasSaygaConfig) {
        console.log('4. **Configuration Note**');
        console.log('   Your configuration is in ~/.claude/');
        console.log('   This is compatible with both global and local installations.');
        console.log('   No configuration migration needed.\n');
      }

      // Summary
      console.log('Summary:\n');
      console.log(`  Global Installation: ${globalPath ? '✓ Found' : '✗ Not found'}`);
      console.log(`  Local Build: ${hasLocalBuild ? '✓ Found' : '✗ Not found'}`);
      console.log(`  Configuration: ${hasClaudeConfig ? '✓ Found (~/.claude)' : '✗ Not found'}`);

      if (shouldUnlink && !dryRun) {
        console.log(`  Global Unlinked: ✓ Done\n`);
      } else {
        console.log('');
      }

      if (dryRun) {
        console.log('This was a dry run. No changes were made.\n');
      }
    });

  return migrate;
}
