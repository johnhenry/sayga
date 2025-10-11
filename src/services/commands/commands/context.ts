/**
 * /context command - Advanced context management
 */

import type { SlashCommand, CommandContext, CommandResult } from '../types.js';
import { writeFile, readFile } from 'node:fs/promises';
import { join } from 'node:path';

export const contextCommand: SlashCommand = {
  name: 'context',
  aliases: ['ctx'],
  description: 'Advanced context management',
  usage: '/context [list|stats|clear|remove|prune|export|import|recommend|related|build|optimize]',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    const contextManager = (context as any).contextManager;
    const fileManager = (context as any).fileManager;

    if (!contextManager) {
      return {
        success: false,
        error: 'Context manager not available',
      };
    }

    const subcommand = args[0]?.toLowerCase() || 'list';

    switch (subcommand) {
      case 'list': {
        const files = contextManager.getFiles();

        if (files.length === 0) {
          context.addMessage({
            role: 'system',
            content: 'No files in context.\n\nUse /file <path> to add files.',
          });
          return { success: true, clearInput: true };
        }

        const fileList = files.map((file, index) => {
          const relativePath = fileManager?.getRelativePath(file.path) || file.path;
          const tokenStr = file.tokens.toLocaleString();
          const age = Math.round((Date.now() - file.addedAt.getTime()) / 1000 / 60); // minutes
          return `${index + 1}. ${relativePath} (${tokenStr} tokens, ${age}m ago)`;
        });

        const totalTokens = contextManager.getFileTokens().toLocaleString();

        context.addMessage({
          role: 'system',
          content: `Files in Context:\n\n${fileList.join('\n')}\n\nTotal: ${files.length} files, ${totalTokens} tokens`,
        });

        return { success: true, clearInput: true };
      }

      case 'stats': {
        const stats = contextManager.formatStats(context.messages);
        const recommendations = contextManager.getRecommendations(context.messages);

        let output = stats;

        if (recommendations.length > 0) {
          output += '\n\n' + recommendations.join('\n');
        }

        context.addMessage({
          role: 'system',
          content: output,
        });

        return { success: true, clearInput: true };
      }

      case 'clear': {
        contextManager.clearFiles();

        context.addMessage({
          role: 'system',
          content: 'All files removed from context.',
        });

        return { success: true, clearInput: true };
      }

      case 'remove': {
        if (args.length < 2) {
          return {
            success: false,
            error: 'Please provide a file path. Usage: /context remove <path>',
          };
        }

        const path = args.slice(1).join(' ');
        const removed = contextManager.removeFile(path);

        if (!removed) {
          // Try finding by relative path
          const files = contextManager.getFiles();
          const relativePath = fileManager?.getRelativePath(path) || path;
          const file = files.find(
            (f) => f.path === path || fileManager?.getRelativePath(f.path) === relativePath
          );

          if (file) {
            contextManager.removeFile(file.path);
            context.addMessage({
              role: 'system',
              content: `Removed from context: ${relativePath}`,
            });
            return { success: true, clearInput: true };
          }

          return {
            success: false,
            error: `File not in context: ${path}`,
          };
        }

        const relativePath = fileManager?.getRelativePath(path) || path;
        context.addMessage({
          role: 'system',
          content: `Removed from context: ${relativePath}`,
        });

        return { success: true, clearInput: true };
      }

      case 'prune': {
        const targetPercent = args[1] ? parseInt(args[1], 10) : 80;
        const maxTokens = contextManager['maxContextTokens'] || 200000;
        const targetTokens = Math.floor(maxTokens * (targetPercent / 100));

        const removed = contextManager.autoPrune(context.messages, targetTokens);

        context.addMessage({
          role: 'system',
          content: `Auto-pruned ${removed} oldest file(s) from context.\nTarget: ${targetPercent}% of context limit.`,
        });

        return { success: true, clearInput: true };
      }

      case 'export': {
        const outputPath = args[1] || './context-export.md';
        const exported = contextManager.exportContext();

        try {
          await writeFile(outputPath, exported, 'utf-8');

          context.addMessage({
            role: 'system',
            content: `Context exported to: ${outputPath}\n\nFiles: ${contextManager.getFiles().length}\nSize: ${Buffer.byteLength(exported, 'utf-8').toLocaleString()} bytes`,
          });

          return { success: true, clearInput: true };
        } catch (error) {
          return {
            success: false,
            error: `Failed to export context: ${error instanceof Error ? error.message : String(error)}`,
          };
        }
      }

      case 'import': {
        if (args.length < 2) {
          return {
            success: false,
            error: 'Please provide a file path. Usage: /context import <path>',
          };
        }

        const inputPath = args[1];

        try {
          const exported = await readFile(inputPath, 'utf-8');
          const imported = contextManager.importContext(exported);

          context.addMessage({
            role: 'system',
            content: `Context imported from: ${inputPath}\n\nFiles imported: ${imported}`,
          });

          return { success: true, clearInput: true };
        } catch (error) {
          return {
            success: false,
            error: `Failed to import context: ${error instanceof Error ? error.message : String(error)}`,
          };
        }
      }

      case 'recommend':
      case 'recommendations': {
        const recommendations = contextManager.getRecommendations(context.messages);

        if (recommendations.length === 0) {
          context.addMessage({
            role: 'system',
            content: '✅ Context is well-optimized. No recommendations at this time.',
          });
          return { success: true, clearInput: true };
        }

        context.addMessage({
          role: 'system',
          content: `Context Recommendations:\n\n${recommendations.join('\n')}`,
        });

        return { success: true, clearInput: true };
      }

      case 'related': {
        if (args.length < 2) {
          return {
            success: false,
            error: 'Please provide a file path. Usage: /context related <path>',
          };
        }

        const path = args[1];
        const files = contextManager.getFiles();
        const file = files.find((f) => f.path === path || f.path.endsWith(path));

        if (!file) {
          return {
            success: false,
            error: `File not in context: ${path}\n\nUse /file <path> to add it first.`,
          };
        }

        const related = contextManager.getRelatedFiles(file.path);

        if (related.length === 0) {
          context.addMessage({
            role: 'system',
            content: `No related files found for: ${file.path}\n\nThis file has no imports/requires detected in context.`,
          });
          return { success: true, clearInput: true };
        }

        const relatedList = related.map((r, i) => {
          const relativePath = fileManager?.getRelativePath(r) || r;
          return `${i + 1}. ${relativePath}`;
        });

        context.addMessage({
          role: 'system',
          content: `Related Files for ${file.path}:\n\n${relatedList.join('\n')}\n\nTotal: ${related.length} related file(s)`,
        });

        return { success: true, clearInput: true };
      }

      case 'build': {
        const priority = (args[1] as 'recent' | 'large' | 'relevant') || 'recent';
        const maxFiles = args[2] ? parseInt(args[2], 10) : undefined;
        const patterns = args.slice(3);

        const validPriorities = ['recent', 'large', 'relevant'];
        if (!validPriorities.includes(priority)) {
          return {
            success: false,
            error: `Invalid priority: ${priority}\n\nValid options: recent, large, relevant`,
          };
        }

        const built = contextManager.buildContext({
          priority,
          maxFiles,
          filePatterns: patterns.length > 0 ? patterns : undefined,
        });

        const outputPath = './context-build.md';
        await writeFile(outputPath, built, 'utf-8');

        context.addMessage({
          role: 'system',
          content: `Context built with priority: ${priority}\n\nOptions:\n  Max Files: ${maxFiles || 'unlimited'}\n  Patterns: ${patterns.length > 0 ? patterns.join(', ') : 'none'}\n\nOutput: ${outputPath}\nSize: ${Buffer.byteLength(built, 'utf-8').toLocaleString()} bytes`,
        });

        return { success: true, clearInput: true };
      }

      case 'optimize': {
        // Smart optimization: prune old files, keep relevant ones
        const usage = contextManager.getUsagePercentage(context.messages);

        if (usage < 70) {
          context.addMessage({
            role: 'system',
            content: `Context usage is ${usage}%, no optimization needed.`,
          });
          return { success: true, clearInput: true };
        }

        // Prune to 60% of max
        const removed = contextManager.autoPrune(context.messages, contextManager['maxContextTokens'] * 0.6);

        context.addMessage({
          role: 'system',
          content: `Optimized context:\n\nRemoved: ${removed} oldest file(s)\nUsage before: ${usage}%\nUsage after: ${contextManager.getUsagePercentage(context.messages)}%`,
        });

        return { success: true, clearInput: true };
      }

      default: {
        return {
          success: false,
          error: `Unknown subcommand: ${subcommand}\n\nAvailable commands:\n  list              - List files in context\n  stats             - Show context statistics\n  clear             - Clear all files\n  remove <path>     - Remove specific file\n  prune [percent]   - Auto-prune old files (default: 80%)\n  export [path]     - Export context to file\n  import <path>     - Import context from file\n  recommend         - Show optimization recommendations\n  related <path>    - Show related files\n  build <priority>  - Build context with priority (recent/large/relevant)\n  optimize          - Smart optimization (auto-prune if >70%)`,
        };
      }
    }
  },
};
