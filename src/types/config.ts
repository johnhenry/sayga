/**
 * Configuration types for Sayga
 */

export interface SaygaConfig {
  // Directories
  configDir: string;
  debugLogsDir?: string;

  // API Configuration
  apiKey?: string;
  model: string;
  baseUrl: string;

  // Features
  alwaysThinkingEnabled?: boolean;
  verbose?: boolean;

  // System Prompts
  systemPrompt?: string;
  appendSystemPrompt?: string;

  // Session
  sessionId?: string;
  project?: string;
}

export interface HistoryEntry {
  display: string;
  pastedContents: Record<string, any>;
  timestamp: number;
  project: string;
  sessionId?: string;
}

export interface Settings {
  alwaysThinkingEnabled?: boolean;
  model?: string;
  verbose?: boolean;
  [key: string]: any;
}
