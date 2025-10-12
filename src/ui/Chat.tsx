/**
 * Main Chat component for interactive mode
 */

import { useState, useEffect, useRef } from 'react';
import type { FC } from 'react';
import { Box, Text, useApp, useInput } from 'ink';
import TextInput from 'ink-text-input';
import { platform, release } from 'node:os';
import { execSync } from 'node:child_process';
import { AIClient } from '../services/ai/client.js';
import type { AIProvider } from '../services/ai/providers/types.js';
import { AnthropicProvider } from '../services/ai/providers/anthropic/AnthropicProvider.js';
import { OllamaProvider } from '../services/ai/providers/ollama/OllamaProvider.js';
import { AppleProvider } from '../services/ai/providers/apple/AppleProvider.js';
import { switchProvider } from '../services/ai/providers/utils.js';
import { HistoryManager } from '../services/history/manager.js';
import { SlashCommandHandler } from '../services/commands/SlashCommandHandler.js';
import { FileManager } from '../services/filesystem/FileManager.js';
import { SessionManager } from '../services/session/SessionManager.js';
import { ContextManager } from '../services/context/ContextManager.js';
import { ToolManager } from '../services/tools/ToolManager.js';
import { MCPManager } from '../services/mcp/manager.js';
import { MCPClient } from '../services/mcp/client.js';
import { ClaudeMemoryLoader } from '../services/memory/ClaudeMemoryLoader.js';
import { processHighlighting } from '../services/rendering/codeHighlight.js';
import { useHistory } from './hooks/useHistory.js';
import { useMultiline } from './hooks/useMultiline.js';
import { StatusBar } from './StatusBar.js';
import type { ToolExecutionContext } from '../services/tools/types.js';
import {
  helpCommand,
  clearCommand,
  fileCommand,
  writeCommand,
  saveCommand,
  loadCommand,
  contextCommand,
  tokenCommand,
  historyCommand,
  copyCommand,
  pasteCommand,
  retryCommand,
  undoCommand,
  settingsCommand,
  modelCommand,
  modelsCommand,
  pwdCommand,
  cdCommand,
  statuslineCommand,
  checkpointCommand,
  rewindCommand,
  compactCommand,
  usageCommand,
  memoryCommand,
  configCommand,
  vimCommand,
  doctorCommand,
  mcpCommand,
  permissionsCommand,
  initCommand,
  addDirCommand,
  bugCommand,
  providerCommand,
} from '../services/commands/commands/index.js';
import type { Message, ChatProps, ContentBlock } from './types.js';
import type { CommandContext } from '../services/commands/types.js';
import { generateToolId } from '../utils/id.js';
import { APP_NAME, VERSION, LOGO } from '../package.js';

import SYSTEM_PROMPT_TEMPLATE from '../prompts/system.js';

/**
 * Process system prompt template with environment variables
 */
async function processSystemPrompt(template: () => string, model: string): Promise<string> {
  const cwd = process.cwd();

  // Check if current directory is a git repo
  let isGitRepo = 'No';
  try {
    execSync('git rev-parse --git-dir', { cwd, stdio: 'ignore' });
    isGitRepo = 'Yes';
  } catch {
    // Not a git repo
  }

  // Get recent commits if git repo
  let recentCommits = 'N/A';
  if (isGitRepo === 'Yes') {
    try {
      const commits = execSync('git log -5 --oneline', { cwd, encoding: 'utf-8' });
      recentCommits = commits.trim();
    } catch {
      recentCommits = 'Unable to fetch commits';
    }
  }

  // Get today's date in YYYY-MM-DD format
  const today = new Date().toISOString().split('T')[0];

  // Get platform and OS version
  const platformName = platform();
  const osVersion = `${platformName === 'darwin' ? 'Darwin' : platformName} ${release()}`;

  // Determine model display name and ID
  let modelName = 'Sonnet 4.5';
  const modelId = model;
  if (model.includes('opus')) {
    modelName = 'Opus 4';
  } else if (model.includes('haiku')) {
    modelName = 'Haiku';
  }

  let basePrompt = template({
      WORKING_DIRECTORY: cwd,
      IS_GIT_REPO: isGitRepo,
      PLATFORM_NAME: platformName,
      OS_VERSION: osVersion,
      TODAY_DATE: today,
      MODEL_NAME: modelName,
      MODEL_ID: modelId,
      RECENT_COMMITS: recentCommits,
  });

  // Load CLAUDE.md memory if available
  const memoryLoader = new ClaudeMemoryLoader({ projectRoot: cwd });
  if (memoryLoader.hasMemory()) {
    const memory = await memoryLoader.loadMemory();
    if (memory) {
      basePrompt += '\n\n# claudeMd\nCodebase and user instructions are shown below. Be sure to adhere to these instructions. IMPORTANT: These instructions OVERRIDE any default behavior and you MUST follow them exactly as written.\n\n' + memory;
    }
  }

  return basePrompt;
}

/**
 * Truncate API key for display
 * Shows format like: sk-ant-***xyz123
 */
function truncateApiKey(key: string): string {
  if (!key) return 'No API Key';

  // Anthropic keys are like: sk-ant-api03-...
  if (key.startsWith('sk-ant-')) {
    const lastPart = key.slice(-6);
    return `sk-ant-***${lastPart}`;
  }

  // Generic truncation for other key formats
  if (key.length > 12) {
    return `${key.slice(0, 6)}***${key.slice(-6)}`;
  }

  return '***';
}

/**
 * Format error for display - handles Error objects, plain objects, and strings
 */
function formatErrorMessage(error: unknown): string {
  // Standard Error object
  if (error instanceof Error) {
    return error.message;
  }

  // Plain object with error properties
  if (error && typeof error === 'object') {
    const err = error as any;

    // Try common error properties
    if (err.message) return String(err.message);
    if (err.error) return String(err.error);
    if (err.statusText) return String(err.statusText);

    // Try to extract useful info from Anthropic API errors
    if (err.status && err.type) {
      return `API Error (${err.status}): ${err.type}`;
    }

    // Last resort: JSON stringify but catch circular references
    try {
      return JSON.stringify(error, null, 2);
    } catch {
      return 'Unknown error (circular reference in error object)';
    }
  }

  // Primitive value
  return String(error);
}

