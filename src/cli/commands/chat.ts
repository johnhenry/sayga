import { stdin } from 'node:process';
import { platform, release } from 'node:os';
import { execSync } from 'node:child_process';
import { loadConfig } from '../../config/loader.js';
import { getApiKey } from '../../services/auth/token-manager.js';
import { AIClient } from '../../services/ai/client.js';
import { HistoryManager } from '../../services/history/manager.js';
import { ClaudeMemoryLoader } from '../../services/memory/ClaudeMemoryLoader.js';
import SYSTEM_PROMPT_TEMPLATE from '../../prompts/system.js';

/**
 * Read from stdin
 */
async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of stdin) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf-8').trim();
}

/**
 * Process system prompt template with environment variables
 */
async function processSystemPrompt(template: () => string, model: string): Promise<string> {
  const cwd = process.cwd();

  // Check if current directory is a git repo
  let isGitRepo = 'No';
  try {
    execSync('git rev-parse --git-dir', { cwd, stdio: 'ignore' });
    isGitRepo = 'Yes';
  } catch {
    // Not a git repo
  }

  // Get recent commits if git repo
  let recentCommits = 'N/A';
  if (isGitRepo === 'Yes') {
    try {
      const commits = execSync('git log -5 --oneline', { cwd, encoding: 'utf-8' });
      recentCommits = commits.trim();
    } catch {
      recentCommits = 'Unable to fetch commits';
    }
  }

  // Get today's date in YYYY-MM-DD format
  const today = new Date().toISOString().split('T')[0];

  // Get platform and OS version
  const platformName = platform();
  const osVersion = `${platformName === 'darwin' ? 'Darwin' : platformName} ${release()}`;

  // Determine model display name and ID
  let modelName = 'Sonnet 4.5';
  const modelId = model;
  if (model.includes('opus')) {
    modelName = 'Opus 4';
  } else if (model.includes('haiku')) {
    modelName = 'Haiku';
  }

  let basePrompt = template({
    WORKING_DIRECTORY: cwd,
    IS_GIT_REPO: isGitRepo,
    PLATFORM_NAME: platformName,
    OS_VERSION: osVersion,
    TODAY_DATE: today,
    MODEL_NAME: modelName,
    MODEL_ID: modelId,
    RECENT_COMMITS: recentCommits,
  });

  // Load CLAUDE.md memory if available
  const memoryLoader = new ClaudeMemoryLoader({ projectRoot: cwd });
  if (memoryLoader.hasMemory()) {
    try {
      const memory = await memoryLoader.loadMemory();
      if (memory) {
        basePrompt += '\n\n# claudeMd\nCodebase and user instructions are shown below. Be sure to adhere to these instructions. IMPORTANT: These instructions OVERRIDE any default behavior and you MUST follow them exactly as written.\n\n' + memory;
      }
    } catch (error) {
      console.error('Warning: Failed to load CLAUDE.md:', error);
    }
  }

  return basePrompt;
}

/**
 * Print mode - send prompt and print response
 */
