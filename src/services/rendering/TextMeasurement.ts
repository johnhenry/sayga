/**
 * Text Measurement and Wrapping
 *
 * Handles text wrapping, grapheme segmentation, and display width calculations.
 * Based on Claude Code's FwA class (source/cli.mjs lines 85598-85835).
 */

import stringWidth from 'string-width';
import wrapAnsi from 'wrap-ansi';

// Grapheme segmenter for Unicode support
const graphemeSegmenter = new Intl.Segmenter(undefined, {
  granularity: 'grapheme',
});

/**
 * Wrapped line data
 */
export class WrappedLine {
  text: string;
  startOffset: number;
  isPrecededByNewline: boolean;
  endsWithNewline: boolean;

  constructor(
    text: string,
    startOffset: number,
    isPrecededByNewline: boolean,
    endsWithNewline: boolean = false
  ) {
    this.text = text;
    this.startOffset = startOffset;
    this.isPrecededByNewline = isPrecededByNewline;
    this.endsWithNewline = endsWithNewline;
  }
}

/**
 * Text measurement and wrapping class
 */
export class TextMeasurement {
  columns: number;
  text: string;
  private _wrappedLines: WrappedLine[] | null = null;
  private navigationCache: Map<string, number> = new Map();
  private graphemeBoundaries: number[] | null = null;

  constructor(text: string, columns: number) {
    this.columns = columns;
    this.text = text.normalize('NFC');
  }

  get wrappedLines(): WrappedLine[] {
    if (!this._wrappedLines) {
      this._wrappedLines = this.measureWrappedText();
    }
    return this._wrappedLines;
  }

  /**
   * Get grapheme boundaries for proper Unicode handling
   */
  getGraphemeBoundaries(): number[] {
    if (!this.graphemeBoundaries) {
      this.graphemeBoundaries = [];
      for (const { index } of graphemeSegmenter.segment(this.text)) {
        this.graphemeBoundaries.push(index);
      }
      this.graphemeBoundaries.push(this.text.length);
    }
    return this.graphemeBoundaries;
  }

  /**
   * Binary search for grapheme boundary
   */
  private binarySearchBoundary(boundaries: number[], target: number, forward: boolean): number {
    let low = 0;
    let high = boundaries.length - 1;
    let result = forward ? this.text.length : 0;

    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      const boundary = boundaries[mid];

      if (boundary === undefined) break;

      if (forward) {
        if (boundary > target) {
          result = boundary;
          high = mid - 1;
        } else {
          low = mid + 1;
        }
      } else {
        if (boundary < target) {
          result = boundary;
          low = mid + 1;
        } else {
          high = mid - 1;
        }
      }
    }

