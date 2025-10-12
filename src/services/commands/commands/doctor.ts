/**
 * /doctor command - Run system diagnostics
 */

import type { SlashCommand, CommandContext, CommandResult } from '../types.js';
import { exec } from 'node:child_process';
import { promisify } from 'node:util';

const execAsync = promisify(exec);

export const doctorCommand: SlashCommand = {
  name: 'doctor',
  aliases: ['diag', 'check'],
  description: 'Run system diagnostics and health checks',
  usage: '/doctor',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    context.addMessage({
      role: 'system',
      content: '🔍 Running system diagnostics...',
    });

    try {
      // Run the CLI doctor command
      const { stdout } = await execAsync('sayga doctor');

      context.addMessage({
        role: 'system',
        content: stdout || '✅ All systems operational',
      });

      return { success: true, clearInput: true };
    } catch (error) {
      // If CLI command fails, run basic checks here
      let output = '🏥 System Health Check\n\n';

      // Check Node.js version
      output += `Node.js: ${process.version}\n`;
      output += `Platform: ${process.platform}\n`;
      output += `Architecture: ${process.arch}\n\n`;

      // Check API key
      const hasApiKey = !!process.env.ANTHROPIC_API_KEY;
      output += `API Key: ${hasApiKey ? '✅ Configured' : '❌ Missing'}\n`;

      if (!hasApiKey) {
        output += `   Run: sayga setup-token\n\n`;
      }

      // Check working directory
      output += `\nWorking Directory: ${process.cwd()}\n`;
      output += `Git Repository: ${checkGitRepo() ? '✅ Yes' : 'ℹ️  No'}\n`;

      context.addMessage({
        role: 'system',
        content: output,
      });

      return { success: true, clearInput: true };
    }
  },
};

function checkGitRepo(): boolean {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { execSync } = require('node:child_process');
    execSync('git rev-parse --git-dir', { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}
