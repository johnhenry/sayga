/**
 * UI types for Interactive Mode
 */

/**
 * Content block types for structured messages
 */
export type ContentBlock =
  | { type: 'text'; text: string }
  | { type: 'tool_call'; toolId: string; name: string; input: any; status?: 'pending' | 'success' | 'error' }
  | { type: 'tool_result'; toolId: string; name: string; result: string; error?: boolean };

export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string | ContentBlock[];  // Support both string and structured blocks
  timestamp: number;
  streaming?: boolean;
}

export interface ChatState {
  messages: Message[];
  input: string;
  isLoading: boolean;
  error?: string;
}

export interface ChatProps {
  initialPrompt?: string;
  apiKey?: string;
  model: string;
  baseURL?: string;
  systemPrompt?: string;
  appendSystemPrompt?: string;
  provider?: 'anthropic' | 'ollama';
  ollamaHost?: string;
}
