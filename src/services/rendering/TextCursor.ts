/**
 * Text Cursor Management
 *
 * Handles cursor positioning, text editing, and navigation across multiple lines.
 * Based on Claude Code's Z3 class (source/cli.mjs lines 85188-85579).
 */

import stringWidth from 'string-width';
import { TextMeasurement } from './TextMeasurement.js';

const graphemeSegmenter = new Intl.Segmenter(undefined, {
  granularity: 'grapheme',
});

/**
 * Text cursor class with multiline support
 */
export class TextCursor {
  measuredText: TextMeasurement;
  selection: number;
  offset: number;

  constructor(measuredText: TextMeasurement, offset: number = 0, selection: number = 0) {
    this.measuredText = measuredText;
    this.selection = selection;
    this.offset = Math.max(0, Math.min(this.text.length, offset));
  }

  /**
   * Create cursor from text
   */
  static fromText(text: string, columns: number, offset: number = 0, selection: number = 0): TextCursor {
    return new TextCursor(new TextMeasurement(text, columns - 1), offset, selection);
  }

  /**
   * Render text with cursor highlighting
   */
  render(cursorChar: string, mask: string | null, invert: (char: string) => string): string {
    const { line: cursorLine, column: cursorColumn } = this.getPosition();

    return this.measuredText
      .getWrappedText()
      .map((lineText, lineIndex, allLines) => {
        let text = lineText;

        // Apply mask to last line if provided
        if (mask && lineIndex === allLines.length - 1) {
          const maskStart = Math.max(0, lineText.length - 6);
          text = mask.repeat(maskStart) + lineText.slice(maskStart);
        }

        // If not cursor line, return trimmed
        if (cursorLine !== lineIndex) {
          return text.trimEnd();
        }

        // On cursor line, insert cursor with highlighting
        const cursorStringIndex = this.measuredText.displayWidthToStringIndex(text, cursorColumn);
        const graphemes = Array.from(graphemeSegmenter.segment(text)).map(({ segment, index }) => ({
          segment,
          index,
        }));

        let beforeCursor = '';
        let atCursor = cursorChar;
        let afterCursor = '';

        for (const { segment, index } of graphemes) {
          const segmentEnd = index + segment.length;

          if (segmentEnd <= cursorStringIndex) {
            beforeCursor += segment;
          } else if ((index < cursorStringIndex && segmentEnd > cursorStringIndex) || index === cursorStringIndex) {
            atCursor = segment;
          } else {
            afterCursor += segment;
          }
        }

        const highlightedCursor = cursorChar ? invert(atCursor) : atCursor;
        return beforeCursor + highlightedCursor + afterCursor.trimEnd();
      })
      .join('\n');
  }

  // Navigation methods

  left(): TextCursor {
    if (this.offset === 0) return this;
    const newOffset = this.measuredText.prevOffset(this.offset);
    return new TextCursor(this.measuredText, newOffset);
  }

  right(): TextCursor {
    if (this.offset >= this.text.length) return this;
    const newOffset = this.measuredText.nextOffset(this.offset);
    return new TextCursor(this.measuredText, Math.min(newOffset, this.text.length));
  }

  up(): TextCursor {
    const { line, column } = this.getPosition();
    if (line === 0) return this;

    const prevLine = this.measuredText.getWrappedText()[line - 1];
    if (!prevLine) return this;

    const prevLineWidth = stringWidth(prevLine);
    if (column > prevLineWidth) {
      const offset = this.getOffset({ line: line - 1, column: prevLineWidth });
      return new TextCursor(this.measuredText, offset, 0);
    }

    const offset = this.getOffset({ line: line - 1, column });
    return new TextCursor(this.measuredText, offset, 0);
  }

  down(): TextCursor {
    const { line, column } = this.getPosition();
    if (line >= this.measuredText.lineCount - 1) return this;

    const nextLine = this.measuredText.getWrappedText()[line + 1];
    if (!nextLine) return this;

    const nextLineWidth = stringWidth(nextLine);
    if (column > nextLineWidth) {
      const offset = this.getOffset({ line: line + 1, column: nextLineWidth });
      return new TextCursor(this.measuredText, offset, 0);
    }

    const offset = this.getOffset({ line: line + 1, column });
    return new TextCursor(this.measuredText, offset, 0);
  }

