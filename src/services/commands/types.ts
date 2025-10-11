/**
 * Slash command system types
 */

export interface CommandContext {
  messages: Array<{ role: string; content: string }>;
  setMessages: (messages: Array<{ role: string; content: string }>) => void;
  addMessage: (message: { role: string; content: string }) => void;
  currentInput: string;
  setInput: (input: string) => void;
  sessionManager?: any;
  contextManager?: any;
  fileManager?: any;
  // Provider/model state setters for dynamic UI updates
  setCurrentProvider?: (provider: string) => void;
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
