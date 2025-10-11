/**
 * Output Style Manager - Format output in different styles
 */

export type OutputStyle = 'default' | 'compact' | 'verbose' | 'json' | 'markdown' | 'minimal';

export interface StyleOptions {
  colors?: boolean;
  timestamps?: boolean;
  lineNumbers?: boolean;
  wrapWidth?: number;
}

export interface FormattedOutput {
  content: string;
  metadata?: Record<string, any>;
}

export class OutputStyleManager {
  private currentStyle: OutputStyle = 'default';
  private options: StyleOptions = {
    colors: true,
    timestamps: false,
    lineNumbers: false,
    wrapWidth: 80,
  };

  constructor(style?: OutputStyle, options?: StyleOptions) {
    if (style) {
      this.currentStyle = style;
    }
    if (options) {
      this.options = { ...this.options, ...options };
    }
  }

  /**
   * Set output style
   */
  setStyle(style: OutputStyle): void {
    this.currentStyle = style;
  }

  /**
   * Get current style
   */
  getStyle(): OutputStyle {
    return this.currentStyle;
  }

  /**
   * Set style options
   */
  setOptions(options: Partial<StyleOptions>): void {
    this.options = { ...this.options, ...options };
  }

  /**
   * Format message based on current style
   */
  format(content: string, metadata?: Record<string, any>): FormattedOutput {
    switch (this.currentStyle) {
      case 'compact':
        return this.formatCompact(content, metadata);
      case 'verbose':
        return this.formatVerbose(content, metadata);
      case 'json':
        return this.formatJSON(content, metadata);
      case 'markdown':
        return this.formatMarkdown(content, metadata);
      case 'minimal':
        return this.formatMinimal(content, metadata);
      case 'default':
      default:
        return this.formatDefault(content, metadata);
    }
  }

  /**
   * Default style - balanced formatting
   */
  private formatDefault(content: string, metadata?: Record<string, any>): FormattedOutput {
    let output = '';

    // Add timestamp if enabled
    if (this.options.timestamps && metadata?.timestamp) {
      output += `[${new Date(metadata.timestamp).toLocaleTimeString()}] `;
    }

    // Add role indicator if available
    if (metadata?.role) {
      const roleIndicator = metadata.role === 'user' ? '>' : metadata.role === 'assistant' ? '<' : '•';
      output += `${roleIndicator} `;
    }

    output += content;

    return { content: output, metadata };
  }

  /**
   * Compact style - minimal whitespace
   */
  private formatCompact(content: string, metadata?: Record<string, any>): FormattedOutput {
    // Remove extra whitespace
    const compact = content
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .join(' ');

    return { content: compact, metadata };
  }

  /**
   * Verbose style - maximum information
   */
  private formatVerbose(content: string, metadata?: Record<string, any>): FormattedOutput {
    let output = '';

    // Add metadata header
    if (metadata) {
      output += '=== Message Metadata ===\n';
      for (const [key, value] of Object.entries(metadata)) {
        output += `${key}: ${JSON.stringify(value)}\n`;
      }
      output += '========================\n\n';
    }

    // Add line numbers if enabled
    if (this.options.lineNumbers) {
      const lines = content.split('\n');
      const numbered = lines.map((line, i) => `${String(i + 1).padStart(4, ' ')} | ${line}`).join('\n');
      output += numbered;
    } else {
      output += content;
    }

    return { content: output, metadata };
  }

  /**
   * JSON style - machine-readable
   */
  private formatJSON(content: string, metadata?: Record<string, any>): FormattedOutput {
    const json = {
      content,
      metadata,
      timestamp: Date.now(),
      style: 'json',
    };

    return { content: JSON.stringify(json, null, 2), metadata };
  }

  /**
   * Markdown style - markdown formatting
   */
  private formatMarkdown(content: string, metadata?: Record<string, any>): FormattedOutput {
    let output = '';

    // Add role as header
    if (metadata?.role) {
      const roleTitle = metadata.role.charAt(0).toUpperCase() + metadata.role.slice(1);
      output += `### ${roleTitle}\n\n`;
    }

    // Add timestamp as blockquote
    if (this.options.timestamps && metadata?.timestamp) {
      output += `> ${new Date(metadata.timestamp).toLocaleString()}\n\n`;
    }

    output += content;

    return { content: output, metadata };
  }

  /**
   * Minimal style - content only
   */
  private formatMinimal(content: string, metadata?: Record<string, any>): FormattedOutput {
    return { content, metadata };
  }

  /**
   * Format code block
   */
  formatCode(code: string, language?: string): string {
    if (this.currentStyle === 'json') {
      return JSON.stringify({ type: 'code', language, code }, null, 2);
    }

    if (this.currentStyle === 'markdown') {
      return `\`\`\`${language || ''}\n${code}\n\`\`\``;
    }

    // Default: just add indentation
    return code
      .split('\n')
      .map((line) => '  ' + line)
      .join('\n');
  }

  /**
   * Format error message
   */
  formatError(error: Error): FormattedOutput {
    if (this.currentStyle === 'json') {
      return {
        content: JSON.stringify(
          {
            type: 'error',
            message: error.message,
            stack: error.stack,
            name: error.name,
          },
          null,
          2
        ),
      };
    }

    if (this.currentStyle === 'markdown') {
      return {
        content: `### ❌ Error\n\n**${error.name}**: ${error.message}\n\n\`\`\`\n${error.stack}\n\`\`\``,
      };
    }

    if (this.currentStyle === 'verbose') {
      return {
        content: `Error: ${error.name}\nMessage: ${error.message}\n\nStack Trace:\n${error.stack}`,
      };
    }

    // Default/compact/minimal
    return {
      content: `❌ ${error.name}: ${error.message}`,
    };
  }

  /**
   * Format list
   */
  formatList(items: string[], ordered = false): string {
    if (this.currentStyle === 'json') {
      return JSON.stringify({ type: 'list', ordered, items }, null, 2);
    }

    if (this.currentStyle === 'markdown') {
      return items.map((item, i) => (ordered ? `${i + 1}. ${item}` : `- ${item}`)).join('\n');
    }

    if (this.currentStyle === 'compact') {
      return items.join(', ');
    }

    // Default/verbose/minimal
    return items.map((item, i) => (ordered ? `${i + 1}. ${item}` : `• ${item}`)).join('\n');
  }

  /**
   * Format table
   */
  formatTable(headers: string[], rows: string[][]): string {
    if (this.currentStyle === 'json') {
      return JSON.stringify({ type: 'table', headers, rows }, null, 2);
    }

    if (this.currentStyle === 'markdown') {
      const headerRow = '| ' + headers.join(' | ') + ' |';
      const separator = '| ' + headers.map(() => '---').join(' | ') + ' |';
      const dataRows = rows.map((row) => '| ' + row.join(' | ') + ' |');

      return [headerRow, separator, ...dataRows].join('\n');
    }

    if (this.currentStyle === 'compact') {
      return rows.map((row) => row.join(', ')).join('; ');
    }

    // Default/verbose/minimal - simple ASCII table
    const colWidths = headers.map((h, i) => {
      const cellWidths = [h.length, ...rows.map((r) => r[i].length)];
      return Math.max(...cellWidths);
    });

    const formatRow = (cells: string[]) => {
      return cells.map((cell, i) => cell.padEnd(colWidths[i])).join(' | ');
    };

    const headerRow = formatRow(headers);
    const separator = colWidths.map((w) => '-'.repeat(w)).join('-+-');
    const dataRows = rows.map(formatRow);

    return [headerRow, separator, ...dataRows].join('\n');
  }
}
