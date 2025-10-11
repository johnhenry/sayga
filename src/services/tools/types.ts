/**
 * Tool system types for Claude Code
 */

import type { Anthropic } from '@anthropic-ai/sdk';

export type ToolName = 'Read' | 'Write' | 'Edit' | 'Glob' | 'Grep' | 'Bash';

// Type alias for plugin compatibility
export type ToolDefinition = Anthropic.Tool;

export interface ToolResult {
  success: boolean;
  output?: string;
  error?: string;
}

export interface ToolExecutionContext {
  cwd: string;
  addMessage: (message: { role: string; content: string }) => void;
}

export interface ToolHandler {
  execute: (input: Record<string, any>, context: ToolExecutionContext) => Promise<ToolResult>;
}

export interface Tool {
  name: ToolName;
  definition: Anthropic.Tool;
  handler: ToolHandler;
}

export interface ToolRegistry {
  [key: string]: Tool;
}
