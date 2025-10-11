/**
 * /add-dir command - Add directory files to context
 */

import type { SlashCommand, CommandContext, CommandResult } from '../types.js';
import { readdirSync, statSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const addDirCommand: SlashCommand = {
  name: 'add-dir',
  aliases: ['adddir', 'dir'],
  description: 'Add all files from a directory to context',
  usage: '/add-dir <directory> [--recursive]',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    if (args.length === 0) {
      return {
        success: false,
        error: 'Usage: /add-dir <directory> [--recursive]',
      };
    }

    const dirPath = args[0];
    const recursive = args.includes('--recursive') || args.includes('-r');
    const contextManager = (context as any).contextManager;

    if (!contextManager) {
      return {
        success: false,
        error: 'Context manager not available',
      };
    }

    try {
      const addedFiles: string[] = [];
      const skippedFiles: string[] = [];
      let totalTokens = 0;

      // Common files/directories to skip
      const skipPatterns = [
        'node_modules', '.git', '.DS_Store', 'dist', 'build',
        '.next', '.cache', 'coverage', '__pycache__', '.pytest_cache'
      ];

      const addFilesFromDir = (dir: string, isRoot = true) => {
        const items = readdirSync(dir);

        for (const item of items) {
          // Skip hidden files and common directories
          if (item.startsWith('.') && !isRoot) continue;
          if (skipPatterns.includes(item)) continue;

          const fullPath = join(dir, item);
          const stats = statSync(fullPath);

          if (stats.isDirectory()) {
            if (recursive) {
              addFilesFromDir(fullPath, false);
            }
          } else if (stats.isFile()) {
            // Skip binary files and very large files
            if (stats.size > 100000) { // 100KB limit
              skippedFiles.push(`${fullPath} (too large: ${Math.round(stats.size / 1024)}KB)`);
              continue;
            }

            // Skip binary file extensions
            const binaryExts = ['.png', '.jpg', '.jpeg', '.gif', '.pdf', '.zip', '.tar', '.gz', '.exe', '.dll', '.so', '.dylib'];
            if (binaryExts.some(ext => fullPath.toLowerCase().endsWith(ext))) {
              skippedFiles.push(`${fullPath} (binary file)`);
              continue;
            }

            try {
              const content = readFileSync(fullPath, 'utf-8');
              contextManager.addFile(fullPath, content);
              const file = contextManager.getFile(fullPath);
              if (file) {
                totalTokens += file.tokens;
                addedFiles.push(fullPath);
              }
            } catch (error) {
              skippedFiles.push(`${fullPath} (read error)`);
            }
          }
        }
      };

      addFilesFromDir(dirPath);

      let output = `📁 Add Directory: ${dirPath}\n\n`;

      if (addedFiles.length > 0) {
        output += `✅ Added ${addedFiles.length} file${addedFiles.length === 1 ? '' : 's'}:\n`;
        for (const file of addedFiles.slice(0, 10)) {
          output += `   • ${file}\n`;
        }
        if (addedFiles.length > 10) {
          output += `   ... and ${addedFiles.length - 10} more\n`;
        }
        output += `\nTotal Tokens: ${totalTokens.toLocaleString()}\n`;
      }

      if (skippedFiles.length > 0) {
        output += `\n⚠️  Skipped ${skippedFiles.length} file${skippedFiles.length === 1 ? '' : 's'}:\n`;
        for (const file of skippedFiles.slice(0, 5)) {
          output += `   • ${file}\n`;
        }
        if (skippedFiles.length > 5) {
          output += `   ... and ${skippedFiles.length - 5} more\n`;
        }
      }

      if (addedFiles.length === 0) {
        output += `❌ No files added from ${dirPath}\n`;
      }

      output += `\n💡 Use /context list to see all files in context\n`;

      context.addMessage({
        role: 'system',
        content: output,
      });

      return { success: true, clearInput: true };
    } catch (error) {
      return {
        success: false,
        error: `Failed to add directory: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  },
};
