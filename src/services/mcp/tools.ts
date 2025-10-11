/**
 * MCP Tool definitions and execution handlers
 */

import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile, writeFile, access } from 'node:fs/promises';
import { Tool, CallToolParams, CallToolResult, ToolContent } from './protocol.js';

const execAsync = promisify(exec);

/**
 * Available MCP tools
 */
export const tools: Tool[] = [
  {
    name: 'read_file',
    description: 'Read the contents of a file',
    inputSchema: {
      type: 'object',
      properties: {
        path: {
          type: 'string',
          description: 'Path to the file to read',
        },
      },
      required: ['path'],
    },
  },
  {
    name: 'write_file',
    description: 'Write content to a file',
    inputSchema: {
      type: 'object',
      properties: {
        path: {
          type: 'string',
          description: 'Path to the file to write',
        },
        content: {
          type: 'string',
          description: 'Content to write to the file',
        },
      },
      required: ['path', 'content'],
    },
  },
  {
    name: 'list_directory',
    description: 'List files and directories in a path',
    inputSchema: {
      type: 'object',
      properties: {
        path: {
          type: 'string',
          description: 'Path to the directory to list',
        },
      },
      required: ['path'],
    },
  },
  {
    name: 'execute_command',
    description: 'Execute a shell command',
    inputSchema: {
      type: 'object',
      properties: {
        command: {
          type: 'string',
          description: 'Command to execute',
        },
        cwd: {
          type: 'string',
          description: 'Working directory for the command (optional)',
        },
      },
      required: ['command'],
    },
  },
  {
    name: 'search_files',
    description: 'Search for text patterns in files using grep',
    inputSchema: {
      type: 'object',
      properties: {
        pattern: {
          type: 'string',
          description: 'Pattern to search for',
        },
        path: {
          type: 'string',
          description: 'Path to search in (default: current directory)',
        },
        filePattern: {
          type: 'string',
          description: 'File pattern to filter (e.g., "*.ts")',
        },
      },
      required: ['pattern'],
    },
  },
];

/**
 * Execute a tool call
 */
export async function executeTool(params: CallToolParams): Promise<CallToolResult> {
  const { name, arguments: args } = params;

  try {
    switch (name) {
      case 'read_file':
        return await executeReadFile(args as { path: string });

      case 'write_file':
        return await executeWriteFile(args as { path: string; content: string });

      case 'list_directory':
        return await executeListDirectory(args as { path: string });

      case 'execute_command':
        return await executeCommand(args as { command: string; cwd?: string });

      case 'search_files':
        return await executeSearchFiles(
          args as { pattern: string; path?: string; filePattern?: string }
        );

      default:
        return {
          content: [
            {
              type: 'text',
              text: `Unknown tool: ${name}`,
            },
          ],
          isError: true,
        };
    }
  } catch (error) {
    return {
      content: [
        {
          type: 'text',
          text: `Error executing tool ${name}: ${error instanceof Error ? error.message : String(error)}`,
        },
      ],
      isError: true,
    };
  }
}

/**
 * Read file tool implementation
 */
async function executeReadFile(args: { path: string }): Promise<CallToolResult> {
  try {
    const content = await readFile(args.path, 'utf-8');
    return {
      content: [
        {
          type: 'text',
          text: content,
        },
      ],
    };
  } catch (error) {
    throw new Error(`Failed to read file: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * Write file tool implementation
 */
async function executeWriteFile(args: { path: string; content: string }): Promise<CallToolResult> {
  try {
    await writeFile(args.path, args.content, 'utf-8');
    return {
      content: [
        {
          type: 'text',
          text: `Successfully wrote to ${args.path}`,
        },
      ],
    };
  } catch (error) {
    throw new Error(`Failed to write file: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * List directory tool implementation
 */
async function executeListDirectory(args: { path: string }): Promise<CallToolResult> {
  try {
    const { stdout } = await execAsync(`ls -la "${args.path}"`);
    return {
      content: [
        {
          type: 'text',
          text: stdout,
        },
      ],
    };
  } catch (error) {
    throw new Error(
      `Failed to list directory: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}

/**
 * Execute command tool implementation
 */
async function executeCommand(args: { command: string; cwd?: string }): Promise<CallToolResult> {
  try {
    const options = args.cwd ? { cwd: args.cwd } : {};
    const { stdout, stderr } = await execAsync(args.command, options);

    const output = stdout + (stderr ? `\nSTDERR:\n${stderr}` : '');

    return {
      content: [
        {
          type: 'text',
          text: output,
        },
      ],
    };
  } catch (error) {
    throw new Error(
      `Failed to execute command: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}

/**
 * Search files tool implementation
 */
async function executeSearchFiles(args: {
  pattern: string;
  path?: string;
  filePattern?: string;
}): Promise<CallToolResult> {
  try {
    const searchPath = args.path || '.';
    const fileFilter = args.filePattern ? `--include="${args.filePattern}"` : '';
    const command = `grep -r ${fileFilter} "${args.pattern}" "${searchPath}" 2>/dev/null || true`;

    const { stdout } = await execAsync(command);

    return {
      content: [
        {
          type: 'text',
          text: stdout || 'No matches found',
        },
      ],
    };
  } catch (error) {
    throw new Error(
      `Failed to search files: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}
