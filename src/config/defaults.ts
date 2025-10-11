import { homedir } from 'node:os';
import { join } from 'node:path';
import type { SaygaConfig } from '../types/config.js';

/**
 * Default configuration values
 */
export const DEFAULT_CONFIG: Partial<SaygaConfig> = {
  configDir: join(homedir(), '.sayga'),
  model: 'claude-sonnet-4-5-20250929',
  baseUrl: 'https://api.anthropic.com',
  alwaysThinkingEnabled: false,
  verbose: false,
};

export const CLAUDE_CODE_CONFIG_DIR = join(homedir(), '.claude');
