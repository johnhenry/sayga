/**
 * Tool manager - registers and executes tools
 */

import type { Anthropic } from '@anthropic-ai/sdk';
import { toolDefinitions } from './definitions.js';
import {
  readHandler,
  writeHandler,
  editHandler,
  globHandler,
  grepHandler,
  bashHandler,
  webfetchHandler,
  websearchHandler,
  taskHandler,
} from './handlers/index.js';
import type { Tool, ToolRegistry, ToolExecutionContext, ToolResult } from './types.js';
import type { MCPClient } from '../mcp/client.js';
import type { Tool as MCPTool } from '@modelcontextprotocol/sdk/types.js';
import { PermissionManager } from '../permissions/PermissionManager.js';
import type { PermissionContext } from '../permissions/types.js';
import { HookManager } from '../hooks/HookManager.js';
import type { HookContext } from '../hooks/types.js';

interface MCPToolEntry {
  client: MCPClient;
  definition: Anthropic.Tool;
}

export type PermissionPromptCallback = (
  context: PermissionContext
) => Promise<{ choice: 'allow' | 'deny'; remember: boolean; permanent: boolean }>;

export class ToolManager {
  private tools: ToolRegistry = {};
  private mcpTools: Map<string, MCPToolEntry> = new Map();
  private permissionManager: PermissionManager;
  private hookManager: HookManager;
  private permissionPromptCallback?: PermissionPromptCallback;

  constructor() {
    // Register all native tools
    this.registerTool('Read', toolDefinitions.Read, readHandler);
    this.registerTool('Write', toolDefinitions.Write, writeHandler);
    this.registerTool('Edit', toolDefinitions.Edit, editHandler);
    this.registerTool('Glob', toolDefinitions.Glob, globHandler);
    this.registerTool('Grep', toolDefinitions.Grep, grepHandler);
    this.registerTool('Bash', toolDefinitions.Bash, bashHandler);
    this.registerTool('WebFetch', toolDefinitions.WebFetch, webfetchHandler);
    this.registerTool('WebSearch', toolDefinitions.WebSearch, websearchHandler);
    this.registerTool('Task', toolDefinitions.Task, taskHandler);

    // Initialize permission manager
    this.permissionManager = new PermissionManager();
    this.permissionManager.loadSettings().catch(console.error);

    // Initialize hook manager
    this.hookManager = new HookManager();
  }

  /**
   * Set callback for permission prompts
   */
  setPermissionPromptCallback(callback: PermissionPromptCallback): void {
    this.permissionPromptCallback = callback;
  }

  /**
   * Get permission manager instance
   */
  getPermissionManager(): PermissionManager {
    return this.permissionManager;
  }

  /**
   * Get hook manager instance
   */
  getHookManager(): HookManager {
    return this.hookManager;
  }

  /**
   * Register a tool
   */
  private registerTool(name: string, definition: Anthropic.Tool, handler: any): void {
    this.tools[name] = {
      name: name as any,
      definition,
      handler,
    };
  }

  /**
   * Load tools from MCP clients
   */
  async loadMCPTools(clients: MCPClient[]): Promise<void> {
    for (const client of clients) {
      const tools = client.getTools();

      for (const tool of tools) {
        // Convert MCP tool schema to Anthropic tool format
        const definition: Anthropic.Tool = {
          name: tool.name,
          description: `[MCP:${client.getName()}] ${tool.description}`,
          input_schema: tool.inputSchema,
        };

        this.mcpTools.set(tool.name, { client, definition });
      }
    }
  }

  /**
   * Get all tool definitions for API calls (native + MCP)
   */
  getToolDefinitions(): Anthropic.Tool[] {
    const nativeTools = Object.values(this.tools).map((tool) => tool.definition);
    const mcpToolDefs = Array.from(this.mcpTools.values()).map((entry) => entry.definition);
    return [...nativeTools, ...mcpToolDefs];
  }

