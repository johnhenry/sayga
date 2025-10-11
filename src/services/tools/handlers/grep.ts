/**
 * Grep tool handler - search file contents
 */

import { glob } from 'glob';
import { readFile } from 'node:fs/promises';
import { resolve, relative } from 'node:path';
import type { ToolHandler, ToolResult, ToolExecutionContext } from '../types.js';

interface GrepMatch {
  file: string;
  lineNumber: number;
  line: string;
  matchCount?: number;
}

export const grepHandler: ToolHandler = {
  async execute(input: Record<string, any>, context: ToolExecutionContext): Promise<ToolResult> {
    const {
      pattern,
      path,
      glob: globPattern,
      type,
      output_mode = 'files_with_matches',
      case_insensitive = false,
      line_numbers = false,
      context_before = 0,
      context_after = 0,
    } = input;

    if (!pattern) {
      return { success: false, error: 'pattern is required' };
    }

    try {
      const searchDir = path ? resolve(context.cwd, path) : context.cwd;

      // Determine file pattern based on type or glob
      let filePattern = '**/*';
      if (type) {
        const typeMap: Record<string, string> = {
          js: '**/*.{js,jsx}',
          ts: '**/*.{ts,tsx}',
          py: '**/*.py',
          go: '**/*.go',
          rust: '**/*.rs',
          java: '**/*.java',
          c: '**/*.{c,h}',
          cpp: '**/*.{cpp,hpp,cc,cxx}',
          css: '**/*.css',
          html: '**/*.html',
          json: '**/*.json',
          md: '**/*.md',
        };
        filePattern = typeMap[type] || `**/*.${type}`;
      } else if (globPattern) {
        filePattern = globPattern;
      }

      // Find files to search
      const files = await glob(filePattern, {
        cwd: searchDir,
        ignore: ['**/node_modules/**', '**/.git/**', '**/dist/**', '**/build/**'],
        absolute: true,
        nodir: true,
      });

      if (files.length === 0) {
        return { success: true, output: 'No files to search' };
      }

      // Create regex for pattern
      const flags = case_insensitive ? 'gi' : 'g';
      const regex = new RegExp(pattern, flags);

      const matches: GrepMatch[] = [];
      const filesWithMatches = new Set<string>();
      const fileCounts: Map<string, number> = new Map();

      // Search each file
      for (const file of files) {
        try {
          const content = await readFile(file, 'utf-8');
          const lines = content.split('\n');

          let fileMatchCount = 0;

          for (let i = 0; i < lines.length; i++) {
            const line = lines[i]!;
            const lineMatches = line.match(regex);

            if (lineMatches) {
              fileMatchCount += lineMatches.length;
              filesWithMatches.add(file);

              if (output_mode === 'content') {
                matches.push({
                  file,
                  lineNumber: i + 1,
                  line: line,
                });
              }
            }
          }

          if (fileMatchCount > 0) {
            fileCounts.set(file, fileMatchCount);
          }
        } catch {
          // Skip files that can't be read
          continue;
        }
      }

      // Format output based on mode
      if (output_mode === 'files_with_matches') {
        if (filesWithMatches.size === 0) {
          return { success: true, output: 'No matches found' };
        }

        const fileList = Array.from(filesWithMatches)
          .map((f) => relative(context.cwd, f))
          .join('\n');

        return {
          success: true,
          output: `Found matches in ${filesWithMatches.size} file(s):\n\n${fileList}`,
        };
      } else if (output_mode === 'count') {
        if (fileCounts.size === 0) {
          return { success: true, output: 'No matches found' };
        }

        const countList = Array.from(fileCounts.entries())
          .map(([file, count]) => `${relative(context.cwd, file)}: ${count}`)
          .join('\n');

        const totalMatches = Array.from(fileCounts.values()).reduce((sum, count) => sum + count, 0);

        return {
          success: true,
          output: `Total matches: ${totalMatches}\n\n${countList}`,
        };
      } else {
        // content mode
        if (matches.length === 0) {
          return { success: true, output: 'No matches found' };
        }

        const output: string[] = [];

        for (const match of matches) {
          const relPath = relative(context.cwd, match.file);
          const lineNum = line_numbers ? `${match.lineNumber}:` : '';
          output.push(`${relPath}:${lineNum}${match.line}`);
        }

        return {
          success: true,
          output: output.join('\n'),
        };
      }
    } catch (error) {
      return {
        success: false,
        error: `Grep search failed: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  },
};
