/**
 * Tab Completion Hook for slash commands and file paths
 */

import { useState, useEffect } from 'react';
import { readdir, stat } from 'node:fs/promises';
import { join, dirname, basename } from 'node:path';
import { homedir } from 'node:os';

export interface CompletionResult {
  completions: string[];
  commonPrefix: string;
  hasMultiple: boolean;
}

/**
 * Get completion suggestions for slash commands
 */
function getSlashCommandCompletions(partial: string): string[] {
  const commands = [
    '/help',
    '/clear',
    '/file',
    '/write',
    '/save',
    '/load',
    '/context',
    '/token',
    '/history',
    '/copy',
    '/retry',
    '/undo',
    '/settings',
    '/model',
    '/pwd',
    '/cd',
    '/rewind',
    '/checkpoint',
    '/status',
    '/compact',
    '/usage',
    '/memory',
    '/agents',
    '/config',
    '/vim',
    '/review',
    '/session',
  ];

  const normalizedPartial = partial.toLowerCase();

  return commands.filter((cmd) => cmd.toLowerCase().startsWith(normalizedPartial));
}

/**
 * Get completion suggestions for file paths
 */
async function getFilePathCompletions(partial: string): Promise<string[]> {
  try {
    // Expand ~ to home directory
    let expandedPartial = partial;
    if (partial.startsWith('~/')) {
      expandedPartial = join(homedir(), partial.slice(2));
    } else if (partial === '~') {
      expandedPartial = homedir();
    }

    // Get directory and filename parts
    const dir = dirname(expandedPartial);
    const file = basename(expandedPartial);

    // Read directory
    const entries = await readdir(dir);

    // Filter entries that start with the filename part
    const matches = entries.filter((entry) => entry.startsWith(file));

    // Build full paths
    const fullPaths = await Promise.all(
      matches.map(async (entry) => {
        const fullPath = join(dir, entry);
        try {
          const stats = await stat(fullPath);
          // Add trailing slash for directories
          return stats.isDirectory() ? fullPath + '/' : fullPath;
        } catch {
          return fullPath;
        }
      })
    );

    return fullPaths;
  } catch {
    return [];
  }
}

/**
 * Find longest common prefix of strings
 */
function findCommonPrefix(strings: string[]): string {
  if (strings.length === 0) return '';
  if (strings.length === 1) return strings[0];

  let prefix = strings[0];

  for (let i = 1; i < strings.length; i++) {
    while (!strings[i].startsWith(prefix)) {
      prefix = prefix.slice(0, -1);
      if (prefix === '') return '';
    }
  }

  return prefix;
}

/**
 * Get tab completions for current input
 */
export async function getCompletions(input: string, cursorPos: number): Promise<CompletionResult> {
  const beforeCursor = input.slice(0, cursorPos);
  const words = beforeCursor.split(/\s+/);
  const currentWord = words[words.length - 1] || '';

  let completions: string[] = [];

  // Slash command completion
  if (currentWord.startsWith('/')) {
    completions = getSlashCommandCompletions(currentWord);
  }
  // File path completion (after certain commands or if looks like a path)
  else if (
    words.length >= 2 &&
    (['/file', '/write', '/save', '/load', '/context', '/cd'].includes(words[0]) ||
      currentWord.startsWith('.') ||
      currentWord.startsWith('/') ||
      currentWord.startsWith('~'))
  ) {
    completions = await getFilePathCompletions(currentWord);
  }

  const commonPrefix = findCommonPrefix(completions);
  const hasMultiple = completions.length > 1;

  return {
    completions,
    commonPrefix,
    hasMultiple,
  };
}

/**
 * Apply tab completion to input
 */
export function applyCompletion(
  input: string,
  cursorPos: number,
  completion: string
): { newInput: string; newCursor: number } {
  const beforeCursor = input.slice(0, cursorPos);
  const afterCursor = input.slice(cursorPos);

  const words = beforeCursor.split(/\s+/);
  const currentWord = words[words.length - 1] || '';

  // Replace current word with completion
  const newBeforeCursor = beforeCursor.slice(0, -currentWord.length) + completion;
  const newInput = newBeforeCursor + afterCursor;
  const newCursor = newBeforeCursor.length;

  return { newInput, newCursor };
}

/**
 * Hook for tab completion
 */
export function useTabCompletion() {
  const [completions, setCompletions] = useState<string[]>([]);
  const [showingCompletions, setShowingCompletions] = useState(false);

  const handleTabCompletion = async (input: string, cursorPos: number): Promise<string | null> => {
    const result = await getCompletions(input, cursorPos);

    if (result.completions.length === 0) {
      return null;
    }

    if (result.completions.length === 1) {
      // Single completion: apply it
      setShowingCompletions(false);
      return result.completions[0];
    } else {
      // Multiple completions: apply common prefix and show list
      setCompletions(result.completions);
      setShowingCompletions(true);
      return result.commonPrefix;
    }
  };

  const hideCompletions = () => {
    setShowingCompletions(false);
    setCompletions([]);
  };

  return {
    handleTabCompletion,
    completions,
    showingCompletions,
    hideCompletions,
  };
}
