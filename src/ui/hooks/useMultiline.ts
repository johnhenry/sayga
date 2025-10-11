/**
 * Multi-line input hook
 * Handles Shift+Enter for newlines and Enter for submit
 */

import { useState } from 'react';

export interface MultilineOptions {
  onSubmit: (text: string) => void;
  maxLines?: number;
}

export function useMultiline(options: MultilineOptions) {
  const { onSubmit, maxLines = 50 } = options;

  const [lines, setLines] = useState<string[]>(['']);
  const [currentLine, setCurrentLine] = useState<number>(0);
  const [isMultiline, setIsMultiline] = useState<boolean>(false);

  /**
   * Get complete input text
   */
  const getText = (): string => {
    return lines.join('\n');
  };

  /**
   * Set complete input text
   */
  const setText = (text: string) => {
    if (!text) {
      setLines(['']);
      setCurrentLine(0);
      setIsMultiline(false);
      return;
    }

    const newLines = text.split('\n');
    setLines(newLines);
    setCurrentLine(newLines.length - 1);
    setIsMultiline(newLines.length > 1);
  };

  /**
   * Handle character input
   */
  const handleInput = (char: string) => {
    const newLines = [...lines];
    newLines[currentLine] = (newLines[currentLine] || '') + char;
    setLines(newLines);
  };

  /**
   * Handle backspace
   */
  const handleBackspace = () => {
    const newLines = [...lines];
    const currentText = newLines[currentLine] || '';

    if (currentText.length > 0) {
      // Remove last character from current line
      newLines[currentLine] = currentText.slice(0, -1);
      setLines(newLines);
    } else if (currentLine > 0) {
      // Merge with previous line
      const previousLine = newLines[currentLine - 1] || '';
      newLines.splice(currentLine, 1);
      newLines[currentLine - 1] = previousLine;
      setLines(newLines);
      setCurrentLine(currentLine - 1);

      if (newLines.length === 1) {
        setIsMultiline(false);
      }
    }
  };

  /**
   * Handle new line (Shift+Enter)
   */
  const handleNewLine = () => {
    if (lines.length >= maxLines) {
      return; // Max lines reached
    }

    const newLines = [...lines];
    newLines.splice(currentLine + 1, 0, '');
    setLines(newLines);
    setCurrentLine(currentLine + 1);
    setIsMultiline(true);
  };

  /**
   * Handle submit (Enter without Shift)
   */
  const handleSubmit = () => {
    const text = getText().trim();
    if (text) {
      onSubmit(text);
      clear();
    }
  };

  /**
   * Clear input
   */
  const clear = () => {
    setLines(['']);
    setCurrentLine(0);
    setIsMultiline(false);
  };

  /**
   * Move cursor up
   */
  const moveCursorUp = () => {
    if (currentLine > 0) {
      setCurrentLine(currentLine - 1);
    }
  };

  /**
   * Move cursor down
   */
  const moveCursorDown = () => {
    if (currentLine < lines.length - 1) {
      setCurrentLine(currentLine + 1);
    }
  };

  return {
    lines,
    currentLine,
    isMultiline,
    getText,
    setText,
    handleInput,
    handleBackspace,
    handleNewLine,
    handleSubmit,
    clear,
    moveCursorUp,
    moveCursorDown,
    lineCount: lines.length,
  };
}
