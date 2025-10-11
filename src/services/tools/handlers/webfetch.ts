/**
 * WebFetch tool handler
 * Fetches web content and converts HTML to markdown
 */

import axios from 'axios';
import type { ToolHandler, ToolExecutionContext, ToolResult } from '../types.js';

/**
 * Simple HTML to text converter
 * Strips HTML tags and preserves basic structure
 */
function htmlToMarkdown(html: string): string {
  let text = html;

  // Remove script and style elements
  text = text.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
  text = text.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '');

  // Convert common HTML elements to markdown
  text = text.replace(/<h1[^>]*>(.*?)<\/h1>/gi, '# $1\n\n');
  text = text.replace(/<h2[^>]*>(.*?)<\/h2>/gi, '## $1\n\n');
  text = text.replace(/<h3[^>]*>(.*?)<\/h3>/gi, '### $1\n\n');
  text = text.replace(/<h4[^>]*>(.*?)<\/h4>/gi, '#### $1\n\n');
  text = text.replace(/<h5[^>]*>(.*?)<\/h5>/gi, '##### $1\n\n');
  text = text.replace(/<h6[^>]*>(.*?)<\/h6>/gi, '###### $1\n\n');

  // Convert links
  text = text.replace(/<a\s+(?:[^>]*?\s+)?href="([^"]*)"[^>]*>(.*?)<\/a>/gi, '[$2]($1)');

  // Convert bold and italic
  text = text.replace(/<strong[^>]*>(.*?)<\/strong>/gi, '**$1**');
  text = text.replace(/<b[^>]*>(.*?)<\/b>/gi, '**$1**');
  text = text.replace(/<em[^>]*>(.*?)<\/em>/gi, '*$1*');
  text = text.replace(/<i[^>]*>(.*?)<\/i>/gi, '*$1*');

  // Convert code blocks
  text = text.replace(/<pre[^>]*><code[^>]*>(.*?)<\/code><\/pre>/gis, '```\n$1\n```\n');
  text = text.replace(/<code[^>]*>(.*?)<\/code>/gi, '`$1`');

  // Convert lists
  text = text.replace(/<ul[^>]*>/gi, '\n');
  text = text.replace(/<\/ul>/gi, '\n');
  text = text.replace(/<ol[^>]*>/gi, '\n');
  text = text.replace(/<\/ol>/gi, '\n');
  text = text.replace(/<li[^>]*>(.*?)<\/li>/gi, '- $1\n');

  // Convert paragraphs and line breaks
  text = text.replace(/<p[^>]*>(.*?)<\/p>/gi, '$1\n\n');
  text = text.replace(/<br\s*\/?>/gi, '\n');
  text = text.replace(/<div[^>]*>(.*?)<\/div>/gi, '$1\n');

  // Remove remaining HTML tags
  text = text.replace(/<[^>]+>/g, '');

  // Decode HTML entities
  text = text.replace(/&nbsp;/g, ' ');
  text = text.replace(/&amp;/g, '&');
  text = text.replace(/&lt;/g, '<');
  text = text.replace(/&gt;/g, '>');
  text = text.replace(/&quot;/g, '"');
  text = text.replace(/&#39;/g, "'");
  text = text.replace(/&apos;/g, "'");

  // Clean up whitespace
  text = text.replace(/\n{3,}/g, '\n\n');
  text = text.replace(/[ \t]+/g, ' ');
  text = text.trim();

  return text;
}

/**
 * Validate URL format
 */
function isValidUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const webfetchHandler: ToolHandler = {
  async execute(input: Record<string, any>, context: ToolExecutionContext): Promise<ToolResult> {
    const { url, prompt } = input;

    // Validate URL
    if (!isValidUrl(url)) {
      return {
        success: false,
        error: `Invalid URL: ${url}. URL must start with http:// or https://`,
      };
    }

    try {
      // Fetch the content
      const response = await axios.get(url, {
        timeout: 30000, // 30 second timeout
        maxRedirects: 5,
        headers: {
          'User-Agent': 'Sayga/1.0 (Claude Code CLI)',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
        validateStatus: (status) => status >= 200 && status < 400,
      });

      const contentType = response.headers['content-type'] || '';

      // Check if content is HTML
      let content: string;
      if (contentType.includes('text/html')) {
        content = htmlToMarkdown(response.data);
      } else if (contentType.includes('application/json')) {
        content = '```json\n' + JSON.stringify(response.data, null, 2) + '\n```';
      } else if (typeof response.data === 'string') {
        content = response.data;
      } else {
        content = JSON.stringify(response.data);
      }

      // Add metadata header
      let output = `# Web Content from ${url}\n\n`;
      output += `**Content-Type:** ${contentType}\n`;
      output += `**Status:** ${response.status} ${response.statusText}\n\n`;
      output += '---\n\n';
      output += content;

      // Add prompt context if provided
      if (prompt) {
        output = `**Extraction Prompt:** ${prompt}\n\n` + output;
      }

      // Truncate if too long (max 100KB)
      const maxLength = 100000;
      if (output.length > maxLength) {
        output = output.substring(0, maxLength) + '\n\n... [Content truncated at 100KB]';
      }

      return {
        success: true,
        output,
      };
    } catch (error) {
      if (axios.isAxiosError(error)) {
        if (error.code === 'ENOTFOUND') {
          return {
            success: false,
            error: `Unable to resolve domain: ${url}`,
          };
        }
        if (error.code === 'ETIMEDOUT' || error.code === 'ECONNABORTED') {
          return {
            success: false,
            error: `Request timed out: ${url}`,
          };
        }
        if (error.response) {
          return {
            success: false,
            error: `HTTP ${error.response.status}: ${error.response.statusText} - ${url}`,
          };
        }
      }

      return {
        success: false,
        error: `Failed to fetch ${url}: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  },
};
