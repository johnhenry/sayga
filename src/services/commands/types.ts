/**
 * Slash command system types
 */

import type { AIClient } from '../ai/client.js';
import type { AIProvider } from '../ai/providers/types.js';
import type { SlashCommandHandler } from './SlashCommandHandler.js';

export interface CommandContext {
  messages: Array<{ role: string; content: string }>;
  setMessages: (messages: Array<{ role: string; content: string }>) => void;
  addMessage: (message: { role: string; content: string }) => void;
  currentInput: string;
  setInput: (input: string) => void;
  sessionManager?: any;
  contextManager?: any;
  fileManager?: any;
  aiClient?: AIClient;
  commandHandler?: SlashCommandHandler;
  commandHistory?: any;
  model?: string;
  baseURL?: string;
  // Provider management (new architecture)
  currentProvider?: AIProvider | null;
  setCurrentProvider?: (provider: AIProvider) => Promise<void>;
  setCurrentModel?: (model: string) => void;
}

export interface CommandResult {
  success: boolean;
  message?: string;
  output?: string;
  clearInput?: boolean;
  error?: string;
}

export interface SlashCommand {
  name: string;
  aliases?: string[];
  description: string;
  usage: string;
  execute: (args: string[], context: CommandContext) => Promise<CommandResult>;
}

export interface CommandRegistry {
  [key: string]: SlashCommand;
}
