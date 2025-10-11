/**
 * /paste command - Paste content from clipboard
 * Supports text and images
 */

import type { SlashCommand, CommandContext, CommandResult } from '../types.js';
import { ClipboardManager } from '../../clipboard/ClipboardManager.js';

const clipboardManager = new ClipboardManager();

export const pasteCommand: SlashCommand = {
  name: 'paste',
  description: 'Paste content from clipboard',
  usage: '/paste [text|image|auto]',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    const mode = args[0]?.toLowerCase() || 'auto';

    try {
      if (mode === 'image' || (mode === 'auto' && (await clipboardManager.hasImage()))) {
        // Try to paste image
        const image = await clipboardManager.getImage();

        if (!image) {
          if (mode === 'image') {
            return {
              success: false,
              error: 'No image found in clipboard',
            };
          }
          // Fall through to text mode
        } else {
          context.addMessage({
            role: 'system',
            content: `📋 Image pasted from clipboard (${image.mediaType}, ${Math.round(image.base64.length / 1024)} KB)\n\nYou can now reference this image in your next message.`,
          });

          // Store image in context (if supported)
          if (typeof (context as any).addImage === 'function') {
            (context as any).addImage(image);
          }

          return { success: true, clearInput: true };
        }
      }

      // Paste text
      const text = await clipboardManager.getText();

      if (!text) {
        return {
          success: false,
          error: 'No text content found in clipboard',
        };
      }

      // Display pasted content
      const preview = text.length > 500 ? text.substring(0, 500) + '...' : text;
      const lines = text.split('\n').length;

      let message = `📋 **Pasted from clipboard** (${text.length.toLocaleString()} characters, ${lines} lines)\n\n`;

      // Check if it's code
      if (text.includes('\n') && /^[\s\t]*[a-z]+\s+\w+\s*[({]/.test(text)) {
        message += '```\n' + preview + '\n```\n\n';
      } else {
        message += preview + '\n\n';
      }

      message += `The content has been added to your input. You can edit it before sending.`;

      context.addMessage({
        role: 'system',
        content: message,
      });

      // Return the text to be inserted in the input
      return {
        success: true,
        clearInput: false,
        insertText: text, // Special field for UI to insert text
      };
    } catch (error) {
      return {
        success: false,
        error: `Failed to paste: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  },
};
