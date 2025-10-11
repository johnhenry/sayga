/**
 * FileErrorHandler - Specialized error handling for file operations
 */

import { promises as fs } from 'node:fs';
import { errorHandler } from './ErrorHandler.js';
import type { SaygaError } from './types.js';
import { ErrorType } from './types.js';

export class FileErrorHandler {
  /**
   * Read file with retry logic
   */
  async readFile(path: string, encoding: BufferEncoding = 'utf-8'): Promise<string> {
    return errorHandler.executeWithRetry(
      async () => {
        try {
          return await fs.readFile(path, encoding);
        } catch (error: any) {
          // Enhance error with file path context
          if (error.code) {
            const message = this.enhanceFileErrorMessage(error, path, 'read');
            throw new Error(message);
          }
          throw error;
        }
      },
      `file-read-${path}`
    );
  }

  /**
   * Write file with retry logic
   */
  async writeFile(
    path: string,
    content: string,
    encoding: BufferEncoding = 'utf-8'
  ): Promise<void> {
    return errorHandler.executeWithRetry(
      async () => {
        try {
          await fs.writeFile(path, content, encoding);
        } catch (error: any) {
          // Enhance error with file path context
          if (error.code) {
            const message = this.enhanceFileErrorMessage(error, path, 'write');
            throw new Error(message);
          }
          throw error;
        }
      },
      `file-write-${path}`
    );
  }

  /**
   * Read directory with retry logic
   */
  async readdir(path: string): Promise<string[]> {
    return errorHandler.executeWithRetry(
      async () => {
        try {
          return await fs.readdir(path);
        } catch (error: any) {
          if (error.code) {
            const message = this.enhanceFileErrorMessage(error, path, 'list');
            throw new Error(message);
          }
          throw error;
        }
      },
      `dir-read-${path}`
    );
  }

  /**
   * Get file stats with retry logic
   */
  async stat(path: string): Promise<any> {
    return errorHandler.executeWithRetry(
      async () => {
        try {
          return await fs.stat(path);
        } catch (error: any) {
          if (error.code) {
            const message = this.enhanceFileErrorMessage(error, path, 'stat');
            throw new Error(message);
          }
          throw error;
        }
      },
      `file-stat-${path}`
    );
  }

  /**
   * Create directory with retry logic
   */
  async mkdir(path: string, options?: { recursive?: boolean }): Promise<void> {
    return errorHandler.executeWithRetry(
      async () => {
        try {
          await fs.mkdir(path, options);
        } catch (error: any) {
          if (error.code) {
            const message = this.enhanceFileErrorMessage(error, path, 'create directory');
            throw new Error(message);
          }
          throw error;
        }
      },
      `dir-create-${path}`
    );
  }

  /**
   * Check if file exists
   */
  async exists(path: string): Promise<boolean> {
    try {
      await this.stat(path);
      return true;
    } catch (error: any) {
      if (error.code === 'ENOENT') {
        return false;
      }
      throw error;
    }
  }

  /**
   * Enhance file error messages with context
   */
  private enhanceFileErrorMessage(
    error: NodeJS.ErrnoException,
    path: string,
    operation: string
  ): string {
    const code = error.code;

    switch (code) {
      case 'ENOENT':
        return `File not found: ${path}`;

      case 'EACCES':
      case 'EPERM':
        return `Permission denied to ${operation} file: ${path}`;

      case 'EISDIR':
        return `Expected a file but found directory: ${path}`;

      case 'ENOTDIR':
        return `Expected a directory but found file: ${path}`;

      case 'ENOSPC':
        return `No space left on device to ${operation} file: ${path}`;

      case 'EROFS':
        return `Read-only filesystem, cannot ${operation} file: ${path}`;

      case 'EMFILE':
      case 'ENFILE':
        return `Too many open files. Cannot ${operation} file: ${path}`;

      case 'ELOOP':
        return `Too many symbolic links encountered for: ${path}`;

      case 'ENAMETOOLONG':
        return `File path too long: ${path}`;

      default:
        return `Failed to ${operation} file ${path}: ${error.message}`;
    }
  }
}

// Export singleton instance
export const fileErrorHandler = new FileErrorHandler();
