/**
 * Code syntax highlighting for terminal output
 */

import hljs from 'highlight.js';

// ANSI color codes for terminal
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',

  // Foreground colors
  black: '\x1b[30m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',

  // Bright foreground colors
  brightBlack: '\x1b[90m',
  brightRed: '\x1b[91m',
  brightGreen: '\x1b[92m',
  brightYellow: '\x1b[93m',
  brightBlue: '\x1b[94m',
  brightMagenta: '\x1b[95m',
  brightCyan: '\x1b[96m',
  brightWhite: '\x1b[97m',
};

// Map highlight.js classes to ANSI colors
const classToColor: Record<string, string> = {
  'hljs-keyword': colors.magenta,
  'hljs-built_in': colors.cyan,
  'hljs-type': colors.brightCyan,
  'hljs-literal': colors.brightBlue,
  'hljs-number': colors.brightBlue,
  'hljs-operator': colors.brightWhite,
  'hljs-punctuation': colors.white,
  'hljs-property': colors.cyan,
  'hljs-regexp': colors.red,
  'hljs-string': colors.green,
  'hljs-char.escape': colors.brightGreen,
  'hljs-subst': colors.white,
  'hljs-symbol': colors.brightMagenta,
  'hljs-variable': colors.brightWhite,
  'hljs-template-variable': colors.brightWhite,
  'hljs-link': colors.cyan,
  'hljs-selector-attr': colors.cyan,
  'hljs-selector-pseudo': colors.cyan,
  'hljs-comment': colors.brightBlack,
  'hljs-doctag': colors.brightBlack,
  'hljs-meta': colors.yellow,
  'hljs-meta-keyword': colors.yellow,
  'hljs-meta-string': colors.brightGreen,
  'hljs-section': colors.brightYellow,
  'hljs-tag': colors.magenta,
  'hljs-name': colors.brightMagenta,
  'hljs-builtin-name': colors.cyan,
  'hljs-attr': colors.cyan,
  'hljs-attribute': colors.brightCyan,
  'hljs-title': colors.brightYellow,
  'hljs-title.class': colors.brightYellow,
  'hljs-title.class.inherited': colors.brightYellow,
  'hljs-title.function': colors.brightYellow,
  'hljs-params': colors.white,
  'hljs-deletion': colors.red,
  'hljs-addition': colors.green,
  'hljs-emphasis': colors.dim,
  'hljs-strong': colors.bright,
};

/**
 * Parse highlighted HTML and convert to ANSI colored text
 */
function htmlToAnsi(html: string): string {
  let result = '';
  let currentColor = '';

  // Simple HTML parser for highlight.js output
  const spanRegex = /<span class="([^"]+)">([^<]*)<\/span>/g;
  let lastIndex = 0;
  let match;

  while ((match = spanRegex.exec(html)) !== null) {
    // Add text before this span
    result += html.substring(lastIndex, match.index);

    const className = match[1]!;
    const content = match[2]!;

    // Apply color for this class
    const color = classToColor[className] || colors.white;
    result += color + content + colors.reset;

    lastIndex = match.index + match[0].length;
  }

  // Add remaining text
  result += html.substring(lastIndex);

  // Decode HTML entities
  result = result
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");

  return result;
}

/**
 * Highlight code with language detection
 */
export function highlightCode(code: string, language?: string): string {
  try {
    let highlighted: hljs.HighlightResult;

    if (language) {
      // Use specific language
      highlighted = hljs.highlight(code, { language, ignoreIllegals: true });
    } else {
      // Auto-detect language
      highlighted = hljs.highlightAuto(code);
    }

    return htmlToAnsi(highlighted.value);
  } catch (error) {
    // If highlighting fails, return plain text
    return code;
  }
}

/**
 * Process markdown-style code blocks in text
 */
export function highlightCodeBlocks(text: string): string {
  // Match ```language\ncode\n``` blocks
  const codeBlockRegex = /```(\w+)?\n([\s\S]*?)```/g;

  return text.replace(codeBlockRegex, (match, language, code) => {
    const highlighted = highlightCode(code, language);
    const lang = language ? ` (${language})` : '';

    return `${colors.dim}───[ Code${lang} ]───${colors.reset}\n${highlighted}\n${colors.dim}${'─'.repeat(40)}${colors.reset}`;
  });
}

/**
 * Highlight inline code (backtick-enclosed)
 */
export function highlightInlineCode(text: string): string {
  // Match `code` blocks
  const inlineCodeRegex = /`([^`]+)`/g;

  return text.replace(inlineCodeRegex, (match, code) => {
    return `${colors.cyan}${code}${colors.reset}`;
  });
}

/**
 * Process all code highlighting in text
 */
export function processHighlighting(text: string): string {
  // First process code blocks
  let result = highlightCodeBlocks(text);

  // Then process inline code (but not inside code blocks)
  const parts = result.split(/```[\s\S]*?```/);
  const codeBlocks = result.match(/```[\s\S]*?```/g) || [];

  // Highlight inline code in text parts
  for (let i = 0; i < parts.length; i++) {
    parts[i] = highlightInlineCode(parts[i]!);
  }

  // Reassemble with code blocks
  result = '';
  for (let i = 0; i < parts.length; i++) {
    result += parts[i];
    if (i < codeBlocks.length) {
      result += codeBlocks[i];
    }
  }

  return result;
}

/**
 * Get list of supported languages
 */
export function getSupportedLanguages(): string[] {
  return hljs.listLanguages().sort();
}