  /**
   * Execute a tool by name (native or MCP)
   */
  async executeTool(
    name: string,
    input: Record<string, any>,
    context: ToolExecutionContext
  ): Promise<ToolResult> {
    // Check permissions first
    const permissionContext: PermissionContext = {
      tool: name,
      input,
      cwd: context.cwd,
    };

    const permissionResult = await this.permissionManager.checkPermission(permissionContext);

    // Handle permission check result
    if (permissionResult.action === 'deny') {
      return {
        success: false,
        error: `Permission denied: ${permissionResult.reason || 'Tool execution not allowed'}`,
      };
    }

    if (permissionResult.action === 'prompt') {
      // Need to prompt user
      if (!this.permissionPromptCallback) {
        return {
          success: false,
          error: 'Permission prompt required but no callback configured',
        };
      }

      try {
        const response = await this.permissionPromptCallback(permissionContext);

        if (response.choice === 'deny') {
          // Record denial if remember is set
          if (response.remember) {
            this.permissionManager.recordChoice(permissionContext, 'deny');
          }
          // Add permanent rule if requested
          if (response.permanent) {
            await this.permissionManager.addRule({
              tool: name,
              action: 'deny',
              reason: 'User denied permission',
            });
          }
          return {
            success: false,
            error: 'Permission denied by user',
          };
        }

        // User allowed - record choice if remember is set
        if (response.remember) {
          this.permissionManager.recordChoice(permissionContext, 'allow');
        }
        // Add permanent rule if requested
        if (response.permanent) {
          await this.permissionManager.addRule({
            tool: name,
            action: 'allow',
            reason: 'User granted permission',
          });
        }
        // Continue to execution
      } catch (error) {
        return {
          success: false,
          error: `Permission prompt failed: ${error instanceof Error ? error.message : String(error)}`,
        };
      }
    }

    // Permission granted (either 'allow' or user approved prompt) - execute tool
    // Execute PreToolUse hooks
    const preHookContext: HookContext = {
      hookType: 'PreToolUse',
      toolName: name,
      toolInput: input,
      workingDirectory: context.cwd,
      timestamp: Date.now(),
    };

    try {
      // Check if any hook blocks the tool use
      const shouldBlock = await this.hookManager.shouldBlock('PreToolUse', preHookContext);
      if (shouldBlock) {
        return {
          success: false,
          error: 'Tool execution blocked by PreToolUse hook',
        };
      }

      // Check if any hook modifies the input
      const modifiedInput = await this.hookManager.getModifiedData('PreToolUse', preHookContext);
      if (modifiedInput) {
        input = modifiedInput;
      }
    } catch (hookError) {
      console.error('PreToolUse hook error:', hookError);
      // Continue execution even if hooks fail
    }

    // Execute the tool
    let toolResult: ToolResult;

    // Check native tools first
    const nativeTool = this.tools[name];
    if (nativeTool) {
      try {
        toolResult = await nativeTool.handler.execute(input, context);
      } catch (error) {
        toolResult = {
          success: false,
          error: `Tool execution failed: ${error instanceof Error ? error.message : String(error)}`,
        };
      }
    } else {
      // Check MCP tools
      const mcpTool = this.mcpTools.get(name);
      if (mcpTool) {
        try {
          const result = await mcpTool.client.callTool(name, input);

          // MCP returns { content: [{ type: 'text', text: '...' }], isError?: boolean }
          const contentText = result.content?.[0]?.text || '';

          // Check if this is an error - either isError flag is set OR content starts with "Error:"
          const isError = result.isError || contentText.startsWith('Error:') || contentText.startsWith('error:');

          if (isError) {
            toolResult = {
              success: false,
              error: contentText || 'Unknown MCP error',
            };
          } else {
            toolResult = {
              success: true,
              output: contentText,
            };
          }
        } catch (error) {
          toolResult = {
            success: false,
            error: `MCP tool execution failed: ${error instanceof Error ? error.message : String(error)}`,
          };
        }
      } else {
        // Tool not found
        toolResult = {
          success: false,
          error: `Unknown tool: ${name}`,
        };
      }
    }

    // Execute PostToolUse hooks
    const postHookContext: HookContext = {
      hookType: 'PostToolUse',
      toolName: name,
      toolInput: input,
      toolOutput: toolResult.output,
      toolError: toolResult.error ? new Error(toolResult.error) : undefined,
      workingDirectory: context.cwd,
      timestamp: Date.now(),
    };

    try {
      // Execute post hooks (they don't block, just notify)
      await this.hookManager.executeHooks('PostToolUse', postHookContext);
    } catch (hookError) {
      console.error('PostToolUse hook error:', hookError);
      // Continue execution even if hooks fail
    }

    return toolResult;
  }

  /**
   * Get tool by name
   */
  getTool(name: string): Tool | undefined {
    return this.tools[name];
  }

  /**
   * Check if tool exists
   */
  hasTool(name: string): boolean {
    return name in this.tools;
  }

  /**
   * Get MCP server name for a tool (if it's an MCP tool)
   */
  getMCPServerName(toolName: string): string | undefined {
    const mcpTool = this.mcpTools.get(toolName);
    return mcpTool?.client.getName();
  }
}
