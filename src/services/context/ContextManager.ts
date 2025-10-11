/**
 * Context management with token tracking
 */

import { TokenCounter } from '../tokens/TokenCounter.js';

export interface ContextFile {
  path: string;
  content: string;
  tokens: number;
  addedAt: Date;
}

export interface ContextStats {
  fileCount: number;
  totalTokens: number;
  messageTokens: number;
  totalCost: number;
}

export class ContextManager {
  private files: Map<string, ContextFile> = new Map();
  private maxContextTokens: number;
  private tokenCounter: TokenCounter;

  constructor(options?: { maxTokens?: number; model?: string }) {
    const model = options?.model || 'claude-sonnet-4-5-20250929';
    this.maxContextTokens = options?.maxTokens || 200000;
    this.tokenCounter = new TokenCounter(model);
  }

  /**
   * Count tokens in text using tiktoken
   */
  estimateTokens(text: string): number {
    return this.tokenCounter.countTokens(text).tokens;
  }

  /**
   * Add file to context
   */
  addFile(path: string, content: string): void {
    const tokens = this.estimateTokens(content);

    this.files.set(path, {
      path,
      content,
      tokens,
      addedAt: new Date(),
    });
  }

  /**
   * Remove file from context
   */
  removeFile(path: string): boolean {
    return this.files.delete(path);
  }

  /**
   * Clear all context files
   */
  clearFiles(): void {
    this.files.clear();
  }

  /**
   * Get all files in context
   */
  getFiles(): ContextFile[] {
    return Array.from(this.files.values());
  }

  /**
   * Get file by path
   */
  getFile(path: string): ContextFile | undefined {
    return this.files.get(path);
  }

  /**
   * Check if file is in context
   */
  hasFile(path: string): boolean {
    return this.files.has(path);
  }

  /**
   * Calculate total tokens from files
   */
  getFileTokens(): number {
    let total = 0;
    for (const file of this.files.values()) {
      total += file.tokens;
    }
    return total;
  }

  /**
   * Calculate message tokens
   */
  getMessageTokens(messages: Array<{ role: string; content: string | any }>): number {
    return this.tokenCounter.countMessages(messages).tokens;
  }

  /**
   * Get context statistics
   */
  getStats(messages: Array<{ role: string; content: string | any }>): ContextStats {
    const fileTokens = this.getFileTokens();
    const messageTokens = this.getMessageTokens(messages);
    const totalTokens = fileTokens + messageTokens;

    // Calculate cost using TokenCounter
    const totalCost = this.tokenCounter.calculateCost(totalTokens);

    return {
      fileCount: this.files.size,
      totalTokens,
      messageTokens,
      totalCost,
    };
  }

  /**
   * Check if adding content would exceed limit
   */
  wouldExceedLimit(additionalContent: string, messages: Array<{ role: string; content: string }>): boolean {
    const currentTokens = this.getFileTokens() + this.getMessageTokens(messages);
    const additionalTokens = this.estimateTokens(additionalContent);
    return currentTokens + additionalTokens > this.maxContextTokens;
  }

  /**
   * Auto-prune oldest files to stay under limit
   */
  autoPrune(messages: Array<{ role: string; content: string }>, targetTokens?: number): number {
    const target = targetTokens || this.maxContextTokens * 0.8; // Target 80% of max
    let removed = 0;

    const currentTokens = this.getFileTokens() + this.getMessageTokens(messages);

    if (currentTokens <= target) {
      return 0;
    }

    // Sort files by age (oldest first)
    const filesByAge = Array.from(this.files.values()).sort(
      (a, b) => a.addedAt.getTime() - b.addedAt.getTime()
    );

    let tokensToRemove = currentTokens - target;

    for (const file of filesByAge) {
      if (tokensToRemove <= 0) break;

      this.files.delete(file.path);
      tokensToRemove -= file.tokens;
      removed++;
    }

    return removed;
  }

  /**
   * Get context usage percentage
   */
  getUsagePercentage(messages: Array<{ role: string; content: string }>): number {
    const totalTokens = this.getFileTokens() + this.getMessageTokens(messages);
    return Math.round((totalTokens / this.maxContextTokens) * 100);
  }

  /**
   * Format context stats for display
   */
  formatStats(messages: Array<{ role: string; content: string }>): string {
    const stats = this.getStats(messages);
    const usage = this.getUsagePercentage(messages);
    const usingTiktoken = this.tokenCounter.isUsingTiktoken();

    const lines: string[] = [];
    lines.push('Context Statistics:');
    lines.push('');
    lines.push(`Files: ${stats.fileCount}`);
    lines.push(`Total Tokens: ${stats.totalTokens.toLocaleString()} (${usage}% of limit)`);
    lines.push(`  - Messages: ${stats.messageTokens.toLocaleString()}`);
    lines.push(`  - Files: ${(stats.totalTokens - stats.messageTokens).toLocaleString()}`);
    lines.push(`Estimated Cost: $${stats.totalCost.toFixed(4)}`);
    lines.push('');
    lines.push(`Token Counting: ${usingTiktoken ? '✓ tiktoken (accurate)' : '⚠️  Estimation (4 chars/token)'}`);

    if (usage > 80) {
      lines.push('');
      lines.push('⚠️  Warning: Context usage above 80%');
      lines.push('Consider using /context clear or /context prune');
    }

    return lines.join('\n');
  }

