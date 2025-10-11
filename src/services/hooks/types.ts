/**
 * Hook types and interfaces for Claude Code extensibility
 */

/**
 * Hook types supported by the system
 */
export type HookType =
  | 'PreToolUse'
  | 'PostToolUse'
  | 'UserPromptSubmit'
  | 'Notification'
  | 'Stop'
  | 'SubagentStop'
  | 'SessionStart'
  | 'SessionEnd';

/**
 * Hook matcher pattern
 */
export interface HookMatcher {
  toolName?: string | string[];       // Tool name(s) to match (for tool hooks)
  pattern?: string;                    // Glob pattern to match
  regex?: string;                      // Regular expression to match
  messageType?: string;                // Message type to match
  [key: string]: any;                  // Additional matcher properties
}

/**
 * Hook command to execute
 */
export interface HookCommand {
  command: string;                     // Shell command to execute
  args?: string[];                     // Command arguments
  env?: Record<string, string>;        // Environment variables
  cwd?: string;                        // Working directory
  timeout?: number;                    // Timeout in milliseconds
  captureOutput?: boolean;             // Capture stdout/stderr
}

/**
 * Hook decision control
 */
export type HookDecision =
  | 'continue'      // Continue with the action
  | 'block'         // Block the action
  | 'modify'        // Modify the action
  | 'skip';         // Skip this hook

/**
 * Hook execution result
 */
export interface HookResult {
  decision: HookDecision;
  modified?: any;                      // Modified data (for 'modify' decision)
  message?: string;                    // Message to display to user
  error?: string;                      // Error message if hook failed
  output?: string;                     // Command output (if captured)
  exitCode?: number;                   // Command exit code
}

/**
 * Hook definition
 */
export interface Hook {
  name: string;                        // Hook name/identifier
  type: HookType;                      // Hook type
  enabled: boolean;                    // Whether hook is enabled
  matcher?: HookMatcher;               // Matcher to determine when to run
  command?: HookCommand;               // Command to execute
  script?: string;                     // Inline script (alternative to command)
  priority?: number;                   // Execution priority (lower = earlier)
  description?: string;                // Human-readable description
  tags?: string[];                     // Tags for organization
  metadata?: Record<string, any>;      // Additional metadata
}

/**
 * Hook context passed to hooks during execution
 */
export interface HookContext {
  hookType: HookType;
  toolName?: string;                   // For tool hooks
  toolInput?: any;                     // For PreToolUse
  toolOutput?: any;                    // For PostToolUse
  toolError?: Error;                   // For PostToolUse (if error occurred)
  userPrompt?: string;                 // For UserPromptSubmit
  notification?: {                     // For Notification hooks
    level: 'info' | 'warning' | 'error';
    message: string;
  };
  sessionId?: string;                  // Current session ID
  workingDirectory?: string;           // Current working directory
  timestamp: number;                   // Timestamp when hook was triggered
  [key: string]: any;                  // Additional context data
}

/**
 * Hook configuration
 */
export interface HookConfig {
  hooksDirectory?: string;             // Directory containing hook files
  enabledByDefault?: boolean;          // Whether hooks are enabled by default
  maxExecutionTime?: number;           // Max execution time per hook
  allowParallel?: boolean;             // Allow parallel hook execution
  stopOnError?: boolean;               // Stop on first hook error
}

/**
 * Hook storage format
 */
export interface HookStorage {
  version: string;
  hooks: Hook[];
  config: HookConfig;
  lastModified: number;
}