async function printMode(prompt: string, options: any): Promise<void> {
  const config = await loadConfig(options);

  // Determine provider from options
  const provider = options.provider || 'anthropic';

  // For Ollama and Apple, API key is optional
  const apiKey = (provider === 'ollama' || provider === 'apple') ? undefined : (await getApiKey()) ?? undefined;

  if (!apiKey && provider === 'anthropic') {
    console.error('Error: No API key found.');
    console.error('Set ANTHROPIC_API_KEY environment variable or run: sayga setup-token');
    process.exit(1);
  }

  // Set default model based on provider if not explicitly provided
  let model = config.model;
  if (!options?.model) {
    // Import the appropriate provider to get default model
    if (provider === 'apple') {
      const { AppleProvider } = await import('../../services/ai/providers/apple/AppleProvider.js');
      const appleProvider = new AppleProvider();
      const defaultModel = await appleProvider.getDefaultModel();
      if (!defaultModel) {
        console.error('Error: Apple Foundation Models is not available on this system.');
        console.error('Requires macOS 15.0+ with Apple Intelligence enabled.');
        process.exit(1);
      }
      model = defaultModel;
    } else if (provider === 'ollama') {
      const { OllamaProvider } = await import('../../services/ai/providers/ollama/OllamaProvider.js');
      const ollamaProvider = new OllamaProvider({ host: options.ollamaHost });
      const defaultModel = await ollamaProvider.getDefaultModel();
      if (!defaultModel) {
        console.error('Error: No Ollama models found.');
        console.error('Make sure Ollama is running and you have models installed:');
        console.error('  ollama serve');
        console.error('  ollama pull llama3.2');
        process.exit(1);
      }
      model = defaultModel;
    }
    // For anthropic, use config.model default which is already set
  }

  // Create provider instance directly
  let providerInstance;
  if (provider === 'apple') {
    const { AppleProvider } = await import('../../services/ai/providers/apple/AppleProvider.js');
    providerInstance = new AppleProvider();
  } else if (provider === 'ollama') {
    const { OllamaProvider } = await import('../../services/ai/providers/ollama/OllamaProvider.js');
    providerInstance = new OllamaProvider({ host: options.ollamaHost });
  } else {
    const { AnthropicProvider } = await import('../../services/ai/providers/anthropic/AnthropicProvider.js');
    providerInstance = new AnthropicProvider({
      apiKey: apiKey!,
      baseURL: config.baseUrl,
    });
  }

  const client = new AIClient(providerInstance);
  const history = new HistoryManager();

  try {
    // Save to history
    await history.save({
      display: prompt,
      pastedContents: {},
      timestamp: Date.now(),
      project: process.cwd(),
    });

    // Build system prompt
    let systemPrompt: string | undefined;
    if (config.systemPrompt) {
      // Use custom system prompt if provided (replaces default)
      systemPrompt = config.systemPrompt;
    } else if (SYSTEM_PROMPT_TEMPLATE) {
      // Use default system prompt template with CLAUDE.md loading
      systemPrompt = await processSystemPrompt(SYSTEM_PROMPT_TEMPLATE, model);
    }

    // Append additional system prompt if provided
    if (config.appendSystemPrompt) {
      systemPrompt = systemPrompt ? `${systemPrompt}\n\n${config.appendSystemPrompt}` : config.appendSystemPrompt;
    }

    // Stream the response
    for await (const chunk of client.streamPrompt(prompt, model, systemPrompt)) {
      process.stdout.write(chunk);
    }
    process.stdout.write('\n');
  } catch (error) {
    console.error('Error:', error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

/**
 * Interactive mode - start Ink UI
 */
async function interactiveMode(initialPrompt?: string, options?: any): Promise<void> {
  const config = await loadConfig(options);

  // Determine provider from options
  const provider = options?.provider || 'anthropic';

  // For Ollama and Apple, API key is optional
  const apiKey = (provider === 'ollama' || provider === 'apple') ? undefined : (await getApiKey()) ?? undefined;

  if (!apiKey && provider === 'anthropic') {
    console.error('Error: No API key found.');
    console.error('Set ANTHROPIC_API_KEY environment variable or run: sayga setup-token');
    process.exit(1);
  }

  // Set default model based on provider if not explicitly provided
  let model = config.model;
  if (!options?.model) {
    // Import the appropriate provider to get default model
    if (provider === 'apple') {
      const { AppleProvider } = await import('../../services/ai/providers/apple/AppleProvider.js');
      const appleProvider = new AppleProvider();
      const defaultModel = await appleProvider.getDefaultModel();
      if (!defaultModel) {
        console.error('Error: Apple Foundation Models is not available on this system.');
        console.error('Requires macOS 15.0+ with Apple Intelligence enabled.');
        process.exit(1);
      }
      model = defaultModel;
    } else if (provider === 'ollama') {
      const { OllamaProvider } = await import('../../services/ai/providers/ollama/OllamaProvider.js');
      const ollamaProvider = new OllamaProvider({ host: options?.ollamaHost });
      const defaultModel = await ollamaProvider.getDefaultModel();
      if (!defaultModel) {
        console.error('Error: No Ollama models found.');
        console.error('Make sure Ollama is running and you have models installed:');
        console.error('  ollama serve');
        console.error('  ollama pull llama3.2');
        process.exit(1);
      }
      model = defaultModel;
    }
    // For anthropic, use config.model default which is already set
  }

  // Dynamic import for Ink and React
  const React = await import('react');
  const { render } = await import('ink');
  const { Chat } = await import('../../ui/index.js');

  // Render the Chat UI
  render(
    React.createElement(Chat, {
      initialPrompt,
      apiKey,
      model,
      baseURL: config.baseUrl,
      systemPrompt: config.systemPrompt,
      appendSystemPrompt: config.appendSystemPrompt,
      provider: provider as 'anthropic' | 'ollama' | 'apple',
      ollamaHost: options?.ollamaHost,
    })
  );
}

/**
 * Default chat command (interactive or print mode)
 */
export async function chatCommand(prompt?: string, options?: any): Promise<void> {
  // Print mode
  if (options?.print) {
    // Read from stdin if no prompt provided
    const finalPrompt = prompt || (await readStdin());

    if (!finalPrompt) {
      console.error('Error: No prompt provided');
      console.error('Usage: echo "your prompt" | sayga --print');
      console.error('   or: sayga --print "your prompt"');
      process.exit(1);
    }

    await printMode(finalPrompt, options);
    return;
  }

  // Interactive mode
  await interactiveMode(prompt, options);
}
