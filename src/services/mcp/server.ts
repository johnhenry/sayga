/**
 * MCP Server implementation
 * Provides a stdio-based MCP server for tool execution
 */

import { createInterface } from 'node:readline';
import { stdin, stdout } from 'node:process';
import {
  JSONRPCRequest,
  JSONRPCResponse,
  JSONRPCNotification,
  InitializeParams,
  InitializeResult,
  CallToolParams,
  createSuccessResponse,
  createErrorResponse,
  parseMessage,
  isRequest,
  ErrorCode,
} from './protocol.js';
import { tools, executeTool } from './tools.js';

export class MCPServer {
  private initialized = false;
  private serverInfo = {
    name: 'sayga',
    version: '1.0.0',
  };

  /**
   * Start the MCP server on stdio
   */
  start(): void {
    console.error('[MCP Server] Starting on stdio...');

    const rl = createInterface({
      input: stdin,
      output: process.stdout,
      terminal: false,
    });

    rl.on('line', async (line: string) => {
      try {
        const message = parseMessage(line);

        if (!message) {
          console.error('[MCP Server] Failed to parse message:', line);
          return;
        }

        if (isRequest(message)) {
          const response = await this.handleRequest(message);
          this.sendResponse(response);
        } else {
          await this.handleNotification(message);
        }
      } catch (error) {
        console.error('[MCP Server] Error processing message:', error);
      }
    });

    rl.on('close', () => {
      console.error('[MCP Server] Connection closed');
      process.exit(0);
    });

    console.error('[MCP Server] Ready and listening for requests');
  }

  /**
   * Handle a JSON-RPC request
   */
  private async handleRequest(request: JSONRPCRequest): Promise<JSONRPCResponse> {
    console.error(`[MCP Server] Handling request: ${request.method}`);

    try {
      switch (request.method) {
        case 'initialize':
          return this.handleInitialize(request);

        case 'tools/list':
          return this.handleToolsList(request);

        case 'tools/call':
          return await this.handleToolCall(request);

        case 'ping':
          return createSuccessResponse(request.id, { status: 'ok' });

        default:
          return createErrorResponse(
            request.id,
            ErrorCode.MethodNotFound,
            `Method not found: ${request.method}`
          );
      }
    } catch (error) {
      return createErrorResponse(
        request.id,
        ErrorCode.InternalError,
        error instanceof Error ? error.message : String(error)
      );
    }
  }

  /**
   * Handle a JSON-RPC notification (no response expected)
   */
  private async handleNotification(notification: JSONRPCNotification): Promise<void> {
    console.error(`[MCP Server] Received notification: ${notification.method}`);

    switch (notification.method) {
      case 'notifications/initialized':
        console.error('[MCP Server] Client initialized');
        break;

      case 'notifications/cancelled':
        console.error('[MCP Server] Request cancelled');
        break;

      default:
        console.error(`[MCP Server] Unknown notification: ${notification.method}`);
    }
  }

  /**
   * Handle initialize request
   */
  private handleInitialize(request: JSONRPCRequest): JSONRPCResponse {
    const params = request.params as InitializeParams;

    console.error(`[MCP Server] Initializing with client: ${params.clientInfo.name} ${params.clientInfo.version}`);

    const result: InitializeResult = {
      protocolVersion: '2024-11-05',
      capabilities: {
        tools: {
          listChanged: false,
        },
      },
      serverInfo: this.serverInfo,
    };

    this.initialized = true;

    return createSuccessResponse(request.id, result);
  }

  /**
   * Handle tools/list request
   */
  private handleToolsList(request: JSONRPCRequest): JSONRPCResponse {
    if (!this.initialized) {
      return createErrorResponse(
        request.id,
        ErrorCode.InvalidRequest,
        'Server not initialized'
      );
    }

    console.error(`[MCP Server] Listing ${tools.length} tools`);

    return createSuccessResponse(request.id, { tools });
  }

  /**
   * Handle tools/call request
   */
  private async handleToolCall(request: JSONRPCRequest): Promise<JSONRPCResponse> {
    if (!this.initialized) {
      return createErrorResponse(
        request.id,
        ErrorCode.InvalidRequest,
        'Server not initialized'
      );
    }

    const params = request.params as CallToolParams;

    console.error(`[MCP Server] Calling tool: ${params.name}`);

    try {
      const result = await executeTool(params);
      return createSuccessResponse(request.id, result);
    } catch (error) {
      return createErrorResponse(
        request.id,
        ErrorCode.InternalError,
        error instanceof Error ? error.message : String(error)
      );
    }
  }

  /**
   * Send a response to stdout
   */
  private sendResponse(response: JSONRPCResponse): void {
    const message = JSON.stringify(response);
    stdout.write(message + '\n');
    console.error(`[MCP Server] Sent response for request ${response.id}`);
  }
}