export const Chat: FC<ChatProps> = ({ initialPrompt, apiKey, model, baseURL, systemPrompt: customSystemPrompt, appendSystemPrompt, provider, ollamaHost }) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState(initialPrompt || '');
  const [isLoading, setIsLoading] = useState(false);
  const [streamingMessage, setStreamingMessage] = useState('');
  const [isMultilineMode, setIsMultilineMode] = useState(false);

  // Enhanced input state for Emacs keybindings
  const [cursorPosition, setCursorPosition] = useState(0);
  const [killRing, setKillRing] = useState<string[]>([]);
  const [undoStack, setUndoStack] = useState<string[]>([]);

  // Notification queue
  const [notifications, setNotifications] = useState<Array<{ id: string; message: string; type: 'info' | 'success' | 'error' }>>([]);

  // Escape tracking for double-tap
  const lastEscapeTimeRef = useRef<number>(0);

  // Track when we're toggling shortcuts to prevent "?" from being added
  const isTogglingShortcutsRef = useRef<boolean>(false);

  // Track when we're toggling tool mode to prevent "!" from being added
  const isTogglingToolModeRef = useRef<boolean>(false);

  // Tool mode - user can directly call tools
  const [isToolMode, setIsToolMode] = useState(false);

  // Reverse search state
  const [isSearchMode, setIsSearchMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<string[]>([]);
  const [searchIndex, setSearchIndex] = useState(0);

  // Shortcuts visibility toggle
  const [showShortcuts, setShowShortcuts] = useState(false);

  // Token usage tracking
  const [cumulativeInputTokens, setCumulativeInputTokens] = useState(0);
  const [cumulativeOutputTokens, setCumulativeOutputTokens] = useState(0);

  // Current provider and model tracking
  const [currentProvider, setCurrentProvider] = useState<AIProvider | null>(null);
  const [currentModel, setCurrentModel] = useState(model);

  // Helper function to format model display
  const formatModelDisplay = (providerName: string, modelName: string): string => {
    return `${providerName}(${modelName})`;
  };

  const clientRef = useRef<AIClient>();
  const historyRef = useRef<HistoryManager>();
  const commandHandlerRef = useRef<SlashCommandHandler>();
  const fileManagerRef = useRef<FileManager>();
  const sessionManagerRef = useRef<SessionManager>();
  const contextManagerRef = useRef<ContextManager>();
  const toolManagerRef = useRef<ToolManager>();
  const currentToolInputRef = useRef<Record<string, any>>({});

  const { exit } = useApp();

  // Command history hook
  const commandHistory = useHistory({ persistHistory: true });

  // Multi-line input hook
  const multiline = useMultiline({
    onSubmit: (text) => handleSubmit(text),
  });

  // Utility: Add notification
  const addNotification = (message: string, type: 'info' | 'success' | 'error' = 'info') => {
    const id = Date.now().toString();
    setNotifications((prev) => [...prev, { id, message, type }]);
    // Auto-remove after 3 seconds
    setTimeout(() => {
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    }, 3000);
  };

  // Utility: Detect paste (multi-line content)
  const detectPaste = (text: string): boolean => {
    return text.includes('\n') || text.length > 100;
  };

  // Utility: Detect image/screenshot path
  const detectImage = (text: string): boolean => {
    const imageExtensions = /\.(png|jpg|jpeg|gif|bmp|webp|svg)$/i;
    return imageExtensions.test(text);
  };

  // Utility: Push to undo stack
  const pushUndo = (text: string) => {
    setUndoStack((prev) => [...prev.slice(-9), text]); // Keep last 10
  };

  // Utility: Add to kill ring (Emacs clipboard)
  const addToKillRing = (text: string) => {
    if (text) {
      setKillRing((prev) => [text, ...prev.slice(0, 9)]); // Keep last 10
    }
  };

  // Custom input handler to prevent "?" and "!" from being added when toggling
  const handleInputChange = (value: string) => {
    // If we're toggling shortcuts and the value is just "?", ignore it
    if (isTogglingShortcutsRef.current && value === '?') {
      isTogglingShortcutsRef.current = false;
      return;
    }
    // If we're toggling tool mode and the value is just "!", ignore it
    if (isTogglingToolModeRef.current && value === '!') {
      isTogglingToolModeRef.current = false;
      return;
    }
    isTogglingShortcutsRef.current = false;
    isTogglingToolModeRef.current = false;
    setInput(value);
  };

  // Initialize services
  useEffect(() => {
    const initializeServices = async () => {
      // Initialize provider based on CLI options
      let initialProvider: AIProvider;
      const providerType = provider || 'anthropic';

      if (providerType === 'ollama') {
        initialProvider = new OllamaProvider({ host: ollamaHost });
      } else if (providerType === 'apple') {
        initialProvider = new AppleProvider();
      } else {
        // Default to Anthropic
        if (!apiKey) {
          throw new Error('API key is required for Anthropic provider');
        }
        initialProvider = new AnthropicProvider({
          apiKey,
          baseURL,
        });
      }

      setCurrentProvider(initialProvider);

      // Initialize AIClient with the provider
      clientRef.current = new AIClient(initialProvider);
      historyRef.current = new HistoryManager();

      // Initialize slash command system
      commandHandlerRef.current = new SlashCommandHandler();
      fileManagerRef.current = new FileManager();
      sessionManagerRef.current = new SessionManager();
      contextManagerRef.current = new ContextManager({ model });
      toolManagerRef.current = new ToolManager();

      // Load MCP servers and their tools
      try {
        const mcpManager = new MCPManager();
        const servers = await mcpManager.list();
        const mcpClients: MCPClient[] = [];

        // Connect to each MCP server
        for (const server of servers) {
          try {
            const client = new MCPClient(server.name, server.config);
            await client.connect();
            mcpClients.push(client);
          } catch (error) {
            console.error(`[Chat] Failed to connect to MCP server ${server.name}:`, error);
          }
        }

        // Load MCP tools into tool manager
        if (mcpClients.length > 0 && toolManagerRef.current) {
          await toolManagerRef.current.loadMCPTools(mcpClients);
        }
      } catch (error) {
        console.error('[Chat] Error loading MCP servers:', error);
      }

      // Set up tool executor for AI client
      if (clientRef.current && toolManagerRef.current) {
        const toolManager = toolManagerRef.current;
        clientRef.current.setToolExecutor({
          execute: async (name: string, input: Record<string, any>) => {
            const context: ToolExecutionContext = {
              cwd: process.cwd(),
              addMessage: (msg) => {
                addMessage(msg);
              },
            };
            return await toolManager.executeTool(name, input, context);
          },
        });
      }
    };

    initializeServices().catch(console.error);

    // Register commands
    if (commandHandlerRef.current) {
      commandHandlerRef.current.register(helpCommand);
      commandHandlerRef.current.register(clearCommand);
      commandHandlerRef.current.register(fileCommand);
      commandHandlerRef.current.register(writeCommand);
      commandHandlerRef.current.register(saveCommand);
      commandHandlerRef.current.register(loadCommand);
      commandHandlerRef.current.register(contextCommand);
      commandHandlerRef.current.register(tokenCommand);
      commandHandlerRef.current.register(historyCommand);
      commandHandlerRef.current.register(copyCommand);
      commandHandlerRef.current.register(pasteCommand);
      commandHandlerRef.current.register(retryCommand);
      commandHandlerRef.current.register(undoCommand);
      commandHandlerRef.current.register(settingsCommand);
      commandHandlerRef.current.register(modelCommand);
      commandHandlerRef.current.register(modelsCommand);
      commandHandlerRef.current.register(pwdCommand);
      commandHandlerRef.current.register(cdCommand);
      commandHandlerRef.current.register(statuslineCommand);
      // Checkpoint/rewind commands
      commandHandlerRef.current.register(checkpointCommand);
      commandHandlerRef.current.register(rewindCommand);
      // Utility commands
      commandHandlerRef.current.register(compactCommand);
      commandHandlerRef.current.register(usageCommand);
      commandHandlerRef.current.register(memoryCommand);
      commandHandlerRef.current.register(configCommand);
      commandHandlerRef.current.register(vimCommand);
      // New slash commands
      commandHandlerRef.current.register(doctorCommand);
      commandHandlerRef.current.register(mcpCommand);
      commandHandlerRef.current.register(permissionsCommand);
      commandHandlerRef.current.register(initCommand);
      commandHandlerRef.current.register(addDirCommand);
      commandHandlerRef.current.register(bugCommand);
      commandHandlerRef.current.register(providerCommand);
    }

    // Process initial prompt if provided
    if (initialPrompt) {
      handleSubmit(initialPrompt);
      setInput('');
    }
  }, []);

  // Handle input with comprehensive keybindings
  useInput((char, key) => {
    if (isLoading) return;

    // Shift+Tab - Cycle permission modes
    if (key.tab && key.shift) {
      // TODO: Implement permission mode cycling when permission manager is accessible
      addNotification('Permission mode cycling not yet implemented', 'info');
      return;
    }

    // Escape double-tap to exit or show rewind menu
    if (key.escape) {
      const now = Date.now();
      if (now - lastEscapeTimeRef.current < 500) {
        // Double-tap detected - show rewind menu (checkpoint list)
        // For now, just inform user to use /rewind command
        addNotification('Use /rewind to restore checkpoints', 'info');
        setInput('/rewind ');
        return;
      }
      lastEscapeTimeRef.current = now;

      // Single escape - exit search mode or multiline mode
      if (isSearchMode) {
        setIsSearchMode(false);
        setSearchQuery('');
        setSearchResults([]);
        addNotification('Search cancelled', 'info');
        return;
      }
      if (isMultilineMode) {
        multiline.clear();
        setIsMultilineMode(false);
        addNotification('Exited multi-line mode', 'info');
        return;
      }
      return;
    }

    // Ctrl+C or Ctrl+D to exit
    if ((key.ctrl && char === 'c') || (key.ctrl && char === 'd')) {
      exit();
      return;
    }

    // Ctrl+R - Reverse search history
    if (key.ctrl && char === 'r') {
      if (!isSearchMode) {
        setIsSearchMode(true);
        setSearchQuery('');
        setSearchIndex(0);
        addNotification('Reverse search (Ctrl+R again for next)', 'info');
      } else {
        // Move to next match
        if (searchResults.length > 0) {
          const nextIndex = (searchIndex + 1) % searchResults.length;
          setSearchIndex(nextIndex);
          setInput(searchResults[nextIndex]);
        }
      }
      return;
    }

    // Handle search mode input
    if (isSearchMode) {
      if (key.return) {
        setIsSearchMode(false);
        addNotification('Search complete', 'success');
        return;
      }
      if (key.backspace) {
        setSearchQuery((prev) => {
          const newQuery = prev.slice(0, -1);
          if (newQuery) {
            const results = commandHistory.searchHistory(newQuery);
            setSearchResults(results);
            if (results.length > 0) {
              setInput(results[0]);
            }
          } else {
            setSearchResults([]);
            setInput('');
          }
          return newQuery;
        });
        return;
      }
      if (char && !key.ctrl && !key.meta) {
        setSearchQuery((prev) => {
          const newQuery = prev + char;
          const results = commandHistory.searchHistory(newQuery);
          setSearchResults(results);
          if (results.length > 0) {
            setSearchIndex(0);
            setInput(results[0]);
          }
          return newQuery;
        });
        return;
      }
    }

    // Ctrl+A - Move to beginning of line (Emacs)
    if (key.ctrl && char === 'a') {
      setCursorPosition(0);
      return;
    }

    // Ctrl+E - Move to end of line (Emacs)
    if (key.ctrl && char === 'e') {
      setCursorPosition(input.length);
      return;
    }

    // Ctrl+K - Kill to end of line (Emacs)
    if (key.ctrl && char === 'k') {
      const killed = input.slice(cursorPosition);
      addToKillRing(killed);
      setInput((prev) => prev.slice(0, cursorPosition));
      addNotification('Killed to end of line', 'info');
      return;
    }

    // Ctrl+W - Kill word backwards (Emacs)
    if (key.ctrl && char === 'w') {
      const beforeCursor = input.slice(0, cursorPosition);
      const match = beforeCursor.match(/\S+\s*$/);
      if (match) {
        const killed = match[0];
        addToKillRing(killed);
        const newInput = beforeCursor.slice(0, -killed.length) + input.slice(cursorPosition);
        setInput(newInput);
        setCursorPosition(beforeCursor.length - killed.length);
        addNotification('Killed word', 'info');
      }
      return;
    }

    // Ctrl+Y - Yank from kill ring (Emacs paste)
    if (key.ctrl && char === 'y') {
      if (killRing.length > 0) {
        const yanked = killRing[0];
        setInput((prev) => prev.slice(0, cursorPosition) + yanked + prev.slice(cursorPosition));
        setCursorPosition(cursorPosition + yanked.length);
        addNotification('Yanked from kill ring', 'success');
      }
      return;
    }

    // Ctrl+Z - Undo
    if (key.ctrl && char === 'z') {
      if (undoStack.length > 0) {
        const previousState = undoStack[undoStack.length - 1];
        setInput(previousState);
        setUndoStack((prev) => prev.slice(0, -1));
        addNotification('Undo', 'info');
      }
      return;
    }

    // Ctrl+L to clear screen
    if (key.ctrl && char === 'l') {
      setMessages([]);
      addNotification('Screen cleared', 'info');
      return;
    }

    // Ctrl+U to clear input line
    if (key.ctrl && char === 'u') {
      pushUndo(input);
      setInput('');
      setCursorPosition(0);
      if (isMultilineMode) {
        multiline.clear();
        setIsMultilineMode(false);
      }
      return;
    }

    // ? - Toggle shortcuts help (when input is empty or just "?")
    if (char === '?' && !isMultilineMode && (input === '' || input === '?')) {
      isTogglingShortcutsRef.current = true;
      setShowShortcuts(!showShortcuts);
      setInput(''); // Clear the "?" if it was already added
      return;
    }

    // ! - Toggle tool mode (when input is empty or just "!")
    if (char === '!' && !isMultilineMode && (input === '' || input === '!')) {
      isTogglingToolModeRef.current = true;
      setIsToolMode(!isToolMode);
      setInput(''); // Clear the "!" if it was already added
      addNotification(
        isToolMode ? 'Tool mode disabled' : 'Tool mode enabled - call tools directly',
        isToolMode ? 'info' : 'success'
      );
      return;
    }

    // Tab - Command autocomplete
    if (key.tab && !isMultilineMode) {
      if (input.startsWith('/') && commandHandlerRef.current) {
        const inputLower = input.slice(1).toLowerCase();
        const commands = commandHandlerRef.current.getCommands();
        const matching = commands.filter(
          (cmd) =>
            cmd.name.toLowerCase().startsWith(inputLower) ||
            cmd.aliases?.some((alias) => alias.toLowerCase().startsWith(inputLower))
        );

        if (matching.length === 1) {
          setInput('/' + matching[0].name + ' ');
          setCursorPosition(matching[0].name.length + 2);
          addNotification(`Completed: ${matching[0].name}`, 'success');
        } else if (matching.length > 1) {
          addNotification(`${matching.length} matches - type more to narrow`, 'info');
        }
      }
      return;
    }

    // Arrow Up - navigate history
    if (key.upArrow && !isMultilineMode) {
      pushUndo(input);
      const previousCommand = commandHistory.navigateHistory('up', input);
      setInput(previousCommand);
      setCursorPosition(previousCommand.length);
      return;
    }

    // Arrow Down - navigate history
    if (key.downArrow && !isMultilineMode) {
      pushUndo(input);
      const nextCommand = commandHistory.navigateHistory('down', input);
      setInput(nextCommand);
      setCursorPosition(nextCommand.length);
      return;
    }

    // Shift+Enter - new line (multi-line mode)
    if (key.return && key.shift) {
      if (!isMultilineMode) {
        multiline.setText(input);
        setIsMultilineMode(true);
        addNotification('Multi-line mode enabled', 'info');
      }
      multiline.handleNewLine();
      setInput(multiline.getText());
      return;
    }

    // Enter to submit
    if (key.return) {
      const textToSubmit = isMultilineMode ? multiline.getText() : input;

      if (textToSubmit.trim()) {
        // Check for image path
        if (detectImage(textToSubmit)) {
          addNotification('Image detected - adding to context', 'info');
          addMessage({
            role: 'system',
            content: `📷 Image: ${textToSubmit}`,
          });
        }

        handleSubmit(textToSubmit);
        setInput('');
        setCursorPosition(0);
        if (isMultilineMode) {
          multiline.clear();
          setIsMultilineMode(false);
        }
      }
      return;
    }

    // Backspace (only handle for multi-line mode, TextInput handles single-line)
    if (key.backspace || key.delete) {
      if (isMultilineMode) {
        multiline.handleBackspace();
        setInput(multiline.getText());
      }
      return;
    }

    // Detect paste for multi-line mode
    if (char && char.length > 1 && detectPaste(char) && !isMultilineMode) {
      pushUndo(input);
      multiline.setText(input + char);
      setIsMultilineMode(true);
      setInput(multiline.getText());
      addNotification('Paste detected - multi-line mode enabled', 'info');
      return;
    }

    // Handle character input for multi-line mode (TextInput handles single-line)
    if (isMultilineMode && char && !key.ctrl && !key.meta && !key.escape) {
      multiline.handleInput(char);
      setInput(multiline.getText());
    }
  });

  const addMessage = (message: { role: 'user' | 'assistant' | 'system'; content: string }) => {
    const newMessage: Message = {
      id: Date.now().toString(),
      role: message.role,
      content: message.content,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev, newMessage]);
  };

  /**
   * Parse tool call syntax: ToolName(params) or server:toolname(params)
   */
  const parseToolCall = (input: string): { toolName: string; toolInput: Record<string, any> } | null => {
    const match = input.match(/^([\w-]+(?::[\w-]+)?)\((.*)\)$/s);
    if (!match) return null;

    const toolName = match[1];
    const paramsStr = match[2].trim();

    // Try JSON first
    if (paramsStr.startsWith('{')) {
      try {
        return { toolName, toolInput: JSON.parse(paramsStr) };
      } catch (e) {
        return null; // Invalid JSON
      }
    }

    // Get base tool name (strip MCP prefix if present)
    const baseName = toolName.includes(':') ? toolName.split(':')[1] : toolName;

    // Map common single-parameter tools
    const singleParamTools: Record<string, string> = {
      'Bash': 'command',
      'Read': 'file_path',
      'Grep': 'pattern',
      'Glob': 'pattern',
      'WebSearch': 'query',
    };

    if (baseName in singleParamTools) {
      return {
        toolName,
        toolInput: { [singleParamTools[baseName]]: paramsStr }
      };
    }

    // For Write, if it's just a path, use empty content
    if (baseName === 'Write') {
      return {
        toolName,
        toolInput: { file_path: paramsStr, content: '' }
      };
    }

    // For WebFetch, try to split url and prompt
    if (baseName === 'WebFetch') {
      const parts = paramsStr.split(',').map(p => p.trim());
      if (parts.length >= 2) {
        return {
          toolName,
          toolInput: { url: parts[0], prompt: parts.slice(1).join(', ') }
        };
      }
      return {
        toolName,
        toolInput: { url: paramsStr, prompt: 'Summarize this page' }
      };
    }

    // Default: return as generic parameter
    return {
      toolName,
      toolInput: paramsStr ? { value: paramsStr } : {}
    };
  };

  const handleSubmit = async (text: string) => {
    // Add to command history
    await commandHistory.addToHistory(text);

    // Check if it's a slash command
    if (commandHandlerRef.current?.isCommand(text)) {
      const context: CommandContext = {
        messages: messages.map((m) => ({ role: m.role, content: m.content })),
        setMessages: (msgs) => {
          setMessages(
            msgs.map((m, i) => ({
              id: `${Date.now()}-${i}`,
              role: m.role as 'user' | 'assistant' | 'system',
              content: m.content,
              timestamp: Date.now(),
            }))
          );
        },
        addMessage,
        currentInput: text,
        setInput,
        aiClient: clientRef.current,
        commandHandler: commandHandlerRef.current,
        fileManager: fileManagerRef.current,
        sessionManager: sessionManagerRef.current,
        contextManager: contextManagerRef.current,
        commandHistory: commandHistory,
        model: currentModel,
        baseURL: baseURL,
        // Provider management
        currentProvider,
        setCurrentProvider: async (newProvider: AIProvider) => {
          const switched = await switchProvider(currentProvider, newProvider);
          setCurrentProvider(switched);
          // Recreate AIClient with new provider
          if (clientRef.current && toolManagerRef.current) {
            const newClient = new AIClient(switched);
            // Re-setup tool executor
            const toolManager = toolManagerRef.current;
            newClient.setToolExecutor({
              execute: async (name: string, input: Record<string, any>) => {
                const context: ToolExecutionContext = {
                  cwd: process.cwd(),
                  addMessage: (msg) => {
                    addMessage(msg);
                  },
                };
                return await toolManager.executeTool(name, input, context);
              },
            });
            clientRef.current = newClient;
          }
        },
        setCurrentModel,
      };

      try {
        const result = await commandHandlerRef.current.execute(text, context);

        // Show error message if command failed
        if (!result.success && result.error) {
          addMessage({
            role: 'system',
            content: `Error: ${result.error}`,
          });
        }

        // Show success message if provided
        if (result.success && result.message) {
          addMessage({
            role: 'system',
            content: result.message,
          });
        }

        if (result.clearInput) {
          setInput('');
        }
      } catch (error) {
        addMessage({
          role: 'system',
          content: `Command error: ${formatErrorMessage(error)}`,
        });
      }

      return;
    }

    // Check if we're in tool mode
    if (isToolMode) {
      const parsedTool = parseToolCall(text);

      if (!parsedTool) {
        addMessage({
          role: 'system',
          content: `Invalid tool syntax. Use: ToolName(params) or server:tool(params)\nPress ! to exit tool mode`,
        });
        return;
      }

      const { toolName, toolInput } = parsedTool;

      // Check if this is an MCP tool and get server name for display
      const mcpServerName = toolManagerRef.current?.getMCPServerName(toolName);
      const displayName = mcpServerName ? `${mcpServerName}:${toolName}` : toolName;

      // Create tool call message (Anthropic-compatible ID)
      const toolId = generateToolId();
      const toolMessage: Message = {
        id: toolId,
        role: 'user',
        content: [{
          type: 'tool_call',
          toolId,
          name: displayName,
          input: toolInput,
          status: 'pending',
        }],
        timestamp: Date.now(),
      };

      setMessages((prev) => [...prev, toolMessage]);
      setIsLoading(true);

      try {
        // Execute the tool
        const context: ToolExecutionContext = {
          cwd: process.cwd(),
          addMessage: (msg) => {
            addMessage(msg);
          },
        };

        const result = await toolManagerRef.current!.executeTool(toolName, toolInput, context);

        // Format result based on success/error
        let formattedResult = '';
        const isError = !result.success;

        if (isError) {
          formattedResult = result.error || 'Operation failed';
        } else if (result.output) {
          formattedResult = result.output;
        } else {
          formattedResult = 'Success';
        }

        // Update message with result
        setMessages((prev) => {
          const updated = [...prev];
          const lastMsg = updated[updated.length - 1];
          if (lastMsg.id === toolId && Array.isArray(lastMsg.content)) {
            const toolBlock = lastMsg.content[0];
            if (toolBlock.type === 'tool_call') {
              lastMsg.content = [
                { ...toolBlock, status: isError ? 'error' : 'success' },
                {
                  type: 'tool_result',
                  toolId,
                  name: toolName,
                  result: formattedResult,
                  error: isError,
                },
              ];
            }
          }
          return updated;
        });
      } catch (error) {
        // Handle execution error
        setMessages((prev) => {
          const updated = [...prev];
          const lastMsg = updated[updated.length - 1];
          if (lastMsg.id === toolId && Array.isArray(lastMsg.content)) {
            const toolBlock = lastMsg.content[0];
            if (toolBlock.type === 'tool_call') {
              lastMsg.content = [
                { ...toolBlock, status: 'error' },
                {
                  type: 'tool_result',
                  toolId,
                  name: toolName,
                  result: `Execution failed: ${formatErrorMessage(error)}`,
                  error: true,
                },
              ];
            }
          }
          return updated;
        });
      } finally {
        setIsLoading(false);
        // Auto-disable tool mode after execution (one-shot mode)
        setIsToolMode(false);
      }

      return;
    }

    // Regular chat message
    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: text,
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setIsLoading(true);
    setStreamingMessage('');

    try {
      // Save to history
      await historyRef.current?.save({
        display: text,
        pastedContents: {},
        timestamp: Date.now(),
        project: process.cwd(),
      });

      // Track streaming state
      let currentTextBlock = '';
      let currentToolMessage: Message | null = null;

      // Get tool definitions
      const tools = toolManagerRef.current?.getToolDefinitions() || [];

      // Convert messages to API format (filter out system messages, convert user tool calls to text)
      const apiMessages = messages
        .filter((m) => m.role !== 'system') // Filter out system messages
        .map((m) => {
          // Handle ContentBlock arrays
          if (typeof m.content !== 'string') {
            // Check if this is a user-initiated tool call (from tool mode)
            // User-initiated tool calls have BOTH tool_call and tool_result in the same message
            if (m.role === 'user' &&
                m.content.some(block => block.type === 'tool_call') &&
                m.content.some(block => block.type === 'tool_result')) {
              // Convert user tool calls to text format for Claude
              const toolCall = m.content.find(block => block.type === 'tool_call');
              const toolResult = m.content.find(block => block.type === 'tool_result');

              if (toolCall && toolCall.type === 'tool_call') {
                // Format tool input concisely
                let inputStr = '';
                try {
                  const inputJson = JSON.stringify(toolCall.input);
                  // Keep it compact if it's short, otherwise truncate
                  inputStr = inputJson.length > 100
                    ? inputJson.substring(0, 97) + '...'
                    : inputJson;
                } catch {
                  inputStr = String(toolCall.input);
                }

                // Format result concisely
                let resultStr = toolResult && toolResult.type === 'tool_result' ? toolResult.result : 'No result';
                // Truncate long results
                if (resultStr.length > 500) {
                  resultStr = resultStr.substring(0, 497) + '...';
                }

                const textContent = `[Tool: ${toolCall.name}(${inputStr})]\nResult: ${resultStr}`;

                return {
                  role: 'user' as const,
                  content: textContent,
                };
              }
            }

            // Handle all structured blocks (assistant tool calls, user tool results)
            const apiContent = m.content.map(block => {
              if (block.type === 'text') {
                return { type: 'text', text: block.text };
              } else if (block.type === 'tool_call') {
                // Convert assistant's tool_call format to Anthropic's tool_use format
                return {
                  type: 'tool_use',
                  id: block.toolId,
                  name: block.name,
                  input: block.input,
                };
              } else if (block.type === 'tool_result') {
                // Convert our internal tool_result format to Anthropic's format
                return {
                  type: 'tool_result',
                  tool_use_id: block.toolId,
                  content: block.result,
                  is_error: block.error,
                };
              }
              return null;
            }).filter(Boolean); // Remove any null values

            return {
              role: m.role as 'user' | 'assistant',
              content: apiContent,
            };
          }

          // Handle simple string content
          return {
            role: m.role as 'user' | 'assistant',
            content: m.content,
          };
        });

      // Add current user message
      apiMessages.push({ role: 'user' as const, content: text });

      // Process system prompt with current environment
      let systemPrompt: string | undefined;
      if (customSystemPrompt) {
        // Use custom system prompt if provided (replaces default)
        systemPrompt = customSystemPrompt;
      } else if (SYSTEM_PROMPT_TEMPLATE) {
        // Use default system prompt template
        systemPrompt = await processSystemPrompt(SYSTEM_PROMPT_TEMPLATE, currentModel);
      }

      // Append additional system prompt if provided
      if (appendSystemPrompt) {
        systemPrompt = systemPrompt ? `${systemPrompt}\n\n${appendSystemPrompt}` : appendSystemPrompt;
      }

      // Stream response with tool support
      for await (const chunk of clientRef.current!.streamWithTools(apiMessages, tools, currentModel, systemPrompt, {
        onToolUse: (toolName, toolInput) => {
          // Store tool input for later reference (e.g., for showing diffs)
          currentToolInputRef.current = toolInput;

          // Save accumulated text as a message if we have any
          if (currentTextBlock.trim()) {
            const textMessage: Message = {
              id: Date.now().toString(),
              role: 'assistant',
              content: currentTextBlock,
              timestamp: Date.now(),
            };
            setMessages((prev) => [...prev, textMessage]);
            currentTextBlock = '';
            setStreamingMessage('');
          }

          // Check if this is an MCP tool and get server name
          const mcpServerName = toolManagerRef.current?.getMCPServerName(toolName);
          const displayName = mcpServerName ? `${mcpServerName}:${toolName}` : toolName;

          // Create a tool call message placeholder (Anthropic-compatible ID)
          const toolId = generateToolId();
          currentToolMessage = {
            id: toolId,
            role: 'assistant',
            content: [{
              type: 'tool_call',
              toolId,
              name: displayName,
              input: toolInput,
              status: 'pending',
            }],
            timestamp: Date.now(),
          };

          // Add the assistant message with tool_use block immediately
          setMessages((prev) => [...prev, currentToolMessage]);

          // Show "Calling..." loading indicator
          setStreamingMessage(`Calling ${displayName}...`);
        },
        onUsage: (usage) => {
          // Track cumulative token usage
          setCumulativeInputTokens((prev) => prev + usage.input_tokens);
          setCumulativeOutputTokens((prev) => prev + usage.output_tokens);
        },
        onToolResult: (toolName, result, toolResult) => {
          try {
            // Try to parse as JSON first, but handle plain strings too
            let resultData: any;
            let isError = false;

            // Use toolResult.success for definitive error detection
            if (toolResult) {
              isError = !toolResult.success;
            }

            if (typeof result === 'string') {
              try {
                resultData = JSON.parse(result);
                // Only use parsed data for error detection if we don't have toolResult
                if (!toolResult) {
                  isError = resultData.success === false || resultData.error;
                }
              } catch {
                // Not JSON - treat as plain string result
                resultData = { content: result };
              }
            } else {
              resultData = result;
              // Only use parsed data for error detection if we don't have toolResult
              if (!toolResult) {
                isError = resultData.success === false || resultData.error;
              }
            }

            // Format result message based on tool type
            let formattedResult = '';

            if (isError) {
              formattedResult = resultData.error || 'Operation failed';
            } else if (toolName === 'Read' && resultData.content) {
              const lines = resultData.content.split('\n').length;
              formattedResult = `Read ${lines} lines`;
            } else if (toolName === 'Edit') {
              // Check if we have a diff in the result
              if (resultData.diff) {
                formattedResult = resultData.diff;
              } else {
                // Fallback to showing truncated strings if no diff
                const input = currentToolInputRef.current;
                if (input.old_string && input.new_string) {
                  const truncate = (str: string, maxLen: number = 50) => {
                    if (str.length <= maxLen) return str;
                    return str.slice(0, maxLen) + '...';
                  };
                  const oldStr = truncate(input.old_string.replace(/\n/g, '\\n'));
                  const newStr = truncate(input.new_string.replace(/\n/g, '\\n'));
                  formattedResult = `"${oldStr}" → "${newStr}"`;
                } else {
                  formattedResult = 'Updated with changes';
                }
              }
            } else if (toolName === 'Write') {
              formattedResult = 'File created/updated';
            } else if (toolName === 'Bash') {
              if (resultData.stdout) {
                const lines = resultData.stdout.trim().split('\n').slice(0, 3);
                formattedResult = lines.join('\n') + (resultData.stdout.split('\n').length > 3 ? '...' : '');
              } else if (resultData.stderr) {
                formattedResult = resultData.stderr.trim().split('\n')[0];
              }
            } else if (toolName === 'Grep' && resultData.matches) {
              formattedResult = `Found ${resultData.matches.length} matches`;
            } else if (toolName === 'Glob' && resultData.files) {
              formattedResult = `Found ${resultData.files.length} files`;
            } else if (resultData.content) {
              // Generic content field (handles plain string results)
              formattedResult = resultData.content;
            } else {
              // Fallback: stringify the result
              formattedResult = JSON.stringify(resultData);
            }

            // Update the assistant message to show tool call status
            if (currentToolMessage && Array.isArray(currentToolMessage.content)) {
              const toolBlock = currentToolMessage.content[0];

              if (toolBlock.type === 'tool_call') {
                // Update the assistant message with the tool call status
                setMessages((prev) => {
                  const updated = [...prev];
                  const toolMsg = updated.find(m => m.id === currentToolMessage.id);
                  if (toolMsg && Array.isArray(toolMsg.content)) {
                    const block = toolMsg.content[0];
                    if (block.type === 'tool_call') {
                      toolMsg.content = [{ ...block, status: isError ? 'error' : 'success' }];
                    }
                  }
                  return updated;
                });

                // Create a separate user message with the tool_result block
                const toolResultMessage: Message = {
                  id: `${Date.now()}-result`,
                  role: 'user',
                  content: [{
                    type: 'tool_result',
                    toolId: toolBlock.toolId,
                    name: toolName,
                    result: formattedResult,
                    error: isError,
                  }],
                  timestamp: Date.now(),
                };
                setMessages((prev) => [...prev, toolResultMessage]);
              }
            }

            // Clear loading state
            setStreamingMessage('');
          } catch (error) {
            // If we can't parse result, skip it
            console.error('Error processing tool result:', error);
          }
        },
      })) {
        currentTextBlock += chunk;
        setStreamingMessage(currentTextBlock);
      }

      // Save any remaining text as final message
      if (currentTextBlock.trim()) {
        const finalMessage: Message = {
          id: Date.now().toString(),
          role: 'assistant',
          content: currentTextBlock,
          timestamp: Date.now(),
        };
        setMessages((prev) => [...prev, finalMessage]);
      }

      setStreamingMessage('');
    } catch (error) {
      const errorMessage: Message = {
        id: Date.now().toString(),
        role: 'assistant',
        content: `Error: ${formatErrorMessage(error)}`,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  // Get current working directory
  const cwd = process.cwd();

  return (
    <Box flexDirection="column" padding={1}>
      {/* Header */}
      <Box marginBottom={1}>
        <Box marginRight={1}>
          <Text bold color="green">{LOGO}</Text>
        </Box>
        <Box flexDirection="column">
          <Text>
            <Text bold color="green">{APP_NAME}</Text>
            <Text dimColor> v{VERSION}</Text>
          </Text>
          <Text dimColor>
            {formatModelDisplay(currentProvider?.name || 'unknown', currentModel)} · {truncateApiKey(apiKey || '')}
          </Text>
          <Text dimColor>{cwd}</Text>
        </Box>
      </Box>

      {/* Messages */}
      <Box flexDirection="column" marginBottom={1}>
        {messages.map((message) => {
          // Format timestamp with date
          const messageDate = new Date(message.timestamp);
          const formattedDate = messageDate.toISOString().split('T')[0]; // YYYY-MM-DD
          const formattedTime = messageDate.toLocaleTimeString();

          // Check if this is a tool message
          const isToolMessage = Array.isArray(message.content) &&
                                message.content.some(block => block.type === 'tool_call');

          return (
            <Box key={message.id} flexDirection="column" marginY={1}>
              <Box>
                <Text
                  bold
                  color={message.role === 'user' ? 'cyan' : message.role === 'system' ? 'yellow' : 'green'}
                >
                  {isToolMessage && '● '}{message.role === 'user' ? 'You' : message.role === 'system' ? 'System' : APP_NAME}:
                </Text>
                <Text dimColor> {formattedDate} {formattedTime}</Text>
              </Box>
              <Box marginLeft={2} flexDirection="column">
                {typeof message.content === 'string' ? (
                  // Simple string content
                  <Text>
                    {message.role === 'assistant' || message.role === 'system'
                      ? processHighlighting(message.content)
                      : message.content}
                  </Text>
                ) : Array.isArray(message.content) ? (
                  // Content blocks (interleaved text and tool calls)
                  message.content.map((block, index) => {
                    if (block.type === 'text') {
                      return (
                        <Text key={index}>
                          {processHighlighting(block.text)}
                        </Text>
                      );
                    } else if (block.type === 'tool_call') {
                      // Format tool input - show file paths, important parameters
                      let formattedInput = '';
                      if (block.input.file_path) {
                        formattedInput = `(${block.input.file_path})`;
                      } else if (block.input.path) {
                        formattedInput = `(${block.input.path})`;
                      } else if (block.input.command) {
                        formattedInput = `(${block.input.command})`;
                      } else if (block.input.query) {
                        formattedInput = `("${block.input.query}")`;
                      } else if (block.input.pattern) {
                        formattedInput = `(${block.input.pattern})`;
                      }

                      return (
                        <Text key={index} color={block.status === 'error' ? 'red' : 'green'}>
                          ● {block.name}{formattedInput}
                        </Text>
                      );
                    } else if (block.type === 'tool_result') {
                      // Check if result looks like a diff (contains lines starting with +/-)
                      const isDiff = block.result.includes('\n+') || block.result.includes('\n-');

                      if (isDiff) {
                        // Render diff with color coding
                        const diffLines = block.result.split('\n');
                        return (
                          <Box key={index} flexDirection="column">
                            {diffLines.map((line, lineIdx) => {
                              let color = 'gray';
                              if (line.startsWith('+')) {
                                color = 'green';
                              } else if (line.startsWith('-')) {
                                color = 'red';
                              }
                              return (
                                <Text key={lineIdx} color={color}>
                                  {'  └─ '}{line}
                                </Text>
                              );
                            })}
                          </Box>
                        );
                      } else {
                        // Regular result display
                        return (
                          <Text key={index} color={block.error ? 'red' : 'gray'}>
                            {'  └─ '}{block.error && '● '}{block.result}
                          </Text>
                        );
                      }
                    }
                    return null;
                  })
                ) : (
                  // Fallback for unexpected content type
                  <Text color="red">Error: Invalid message content</Text>
                )}
              </Box>
            </Box>
          );
        })}

        {/* Streaming message */}
        {isLoading && streamingMessage && !streamingMessage.startsWith('Calling') && (
          <Box flexDirection="column" marginY={1}>
            <Box>
              <Text bold color="green">
                {APP_NAME}:
              </Text>
              <Text dimColor> {new Date().toISOString().split('T')[0]} {new Date().toLocaleTimeString()}</Text>
            </Box>
            <Box marginLeft={2}>
              <Text>{processHighlighting(streamingMessage)}</Text>
              <Text color="gray">▊</Text>
            </Box>
          </Box>
        )}

        {/* Loading indicator */}
        {isLoading && !streamingMessage && (
          <Box marginY={1}>
            <Text dimColor>{APP_NAME} is thinking...</Text>
          </Box>
        )}

        {/* Tool calling indicator */}
        {isLoading && streamingMessage && streamingMessage.startsWith('Calling') && (
          <Box marginY={1}>
            <Text dimColor>● {streamingMessage}</Text>
          </Box>
        )}
      </Box>

      {/* Input */}
      <Box marginTop={1} flexDirection="column" paddingLeft={1}>
        {isMultilineMode ? (
          // Multi-line mode - show each line separately
          <>
            {multiline.lines.map((line, index) => (
              <Box key={index}>
                <Text bold color={isLoading ? 'gray' : isToolMode ? 'yellow' : 'blue'}>
                  {index === multiline.currentLine ? (isToolMode ? '⚡ ' : '> ') : '  '}
                </Text>
                <Text color={isLoading ? 'gray' : 'white'}>{line || ' '}</Text>
                {!isLoading && index === multiline.currentLine && <Text bold color={isToolMode ? 'yellow' : 'blue'}>▊</Text>}
              </Box>
            ))}
          </>
        ) : (
          // Single line mode with TextInput
          <Box>
            <Text bold color={isLoading ? 'gray' : isToolMode ? 'yellow' : 'blue'}>
              {isToolMode ? '⚡ ' : '> '}
            </Text>
            <TextInput
              value={input}
              onChange={handleInputChange}
              focus={!isLoading && !isSearchMode}
              showCursor={!isLoading}
            />
          </Box>
        )}
      </Box>

      {/* Status Table - Below Input */}
      <Box marginTop={1} flexDirection="column">
        {(() => {
          // Calculate cost based on actual token usage
          // Claude Sonnet 4.5: $3/MTok input, $15/MTok output
          const inputCost = (cumulativeInputTokens / 1_000_000) * 3;
          const outputCost = (cumulativeOutputTokens / 1_000_000) * 15;
          const totalCost = inputCost + outputCost;
          const totalTokens = cumulativeInputTokens + cumulativeOutputTokens;

          return (
            <Box>
              <Text dimColor>
                Model: <Text color="cyan">{formatModelDisplay(currentProvider?.name || 'unknown', currentModel)}</Text>
                {' | '}
                Tokens: <Text color="green">{totalTokens.toLocaleString()}</Text>
                {' '}(<Text color="blue">{cumulativeInputTokens.toLocaleString()}</Text> in / <Text color="magenta">{cumulativeOutputTokens.toLocaleString()}</Text> out)
                {' | '}
                Cost: <Text color="yellow">${totalCost.toFixed(4)}</Text>
              </Text>
            </Box>
          );
        })()}
      </Box>

      {/* Command preview */}
      {input.startsWith('/') && !isMultilineMode && commandHandlerRef.current && (
        <Box marginTop={1} borderStyle="round" borderColor="yellow" padding={1}>
          <Box flexDirection="column">
            <Text bold color="yellow">
              Matching Commands:
            </Text>
            {(() => {
              const inputLower = input.slice(1).toLowerCase();
              const commands = commandHandlerRef.current.getCommands();
              const matching = commands.filter(
                (cmd) =>
                  cmd.name.toLowerCase().startsWith(inputLower) ||
                  cmd.aliases?.some((alias) => alias.toLowerCase().startsWith(inputLower))
              );

              if (matching.length === 0) {
                return <Text dimColor>  No matching commands</Text>;
              }

              return matching.slice(0, 5).map((cmd) => (
                <Text key={cmd.name}>
                  <Text color="cyan">  /{cmd.name}</Text>
                  {cmd.aliases && cmd.aliases.length > 0 && (
                    <Text dimColor> (/{cmd.aliases.join(', /')})</Text>
                  )}
                  <Text dimColor> - {cmd.description}</Text>
                </Text>
              ));
            })()}
          </Box>
        </Box>
      )}

      {/* Notification queue */}
      {notifications.length > 0 && (
        <Box marginTop={1} flexDirection="column">
          {notifications.map((notification) => (
            <Box key={notification.id} marginBottom={1}>
              <Text
                color={
                  notification.type === 'error' ? 'red' : notification.type === 'success' ? 'green' : 'yellow'
                }
              >
                {notification.type === 'error' ? '❌' : notification.type === 'success' ? '✅' : 'ℹ️'}{' '}
                {notification.message}
              </Text>
            </Box>
          ))}
        </Box>
      )}

      {/* Search mode indicator */}
      {isSearchMode && (
        <Box marginTop={1} borderStyle="round" borderColor="cyan" padding={1}>
          <Text color="cyan">
            🔍 Reverse Search: {searchQuery}
            {searchResults.length > 0 && ` (${searchIndex + 1}/${searchResults.length})`}
          </Text>
        </Box>
      )}

      {/* Shortcuts hint or full help */}
      {showShortcuts ? (
        <Box marginTop={1} flexDirection="column">
          <Text dimColor>
            <Text color="cyan">Enter</Text> to send, <Text color="cyan">Shift+Enter</Text> for new line{' '}
            {isMultilineMode && <Text color="yellow">(multi-line mode)</Text>}
          </Text>
          <Text dimColor>
            <Text color="cyan">↑/↓</Text> history, <Text color="cyan">Ctrl+R</Text> search,{' '}
            <Text color="cyan">Tab</Text> autocomplete, <Text color="cyan">Ctrl+L</Text> clear
          </Text>
          <Text dimColor>
            <Text color="cyan">Ctrl+K</Text> kill line, <Text color="cyan">Ctrl+W</Text> kill word,{' '}
            <Text color="cyan">Ctrl+Y</Text> yank, <Text color="cyan">Ctrl+Z</Text> undo
          </Text>
          <Text dimColor>
            <Text color="cyan">Esc Esc</Text> exit (double-tap), Type <Text color="yellow">/help</Text> for commands
          </Text>
          <Text dimColor>
            <Text color="cyan">?</Text> to hide shortcuts, <Text color="cyan">!</Text> for tool mode
          </Text>
        </Box>
      ) : (
        <Box marginTop={1}>
          <Text dimColor>
            <Text color="cyan">?</Text> for shortcuts
          </Text>
        </Box>
      )}
    </Box>
  );
};