    return result;
  }

  /**
   * Convert string index to display width
   */
  stringIndexToDisplayWidth(text: string, index: number): number {
    if (index <= 0) return 0;
    if (index >= text.length) return stringWidth(text);
    return stringWidth(text.substring(0, index));
  }

  /**
   * Convert display width to string index
   */
  displayWidthToStringIndex(text: string, displayWidth: number): number {
    if (displayWidth <= 0) return 0;
    if (!text) return 0;

    if (text === this.text) {
      return this.offsetAtDisplayWidth(displayWidth);
    }

    let width = 0;
    let index = 0;

    for (const { segment, index: segmentIndex } of graphemeSegmenter.segment(text)) {
      const segmentWidth = stringWidth(segment);
      if (width + segmentWidth > displayWidth) break;
      width += segmentWidth;
      index = segmentIndex + segment.length;
    }

    return index;
  }

  /**
   * Get offset at specific display width
   */
  offsetAtDisplayWidth(displayWidth: number): number {
    if (displayWidth <= 0) return 0;

    let currentWidth = 0;
    const boundaries = this.getGraphemeBoundaries();

    for (let i = 0; i < boundaries.length - 1; i++) {
      const start = boundaries[i]!;
      const end = boundaries[i + 1]!;
      const segment = this.text.substring(start, end);
      const segmentWidth = stringWidth(segment);

      if (currentWidth + segmentWidth > displayWidth) {
        return start;
      }
      currentWidth += segmentWidth;
    }

    return this.text.length;
  }

  /**
   * Measure and wrap text into lines
   */
  private measureWrappedText(): WrappedLine[] {
    const wrapped = wrapAnsi(this.text, this.columns, {
      hard: true,
      trim: false,
    });

    const lines: WrappedLine[] = [];
    let searchFrom = 0;
    let lastNewlineIndex = -1;
    const wrappedLines = wrapped.split('\n');

    for (let i = 0; i < wrappedLines.length; i++) {
      const lineText = wrappedLines[i]!;
      const isPrecededByNewline = (offset: number) =>
        i === 0 || (offset > 0 && this.text[offset - 1] === '\n');

      if (lineText.length === 0) {
        // Empty line - find next newline
        lastNewlineIndex = this.text.indexOf('\n', lastNewlineIndex + 1);
        if (lastNewlineIndex !== -1) {
          lines.push(new WrappedLine(lineText, lastNewlineIndex, isPrecededByNewline(lastNewlineIndex), true));
        } else {
          lines.push(new WrappedLine(lineText, this.text.length, isPrecededByNewline(this.text.length), false));
        }
      } else {
        // Find line in text
        const offset = this.text.indexOf(lineText, searchFrom);
        if (offset === -1) {
          throw new Error('Failed to find wrapped line in text');
        }

        searchFrom = offset + lineText.length;
        const endOffset = offset + lineText.length;
        const endsWithNewline = endOffset < this.text.length && this.text[endOffset] === '\n';

        if (endsWithNewline) {
          lastNewlineIndex = endOffset;
        }

        lines.push(new WrappedLine(lineText, offset, isPrecededByNewline(offset), endsWithNewline));
      }
    }

    return lines;
  }

  /**
   * Get wrapped text as string array
   */
  getWrappedText(): string[] {
    return this.wrappedLines.map((line) =>
      line.isPrecededByNewline ? line.text : line.text.trimStart()
    );
  }

  /**
   * Get wrapped line objects
   */
  getWrappedLines(): WrappedLine[] {
    return this.wrappedLines;
  }

  /**
   * Get line by index
   */
  getLine(lineIndex: number): WrappedLine {
    const lines = this.wrappedLines;
    const index = Math.max(0, Math.min(lineIndex, lines.length - 1));
    return lines[index]!;
  }

  /**
   * Convert position (line, column) to offset
   */
  getOffsetFromPosition({ line, column }: { line: number; column: number }): number {
    const lineData = this.getLine(line);

    if (lineData.text.length === 0 && lineData.endsWithNewline) {
      return lineData.startOffset;
    }

    const trimStart = lineData.isPrecededByNewline ? 0 : lineData.text.length - lineData.text.trimStart().length;
    const adjustedColumn = column + trimStart;
    const stringIndex = this.displayWidthToStringIndex(lineData.text, adjustedColumn);
    const offset = lineData.startOffset + stringIndex;
    const endOffset = lineData.startOffset + lineData.text.length;
    let maxOffset = endOffset;

    const lineWidth = stringWidth(lineData.text);
    if (lineData.endsWithNewline && column > lineWidth) {
      maxOffset = endOffset + 1;
    }

    return Math.min(offset, maxOffset);
  }

  /**
   * Get line length (display width)
   */
  getLineLength(lineIndex: number): number {
    const line = this.getLine(lineIndex);
    return stringWidth(line.text);
  }

  /**
   * Convert offset to position (line, column)
   */
  getPositionFromOffset(offset: number): { line: number; column: number } {
    const lines = this.wrappedLines;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]!;
      const nextLine = lines[i + 1];

      if (offset >= line.startOffset && (!nextLine || offset < nextLine.startOffset)) {
        let column: number;
        const indexInLine = offset - line.startOffset;

        if (line.isPrecededByNewline) {
          column = this.stringIndexToDisplayWidth(line.text, indexInLine);
        } else {
          const trimStart = line.text.length - line.text.trimStart().length;
          if (indexInLine < trimStart) {
            column = 0;
          } else {
            const trimmedText = line.text.trimStart();
            const indexInTrimmed = indexInLine - trimStart;
            column = this.stringIndexToDisplayWidth(trimmedText, indexInTrimmed);
          }
        }

        return {
          line: i,
          column: Math.max(0, column),
        };
      }
    }

    // Fallback: last line
    const lastLineIndex = lines.length - 1;
    const lastLine = lines[lastLineIndex]!;
    return {
      line: lastLineIndex,
      column: stringWidth(lastLine.text),
    };
  }

  /**
   * Get line count
   */
  get lineCount(): number {
    return this.wrappedLines.length;
  }

  /**
   * Cache navigation operations for performance
   */
  private withCache<T>(key: string, fn: () => T): T {
    const cached = this.navigationCache.get(key);
    if (cached !== undefined) {
      return cached as T;
    }
    const result = fn();
    this.navigationCache.set(key, result as number);
    return result;
  }

  /**
   * Get next grapheme boundary
   */
  nextOffset(offset: number): number {
    return this.withCache(`next:${offset}`, () => {
      const boundaries = this.getGraphemeBoundaries();
      return this.binarySearchBoundary(boundaries, offset, true);
    });
  }

  /**
   * Get previous grapheme boundary
   */
  prevOffset(offset: number): number {
    if (offset <= 0) return 0;

    return this.withCache(`prev:${offset}`, () => {
      const boundaries = this.getGraphemeBoundaries();
      return this.binarySearchBoundary(boundaries, offset, false);
    });
  }
}
