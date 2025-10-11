/**
 * /copy command - Advanced clipboard operations
 * Copy messages, conversation, or specific content to clipboard
 */

import type { SlashCommand, CommandContext, CommandResult } from '../types.js';
import { ClipboardManager } from '../../clipboard/ClipboardManager.js';
import { exec } from 'node:child_process';
import { promisify } from 'node:util';

const execAsync = promisify(exec);
const clipboardManager = new ClipboardManager();

async function copyToClipboard(content: string): Promise<void> {
  const platform = process.platform;

  if (platform === 'darwin') {
    await execAsync(`printf '%s' ${JSON.stringify(content)} | pbcopy`);
  } else if (platform === 'linux') {
    try {
      await execAsync(`printf '%s' ${JSON.stringify(content)} | xclip -selection clipboard`);
    } catch {
      await execAsync(`printf '%s' ${JSON.stringify(content)} | xsel --clipboard`);
    }
  } else if (platform === 'win32') {
    // For Windows, use a temporary approach
    await execAsync(`echo ${JSON.stringify(content)} | clip`);
  } else {
    throw new Error('Clipboard not supported on this platform');
  }
}

export const copyCommand: SlashCommand = {
  name: 'copy',
  description: 'Copy message or conversation to clipboard',
  usage: '/copy [last|<number>|range <start>-<end>|all|code]',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    const action = args[0]?.toLowerCase() || 'last';

    try {
      let contentToCopy = '';
      let description = '';

      if (action === 'last' || args.length === 0) {
        // Copy last assistant message
        const lastAssistant = [...context.messages]
          .reverse()
          .find((msg) => msg.role === 'assistant');

        if (!lastAssistant) {
          return {
            success: false,
            error: 'No assistant response to copy',
          };
        }

        contentToCopy = lastAssistant.content;
        description = 'last assistant response';
      } else if (!isNaN(parseInt(action, 10))) {
        // Copy specific message by number
        const messageNum = parseInt(action, 10);

        if (messageNum < 1 || messageNum > context.messages.length) {
          return {
            success: false,
            error: `Message ${messageNum} not found. Total messages: ${context.messages.length}`,
          };
        }

        const targetMessage = context.messages[messageNum - 1];
        contentToCopy = targetMessage.content;
        description = `message #${messageNum}`;
      } else if (action === 'range') {
        // Copy range of messages
        if (args.length < 2) {
          return {
            success: false,
            error: 'Usage: /copy range <start>-<end>',
          };
        }

        const range = args[1].split('-');
        if (range.length !== 2) {
          return {
            success: false,
            error: 'Invalid range format. Use: /copy range <start>-<end>',
          };
        }

        const start = parseInt(range[0], 10);
        const end = parseInt(range[1], 10);

        if (isNaN(start) || isNaN(end) || start < 1 || end > context.messages.length || start > end) {
          return {
            success: false,
            error: `Invalid range: ${args[1]}. Total messages: ${context.messages.length}`,
          };
        }

        const messages = context.messages.slice(start - 1, end);
        contentToCopy = messages
          .map((msg, i) => {
            const num = start + i;
            const role = msg.role.charAt(0).toUpperCase() + msg.role.slice(1);
            return `[${num}] ${role}:\n${msg.content}`;
          })
          .join('\n\n---\n\n');

        description = `messages ${start}-${end}`;
      } else if (action === 'all') {
        // Copy entire conversation
        contentToCopy = context.messages
          .map((msg, i) => {
            const num = i + 1;
            const role = msg.role.charAt(0).toUpperCase() + msg.role.slice(1);
            return `[${num}] ${role}:\n${msg.content}`;
          })
          .join('\n\n---\n\n');

        description = `entire conversation (${context.messages.length} messages)`;
      } else if (action === 'code') {
        // Copy all code blocks from last assistant message
        const lastAssistant = [...context.messages]
          .reverse()
          .find((msg) => msg.role === 'assistant');

        if (!lastAssistant) {
          return {
            success: false,
            error: 'No assistant response found',
          };
        }

        // Extract code blocks (both ``` and ` format)
        const codeBlockRegex = /```(?:\w+)?\n([\s\S]*?)```/g;
        const inlineCodeRegex = /`([^`]+)`/g;

        const codeBlocks = [];
        let match;

        while ((match = codeBlockRegex.exec(lastAssistant.content)) !== null) {
          codeBlocks.push(match[1].trim());
        }

        if (codeBlocks.length === 0) {
          // No code blocks, try inline code
          while ((match = inlineCodeRegex.exec(lastAssistant.content)) !== null) {
            codeBlocks.push(match[1]);
          }
        }

        if (codeBlocks.length === 0) {
          return {
            success: false,
            error: 'No code blocks found in last response',
          };
        }

        contentToCopy = codeBlocks.join('\n\n');
        description = `${codeBlocks.length} code block${codeBlocks.length > 1 ? 's' : ''}`;
      } else {
        return {
          success: false,
          error: `Unknown action: ${action}\n\nUsage: /copy [last|<number>|range <start>-<end>|all|code]`,
        };
      }

      // Copy to clipboard
      await copyToClipboard(contentToCopy);

      context.addMessage({
        role: 'system',
        content: `✅ Copied ${description} to clipboard (${contentToCopy.length.toLocaleString()} characters)`,
      });

      return { success: true, clearInput: true };
    } catch (error) {
      return {
        success: false,
        error: `Failed to copy: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  },
};
