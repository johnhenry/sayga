/**
 * Clipboard Manager
 *
 * Cross-platform clipboard and screenshot support.
 * Based on claude-code-architecture.md section 11.
 *
 * Supports:
 * - macOS (AppleScript, osascript)
 * - Linux (xclip, wl-paste)
 * - Windows (PowerShell)
 * - Screenshot detection
 * - Paste detection (bracketed paste mode)
 */

import { execa } from 'execa';
import { platform } from 'node:os';
import { join } from 'node:path';
import fs from 'graceful-fs';

export interface ClipboardImage {
  base64: string;
  mediaType: string;
}

export class ClipboardManager {
  private platform: NodeJS.Platform;
  private screenshotPath: string;

  constructor() {
    this.platform = platform();
    this.screenshotPath = this.getScreenshotPath();
  }

  /**
   * Get screenshot temporary path for current platform
   */
  private getScreenshotPath(): string {
    switch (this.platform) {
      case 'darwin':
      case 'linux':
        return '/tmp/sayga_latest_screenshot.png';
      case 'win32':
        return join(
          process.env.TEMP || 'C:\\Temp',
          'sayga_latest_screenshot.png'
        );
      default:
        return '/tmp/sayga_latest_screenshot.png';
    }
  }

  /**
   * Check if clipboard contains an image
   */
  async hasImage(): Promise<boolean> {
    try {
      const command = this.getCommand('checkImage');
      if (!command) return false;

      const result = await execa('sh', ['-c', command], { reject: false });
      return result.exitCode === 0;
    } catch (error) {
      return false;
    }
  }

  /**
   * Get image from clipboard
   */
  async getImage(): Promise<ClipboardImage | null> {
    try {
      // Save clipboard image to temp file
      const saveCommand = this.getCommand('saveImage');
      if (!saveCommand) return null;

      await execa('sh', ['-c', saveCommand], { reject: false });

      // Read the file
      if (!fs.existsSync(this.screenshotPath)) {
        return null;
      }

      const buffer = fs.readFileSync(this.screenshotPath);
      const base64 = buffer.toString('base64');
      const mediaType = this.detectMediaType(buffer);

      // Clean up
      const deleteCommand = this.getCommand('deleteFile');
      if (deleteCommand) {
        await execa('sh', ['-c', deleteCommand], { reject: false });
      }

      return { base64, mediaType };
    } catch (error) {
      return null;
    }
  }

  /**
   * Get text from clipboard
   */
  async getText(): Promise<string | null> {
    try {
      const command = this.getCommand('getPath');
      if (!command) return null;

      const result = await execa('sh', ['-c', command], { reject: false });
      return result.exitCode === 0 ? result.stdout : null;
    } catch (error) {
      return null;
    }
  }

  /**
   * Detect media type from magic bytes
   */
  private detectMediaType(buffer: Buffer): string {
    if (buffer.length < 4) {
      return 'image/png';
    }

    // PNG: 89 50 4E 47
    if (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    ) {
      return 'image/png';
    }

    // JPEG: FF D8 FF
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
      return 'image/jpeg';
    }

    // GIF: 47 49 46
    if (buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46) {
      return 'image/gif';
    }

    // WebP: 52 49 46 46 ... 57 45 42 50
    if (
      buffer.length >= 12 &&
      buffer[0] === 0x52 &&
      buffer[1] === 0x49 &&
      buffer[2] === 0x46 &&
      buffer[3] === 0x46 &&
      buffer[8] === 0x57 &&
      buffer[9] === 0x45 &&
      buffer[10] === 0x42 &&
      buffer[11] === 0x50
    ) {
      return 'image/webp';
    }

    return 'image/png'; // Default
  }

  /**
   * Get platform-specific command
   */
  private getCommand(
    type: 'checkImage' | 'saveImage' | 'getPath' | 'deleteFile'
  ): string | null {
    const commands = this.getPlatformCommands();
    return commands?.[type] || null;
  }

  /**
   * Get commands for current platform
   */
  private getPlatformCommands(): Record<string, string> | null {
    const path = this.screenshotPath;

    switch (this.platform) {
      case 'darwin':
        return {
          checkImage: "osascript -e 'the clipboard as «class PNGf»'",
          saveImage: `osascript -e 'set png_data to (the clipboard as «class PNGf»)' -e 'set the_file to open for access POSIX file "${path}" with write permission' -e 'write png_data to the_file' -e 'close access the_file'`,
          getPath: "osascript -e 'get POSIX path of (the clipboard as «class furl»)'",
          deleteFile: `rm -f "${path}"`
        };

      case 'linux':
        return {
          checkImage:
            'xclip -selection clipboard -t TARGETS -o | grep -E "image/(png|jpeg|jpg|gif|webp)"',
          saveImage: `xclip -selection clipboard -t image/png -o > "${path}" || wl-paste --type image/png > "${path}"`,
          getPath: 'xclip -selection clipboard -t text/plain -o',
          deleteFile: `rm -f "${path}"`
        };

      case 'win32':
        return {
          checkImage:
            'powershell -NoProfile -Command "(Get-Clipboard -Format Image) -ne $null"',
          saveImage: `powershell -NoProfile -Command "$img = Get-Clipboard -Format Image; $img.Save('${path}')"`,
          getPath: 'powershell -NoProfile -Command "Get-Clipboard"',
          deleteFile: `del /f "${path}"`
        };

      default:
        return null;
    }
  }

  /**
   * Check if path is a macOS screenshot
   */
  static isMacScreenshot(path: string): boolean {
    return /\/TemporaryItems\/.*screencaptureui.*\/Screenshot/i.test(path);
  }
}

/**
 * Paste Detection using terminal bracketed paste mode
 */
export class PasteDetector {
  private isPasting = false;
  private pasteBuffer = '';

  /**
   * Process input for paste detection
   * Returns: { isPasting: boolean, cleanInput: string }
   */
  processInput(input: string): {
    isPasting: boolean;
    cleanInput: string;
    pasteStarted: boolean;
    pasteEnded: boolean;
  } {
    let cleanInput = input;
    let pasteStarted = false;
    let pasteEnded = false;

    // Check for paste start: ESC[200~
    if (input.includes('\x1b[200~')) {
      this.isPasting = true;
      pasteStarted = true;
      // eslint-disable-next-line no-control-regex
      cleanInput = cleanInput.replace(/\x1b\[200~/g, '');
    }

    // Check for paste end: ESC[201~
    if (input.includes('\x1b[201~')) {
      this.isPasting = false;
      pasteEnded = true;
      // eslint-disable-next-line no-control-regex
      cleanInput = cleanInput.replace(/\x1b\[201~/g, '');
    }

    return {
      isPasting: this.isPasting,
      cleanInput,
      pasteStarted,
      pasteEnded
    };
  }

  /**
   * Reset state
   */
  reset(): void {
    this.isPasting = false;
    this.pasteBuffer = '';
  }
}
