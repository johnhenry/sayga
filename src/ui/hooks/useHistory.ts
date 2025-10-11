/**
 * Command history hook
 * Provides arrow key navigation through command history
 */

import { useState, useEffect, useRef } from 'react';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { homedir } from 'node:os';

const HISTORY_FILE = join(homedir(), '.sayga', 'history.jsonl');
const MAX_HISTORY_SIZE = 1000;

export interface HistoryOptions {
  maxSize?: number;
  persistHistory?: boolean;
}

export function useHistory(options: HistoryOptions = {}) {
  const { maxSize = MAX_HISTORY_SIZE, persistHistory = true } = options;

  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const [tempInput, setTempInput] = useState<string>('');
  const loadedRef = useRef(false);

  /**
   * Load history from disk
   */
  useEffect(() => {
    if (!persistHistory || loadedRef.current) return;

    (async () => {
      try {
        const content = await readFile(HISTORY_FILE, 'utf-8');
        const lines = content
          .trim()
          .split('\n')
          .filter((line) => line.trim())
          .map((line) => JSON.parse(line));

        setHistory(lines.slice(-maxSize));
        loadedRef.current = true;
      } catch {
        // History file doesn't exist yet, that's ok
        loadedRef.current = true;
      }
    })();
  }, [maxSize, persistHistory]);

  /**
   * Add command to history
   */
  const addToHistory = async (command: string) => {
    if (!command.trim()) return;

    // Don't add duplicates if it's the same as the last command
    if (history.length > 0 && history[history.length - 1] === command) {
      return;
    }

    const newHistory = [...history, command].slice(-maxSize);
    setHistory(newHistory);
    setHistoryIndex(-1);
    setTempInput('');

    // Persist to disk
    if (persistHistory) {
      try {
        // Ensure directory exists
        const dir = join(homedir(), '.sayga');
        await mkdir(dir, { recursive: true });

        // Append to history file
        const line = JSON.stringify(command) + '\n';
        await writeFile(HISTORY_FILE, line, { flag: 'a' });
      } catch (error) {
        console.error('Failed to save history:', error);
      }
    }
  };

  /**
   * Navigate history (arrow keys)
   */
  const navigateHistory = (direction: 'up' | 'down', currentInput: string): string => {
    if (history.length === 0) {
      return currentInput;
    }

    // Save current input when first pressing up
    if (historyIndex === -1 && direction === 'up') {
      setTempInput(currentInput);
    }

    let newIndex = historyIndex;

    if (direction === 'up') {
      // Go back in history (older)
      newIndex = historyIndex === -1 ? history.length - 1 : Math.max(0, historyIndex - 1);
    } else {
      // Go forward in history (newer)
      if (historyIndex === -1) {
        return currentInput; // Already at newest
      }
      newIndex = Math.min(history.length - 1, historyIndex + 1);

      // If we've reached the end, return to current input
      if (newIndex >= history.length - 1 && historyIndex === history.length - 1) {
        setHistoryIndex(-1);
        return tempInput;
      }
    }

    setHistoryIndex(newIndex);
    return history[newIndex] || currentInput;
  };

  /**
   * Clear history
   */
  const clearHistory = async () => {
    setHistory([]);
    setHistoryIndex(-1);
    setTempInput('');

    if (persistHistory) {
      try {
        await writeFile(HISTORY_FILE, '', 'utf-8');
      } catch (error) {
        console.error('Failed to clear history file:', error);
      }
    }
  };

  /**
   * Get history items
   */
  const getHistory = (): string[] => {
    return [...history];
  };

  /**
   * Search history for matching commands
   */
  const searchHistory = (query: string): string[] => {
    if (!query.trim()) {
      return [];
    }

    const lowerQuery = query.toLowerCase();

    // Search from most recent to oldest
    const matches: string[] = [];
    for (let i = history.length - 1; i >= 0; i--) {
      if (history[i].toLowerCase().includes(lowerQuery)) {
        matches.push(history[i]);
        // Limit to 20 matches
        if (matches.length >= 20) break;
      }
    }

    return matches;
  };

  return {
    addToHistory,
    navigateHistory,
    clearHistory,
    getHistory,
    searchHistory,
    historySize: history.length,
  };
}
