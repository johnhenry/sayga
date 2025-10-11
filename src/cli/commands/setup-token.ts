import { Command } from 'commander';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { saveApiKey } from '../../services/auth/token-manager.js';

/**
 * Setup authentication token command
 */
export function setupTokenCommand(): Command {
  const setupToken = new Command('setup-token');

  setupToken
    .description('Set up a long-lived authentication token (requires Claude subscription)')
    .action(async () => {
      const rl = createInterface({ input: stdin, output: stdout });

      console.log('');
      console.log('Get your API key from: https://console.anthropic.com/settings/keys');
      console.log('');

      try {
        const apiKey = await rl.question('Enter your Anthropic API key: ');
        rl.close();

        if (!apiKey || !apiKey.trim()) {
          console.error('Error: No API key provided');
          process.exit(1);
        }

        // Validate format (should start with sk-ant-)
        if (!apiKey.startsWith('sk-ant-')) {
          console.warn('Warning: API key should start with "sk-ant-"');
        }

        await saveApiKey(apiKey.trim());
        console.log('');
        console.log('✓ API key saved successfully!');
        console.log('You can now use sayga to chat with Claude.');
        console.log('');
        console.log('Try: echo "Hello!" | sayga --print');
      } catch (error) {
        rl.close();
        console.error('Error saving API key:', error instanceof Error ? error.message : String(error));
        process.exit(1);
      }
    });

  return setupToken;
}
