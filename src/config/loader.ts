import { readFile, access } from 'node:fs/promises';
import { join } from 'node:path';
import { DEFAULT_CONFIG, CLAUDE_CODE_CONFIG_DIR } from './defaults.js';
import type { SaygaConfig, Settings } from '../types/config.js';

/**
 * Load configuration from multiple sources with priority:
 * 1. Environment variables
 * 2. ~/.claude/settings.json (for compatibility)
 * 3. ~/.sayga/settings.json
 * 4. Defaults
 */
export async function loadConfig(options: Partial<SaygaConfig> = {}): Promise<SaygaConfig> {
  const config: Partial<SaygaConfig> = { ...DEFAULT_CONFIG };

  // Load from ~/.claude/settings.json (Claude Code compatibility)
  try {
    const claudeSettingsPath = join(CLAUDE_CODE_CONFIG_DIR, 'settings.json');
    await access(claudeSettingsPath);
    const content = await readFile(claudeSettingsPath, 'utf-8');
    const settings: Settings = JSON.parse(content);
    Object.assign(config, settings);
  } catch {
    // File doesn't exist or can't be read, that's OK
  }

  // Load from ~/.sayga/settings.json
  try {
    const saygaSettingsPath = join(config.configDir!, 'settings.json');
    await access(saygaSettingsPath);
    const content = await readFile(saygaSettingsPath, 'utf-8');
    const settings: Settings = JSON.parse(content);
    Object.assign(config, settings);
  } catch {
    // File doesn't exist or can't be read, that's OK
  }

  // Override with environment variables
  if (process.env.ANTHROPIC_API_KEY) {
    config.apiKey = process.env.ANTHROPIC_API_KEY;
  }
  if (process.env.ANTHROPIC_MODEL) {
    config.model = process.env.ANTHROPIC_MODEL;
  }
  if (process.env.ANTHROPIC_BASE_URL) {
    config.baseUrl = process.env.ANTHROPIC_BASE_URL;
  }
  if (process.env.CLAUDE_CONFIG_DIR) {
    config.configDir = process.env.CLAUDE_CONFIG_DIR;
  }

  // Override with command-line options
  Object.assign(config, options);

  return config as SaygaConfig;
}
