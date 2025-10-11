import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { CLAUDE_CODE_CONFIG_DIR } from '../../config/defaults.js';

/**
 * Simple token manager
 * In production, this should use OS keychain (keytar library)
 * For now, we store in a file for compatibility with Claude Code
 */

const TOKEN_FILE = join(CLAUDE_CODE_CONFIG_DIR, '.api-key');

export async function getApiKey(): Promise<string | null> {
  // First check environment
  if (process.env.ANTHROPIC_API_KEY) {
    return process.env.ANTHROPIC_API_KEY;
  }

  // Then check stored token
  try {
    const token = await readFile(TOKEN_FILE, 'utf-8');
    return token.trim();
  } catch {
    return null;
  }
}

export async function saveApiKey(apiKey: string): Promise<void> {
  await mkdir(CLAUDE_CODE_CONFIG_DIR, { recursive: true });
  await writeFile(TOKEN_FILE, apiKey, { mode: 0o600 }); // Only user can read
}

export async function hasApiKey(): Promise<boolean> {
  const key = await getApiKey();
  return key !== null && key.length > 0;
}
