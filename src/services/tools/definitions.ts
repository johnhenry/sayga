/**
 * Tool definitions for Claude Code
 * These match the tools available in the original Claude Code CLI
 */

import type { Anthropic } from '@anthropic-ai/sdk';

export const toolDefinitions: Record<string, Anthropic.Tool> = {
  Read: {
    name: 'Read',
    description:
      'Reads a file from the local filesystem. You can access any file directly by using this tool. The file_path parameter must be an absolute path. By default, it reads up to 2000 lines starting from the beginning of the file.',
    input_schema: {
      type: 'object',
      properties: {
        file_path: {
          type: 'string',
          description: 'The absolute path to the file to read',
        },
        offset: {
          type: 'number',
          description: 'The line number to start reading from. Only provide if the file is too large to read at once',
        },
        limit: {
          type: 'number',
          description: 'The number of lines to read. Only provide if the file is too large to read at once.',
        },
      },
      required: ['file_path'],
    },
  },

  Write: {
    name: 'Write',
    description:
      'Writes a file to the local filesystem. This tool will overwrite the existing file if there is one at the provided path. The file_path parameter must be an absolute path, not relative.',
    input_schema: {
      type: 'object',
      properties: {
        file_path: {
          type: 'string',
          description: 'The absolute path to the file to write (must be absolute, not relative)',
        },
        content: {
          type: 'string',
          description: 'The content to write to the file',
        },
      },
      required: ['file_path', 'content'],
    },
  },

  Edit: {
    name: 'Edit',
    description:
      'Performs exact string replacements in files. You must use your Read tool at least once in the conversation before editing. The edit will FAIL if old_string is not unique in the file. Either provide a larger string with more surrounding context to make it unique or use replace_all to change every instance.',
    input_schema: {
      type: 'object',
      properties: {
        file_path: {
          type: 'string',
          description: 'The absolute path to the file to modify',
        },
        old_string: {
          type: 'string',
          description: 'The text to replace',
        },
        new_string: {
          type: 'string',
          description: 'The text to replace it with (must be different from old_string)',
        },
        replace_all: {
          type: 'boolean',
          description: 'Replace all occurrences of old_string (default false)',
          default: false,
        },
      },
      required: ['file_path', 'old_string', 'new_string'],
    },
  },

  Glob: {
    name: 'Glob',
    description:
      'Fast file pattern matching tool. Supports glob patterns like "**/*.js" or "src/**/*.ts". Returns matching file paths sorted by modification time. Use this tool when you need to find files by name patterns.',
    input_schema: {
      type: 'object',
      properties: {
        pattern: {
          type: 'string',
          description: 'The glob pattern to match files against',
        },
        path: {
          type: 'string',
          description:
            'The directory to search in. If not specified, the current working directory will be used.',
        },
      },
      required: ['pattern'],
    },
  },

  Grep: {
    name: 'Grep',
    description:
      'A powerful search tool built on ripgrep. Supports full regex syntax. Filter files with glob parameter or type parameter. Output modes: "content" shows matching lines, "files_with_matches" shows only file paths (default), "count" shows match counts.',
    input_schema: {
      type: 'object',
      properties: {
        pattern: {
          type: 'string',
          description: 'The regular expression pattern to search for in file contents',
        },
        path: {
          type: 'string',
          description: 'File or directory to search in. Defaults to current working directory.',
        },
        glob: {
          type: 'string',
          description: 'Glob pattern to filter files (e.g. "*.js", "*.{ts,tsx}")',
        },
        type: {
          type: 'string',
          description: 'File type to search (e.g. js, py, rust, go, java). More efficient than glob.',
        },
        output_mode: {
          type: 'string',
          enum: ['content', 'files_with_matches', 'count'],
          description:
            'Output mode: "content" shows matching lines, "files_with_matches" shows file paths, "count" shows match counts. Defaults to "files_with_matches".',
          default: 'files_with_matches',
        },
        case_insensitive: {
          type: 'boolean',
          description: 'Case insensitive search',
          default: false,
        },
        line_numbers: {
          type: 'boolean',
          description: 'Show line numbers in output (only for content mode)',
          default: false,
        },
        context_before: {
          type: 'number',
          description: 'Number of lines to show before each match (only for content mode)',
        },
        context_after: {
          type: 'number',
          description: 'Number of lines to show after each match (only for content mode)',
        },
      },
      required: ['pattern'],
    },
  },

  Bash: {
    name: 'Bash',
    description:
      'Executes a bash command in a persistent shell session with optional timeout. IMPORTANT: This tool is for terminal operations like git, npm, docker, etc. DO NOT use it for file operations - use the specialized tools (Read, Write, Edit, Glob, Grep) instead. Always quote file paths that contain spaces.',
    input_schema: {
      type: 'object',
      properties: {
        command: {
          type: 'string',
          description: 'The command to execute',
        },
        description: {
          type: 'string',
          description: 'Clear, concise description of what this command does in 5-10 words',
        },
        timeout: {
          type: 'number',
          description:
            'Optional timeout in milliseconds (max 600000ms / 10 minutes). If not specified, commands will timeout after 120000ms (2 minutes).',
          default: 120000,
        },
      },
      required: ['command'],
    },
  },

  WebFetch: {
    name: 'WebFetch',
    description:
      'Fetches content from a specified URL and converts HTML to markdown format. Takes a URL and optional prompt as input. Returns the processed content. Use this tool when you need to retrieve and analyze web content. The URL must be a fully-formed valid URL.',
    input_schema: {
      type: 'object',
      properties: {
        url: {
          type: 'string',
          description: 'The URL to fetch content from (must be a valid, fully-formed URL)',
        },
        prompt: {
          type: 'string',
          description: 'Optional prompt describing what information to extract from the page',
        },
      },
      required: ['url'],
    },
  },

  WebSearch: {
    name: 'WebSearch',
    description:
      'Allows Claude to search the web and use the results to inform responses. Provides up-to-date information for current events and recent data. Returns search result information formatted as search result blocks. Use this tool for accessing information beyond Claude\'s knowledge cutoff.',
    input_schema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'The search query to use',
        },
        allowed_domains: {
          type: 'array',
          items: { type: 'string' },
          description: 'Only include search results from these domains (optional)',
        },
        blocked_domains: {
          type: 'array',
          items: { type: 'string' },
          description: 'Never include search results from these domains (optional)',
        },
      },
      required: ['query'],
    },
  },

  Task: {
    name: 'Task',
    description:
      'Launch a new agent to handle complex, multi-step tasks autonomously. The agent has access to all tools and can work independently. Use this when a task requires multiple steps or specialized focus. The agent will return its final result as a single message.',
    input_schema: {
      type: 'object',
      properties: {
        description: {
          type: 'string',
          description: 'A short (3-5 word) description of the task',
        },
        prompt: {
          type: 'string',
          description: 'The detailed task for the agent to perform autonomously',
        },
        subagent_type: {
          type: 'string',
          description: 'The type of specialized agent to use (e.g., "general-purpose", "code-search", "research")',
          default: 'general-purpose',
        },
      },
      required: ['description', 'prompt', 'subagent_type'],
    },
  },
};
