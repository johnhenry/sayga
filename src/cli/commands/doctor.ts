import { Command } from 'commander';
import { access } from 'node:fs/promises';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { getApiKey } from '../../services/auth/token-manager.js';
import { MCPManager } from '../../services/mcp/manager.js';
import { CLAUDE_CODE_CONFIG_DIR } from '../../config/defaults.js';

/**
 * Health check command
 */
export function doctorCommand(): Command {
  const doctor = new Command('doctor');

  doctor
    .description('Check the health of your Sayga installation')
    .action(async () => {
      console.log('Running health checks...\n');

      let hasIssues = false;

      // Check Node.js version
      const nodeVersion = process.version;
      const majorVersion = parseInt(nodeVersion.slice(1).split('.')[0]);
      if (majorVersion >= 18) {
        console.log(`✓ Node.js version: ${nodeVersion}`);
      } else {
        console.log(`✗ Node.js version: ${nodeVersion} (requires >=18.0.0)`);
        hasIssues = true;
      }

      // Check API key
      const apiKey = await getApiKey();
      if (apiKey) {
        console.log('✓ API key configured');
      } else {
        console.log('✗ No API key found');
        console.log('  Run: sayga setup-token');
        hasIssues = true;
      }

      // Check config directory
      try {
        await access(CLAUDE_CODE_CONFIG_DIR);
        console.log(`✓ Config directory: ${CLAUDE_CODE_CONFIG_DIR}`);
      } catch {
        console.log(`✗ Config directory not found: ${CLAUDE_CODE_CONFIG_DIR}`);
        hasIssues = true;
      }

      // Check MCP servers
      const manager = new MCPManager();
      const servers = await manager.list();
      console.log(`✓ MCP servers configured: ${servers.length}`);
      if (servers.length > 0) {
        for (const server of servers) {
          const isHealthy = await manager.checkHealth(server.name);
          const status = isHealthy ? '✓' : '✗';
          console.log(`  ${status} ${server.name} (${server.scope})`);
        }
      }

      // Check dependencies
      console.log('\nDependencies:');
      try {
        const anthropic = await import('@anthropic-ai/sdk');
        console.log('✓ @anthropic-ai/sdk');
      } catch {
        console.log('✗ @anthropic-ai/sdk not found');
        hasIssues = true;
      }

      try {
        const commander = await import('commander');
        console.log('✓ commander');
      } catch {
        console.log('✗ commander not found');
        hasIssues = true;
      }

      // Summary
      console.log('');
      if (!hasIssues) {
        console.log('✅ All checks passed!');
      } else {
        console.log('⚠️  Some issues found. Please review the output above.');
        process.exit(1);
      }
    });

  return doctor;
}