  startOfLine(): TextCursor {
    const { line } = this.getPosition();
    return new TextCursor(this.measuredText, this.getOffset({ line, column: 0 }), 0);
  }

  endOfLine(): TextCursor {
    const { line } = this.getPosition();
    const lineLength = this.measuredText.getLineLength(line);
    return new TextCursor(this.measuredText, this.getOffset({ line, column: lineLength }), 0);
  }

  // Logical line navigation (treats wrapped lines as one)

  findLogicalLineStart(offset: number = this.offset): number {
    const lastNewline = this.text.lastIndexOf('\n', offset - 1);
    return lastNewline === -1 ? 0 : lastNewline + 1;
  }

  findLogicalLineEnd(offset: number = this.offset): number {
    const nextNewline = this.text.indexOf('\n', offset);
    return nextNewline === -1 ? this.text.length : nextNewline;
  }

  startOfLogicalLine(): TextCursor {
    return new TextCursor(this.measuredText, this.findLogicalLineStart(), 0);
  }

  endOfLogicalLine(): TextCursor {
    return new TextCursor(this.measuredText, this.findLogicalLineEnd(), 0);
  }

  // Word navigation

  nextWord(): TextCursor {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    let cursor: TextCursor = this;
    while (cursor.isOverWordChar() && !cursor.isAtEnd()) {
      cursor = cursor.right();
    }
    while (!cursor.isOverWordChar() && !cursor.isAtEnd()) {
      cursor = cursor.right();
    }
    return cursor;
  }

  prevWord(): TextCursor {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    let cursor: TextCursor = this;
    if (!cursor.left().isOverWordChar()) {
      cursor = cursor.left();
    }
    while (!cursor.isOverWordChar() && !cursor.isAtStart()) {
      cursor = cursor.left();
    }
    if (cursor.isOverWordChar()) {
      while (cursor.left().isOverWordChar() && !cursor.isAtStart()) {
        cursor = cursor.left();
      }
    }
    return cursor;
  }

  // Text modification

  modifyText(endCursor: TextCursor, replacement: string = ''): TextCursor {
    const start = this.offset;
    const end = endCursor.offset;
    const newText = this.text.slice(0, start) + replacement + this.text.slice(end);
    return TextCursor.fromText(newText, this.columns, start + replacement.normalize('NFC').length);
  }

  insert(text: string): TextCursor {
    return this.modifyText(this, text);
  }

  del(): TextCursor {
    if (this.isAtEnd()) return this;
    return this.modifyText(this.right());
  }

  backspace(): TextCursor {
    if (this.isAtStart()) return this;
    return this.left().modifyText(this);
  }

  deleteToLineStart(): TextCursor {
    return this.startOfLine().modifyText(this);
  }

  deleteToLineEnd(): TextCursor {
    if (this.text[this.offset] === '\n') {
      return this.modifyText(this.right());
    }
    return this.modifyText(this.endOfLine());
  }

  deleteToLogicalLineEnd(): TextCursor {
    if (this.text[this.offset] === '\n') {
      return this.modifyText(this.right());
    }
    return this.modifyText(this.endOfLogicalLine());
  }

  deleteWordBefore(): TextCursor {
    if (this.isAtStart()) return this;
    return this.prevWord().modifyText(this);
  }

  deleteWordAfter(): TextCursor {
    if (this.isAtEnd()) return this;
    return this.modifyText(this.nextWord());
  }

  // Helper methods

  isOverWordChar(): boolean {
    const char = this.text[this.offset] ?? '';
    return /\w/.test(char);
  }

  isOverWhitespace(): boolean {
    const char = this.text[this.offset] ?? '';
    return /\s/.test(char);
  }

  equals(other: TextCursor): boolean {
    return this.offset === other.offset && this.measuredText === other.measuredText;
  }

  isAtStart(): boolean {
    return this.offset === 0;
  }

  isAtEnd(): boolean {
    return this.offset >= this.text.length;
  }

  // Getters

  get text(): string {
    return this.measuredText.text;
  }

  get columns(): number {
    return this.measuredText.columns + 1;
  }

  getPosition(): { line: number; column: number } {
    return this.measuredText.getPositionFromOffset(this.offset);
  }

  getOffset(position: { line: number; column: number }): number {
    return this.measuredText.getOffsetFromPosition(position);
  }
}
