import { Command } from 'commander';
import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import { platform } from 'node:os';
import { join } from 'node:path';
import { access, readFile } from 'node:fs/promises';

const execAsync = promisify(exec);

/**
 * Install command
 */
export function installCommand(): Command {
  const install = new Command('install');

  install
    .description('Install Sayga CLI. Use [target] to specify version (stable, latest, or specific version)')
    .argument('[target]', 'Version target (stable, latest, or specific version)', 'latest')
    .option('--skip-install-deps', 'Skip installing dependencies')
    .action(async (target, options) => {
      console.log('Sayga Installation Helper\n');

      // Check if already installed globally
      try {
        const { stdout } = await execAsync('which sayga 2>/dev/null || where sayga 2>nul');
        if (stdout.trim()) {
          console.log(`✓ Sayga is already installed at: ${stdout.trim()}`);
          console.log(`  Version: 1.0.0\n`);
        }
      } catch {
        // Not installed globally
      }

      // Check current directory
      try {
        const localPath = join(process.cwd(), 'dist', 'index.js');
        await access(localPath);
        console.log(`✓ Found local build at: ${localPath}\n`);
      } catch {
        // No local build
      }

      console.log('Installation Options:\n');

      console.log('1. **Global NPM Installation** (Recommended)');
      console.log('   npm install -g sayga');
      console.log('   # Then run: sayga --help\n');

      console.log('2. **Local Development**');
      console.log('   npm install');
      console.log('   npm run build');
      console.log('   ./dist/index.js --help\n');

      console.log('3. **From Source**');
      console.log('   git clone <repository-url>');
      console.log('   cd sayga');
      console.log('   npm install');
      console.log('   npm run build');
      console.log('   npm link  # Creates global symlink\n');

      if (target && target !== 'latest') {
        console.log(`\nNote: Specific version installation (${target}) would require:`);
        console.log(`npm install -g sayga@${target}`);
        console.log('\n⚠️  Version-specific installation not yet automated.');
      }

      console.log('\nAfter installation:');
      console.log('1. Set up your API key: sayga setup-token');
      console.log('2. Test it: echo "Hello!" | sayga --print');
      console.log('3. Check health: sayga doctor\n');

      // Check if we're in development mode
      try {
        const pkgPath = join(process.cwd(), 'package.json');
        await access(pkgPath);
        const pkg = JSON.parse(await readFile(pkgPath, 'utf-8'));

        if (pkg.name === 'sayga') {
          console.log('📦 Development Mode Detected');
          console.log('   Run `npm link` to create a global symlink for testing.\n');
        }
      } catch {
        // Not in development mode
      }
    });

  return install;
}