  /**
   * Build context string for AI with smart prioritization
   */
  buildContext(options: {
    priority?: 'recent' | 'large' | 'relevant';
    maxFiles?: number;
    filePatterns?: string[];
  } = {}): string {
    const { priority = 'recent', maxFiles, filePatterns } = options;

    let files = Array.from(this.files.values());

    // Filter by patterns if provided
    if (filePatterns && filePatterns.length > 0) {
      files = files.filter(f =>
        filePatterns.some(pattern => {
          const regex = new RegExp(pattern.replace(/\*/g, '.*'));
          return regex.test(f.path);
        })
      );
    }

    // Sort by priority
    switch (priority) {
      case 'recent':
        files.sort((a, b) => b.addedAt.getTime() - a.addedAt.getTime());
        break;
      case 'large':
        files.sort((a, b) => b.tokens - a.tokens);
        break;
      case 'relevant':
        // Keep current order (insertion order)
        break;
    }

    // Limit number of files
    if (maxFiles && files.length > maxFiles) {
      files = files.slice(0, maxFiles);
    }

    // Build context string
    const sections: string[] = [];

    sections.push('# Context Files\n');

    for (const file of files) {
      sections.push(`## File: ${file.path}`);
      sections.push(`Tokens: ${file.tokens}`);
      sections.push('');
      sections.push('```');
      sections.push(file.content);
      sections.push('```');
      sections.push('');
    }

    return sections.join('\n');
  }

  /**
   * Detect related files based on imports/requires
   */
  getRelatedFiles(filePath: string): string[] {
    const file = this.files.get(filePath);
    if (!file) return [];

    const related: string[] = [];
    const content = file.content;

    // Match various import/require patterns
    const patterns = [
      /import .* from ['"](.+)['"]/g,           // ES6 imports
      /require\(['"](.+)['"]\)/g,               // CommonJS require
      /import\(['"](.+)['"]\)/g,                // Dynamic import
      /#include\s+['"](.+)['"]/g,               // C/C++ includes
      /source\s+['"](.+)['"]/g,                 // Shell source
      /\. ['"](.+)['"]/g,                       // Shell dot
    ];

    for (const pattern of patterns) {
      let match;
      while ((match = pattern.exec(content)) !== null) {
        const importPath = match[1];
        // Check if we have this file in context
        for (const [path, _] of this.files) {
          if (path.includes(importPath) || importPath.includes(path)) {
            if (!related.includes(path) && path !== filePath) {
              related.push(path);
            }
          }
        }
      }
    }

    return related;
  }

  /**
   * Auto-include related files for a given file
   */
  autoIncludeRelated(filePath: string, readFileFn: (path: string) => Promise<string>): Promise<number> {
    return new Promise(async (resolve) => {
      const related = this.getRelatedFiles(filePath);
      let added = 0;

      for (const relPath of related) {
        if (!this.files.has(relPath)) {
          try {
            const content = await readFileFn(relPath);
            this.addFile(relPath, content);
            added++;
          } catch {
            // File not readable, skip
          }
        }
      }

      resolve(added);
    });
  }

  /**
   * Get context building recommendations
   */
  getRecommendations(messages: Array<{ role: string; content: string }>): string[] {
    const recommendations: string[] = [];
    const usage = this.getUsagePercentage(messages);
    const stats = this.getStats(messages);

    // Usage-based recommendations
    if (usage > 90) {
      recommendations.push('⚠️ Context usage above 90% - consider pruning old files');
      recommendations.push('Run /context prune to auto-remove oldest files');
    } else if (usage < 10) {
      recommendations.push('ℹ️  Context usage low - you can add more files');
    }

    // File count recommendations
    if (stats.fileCount === 0) {
      recommendations.push('ℹ️  No files in context - add files with /file <path>');
    } else if (stats.fileCount > 20) {
      recommendations.push('⚠️ Many files in context - consider focusing on relevant files');
    }

    // Cost recommendations
    if (stats.totalCost > 0.10) {
      recommendations.push(`💰 Current context cost: $${stats.totalCost.toFixed(4)} per request`);
    }

    return recommendations;
  }

  /**
   * Export context to file
   */
  exportContext(): string {
    return this.buildContext();
  }

  /**
   * Import context from exported string
   */
  importContext(exported: string): number {
    // Parse exported context format
    const filePattern = /## File: (.+)\nTokens: (\d+)\n\n```\n([\s\S]+?)\n```/g;
    let match;
    let imported = 0;

    while ((match = filePattern.exec(exported)) !== null) {
      const [, path, , content] = match;
      this.addFile(path, content);
      imported++;
    }

    return imported;
  }

  /**
   * Clean up resources
   */
  dispose(): void {
    this.tokenCounter.dispose();
    this.files.clear();
  }

  /**
   * Get token counter instance
   */
  getTokenCounter(): TokenCounter {
    return this.tokenCounter;
  }
}
