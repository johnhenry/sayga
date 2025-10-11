/**
 * Input component for chat interface with Emacs-style key bindings
 * Uses TextCursor for proper multiline support
 */

import { useState, useRef, useEffect } from 'react';
import type { FC } from 'react';
import { Box, Text, useInput, useStdout } from 'ink';
import { PasteDetector } from '../services/clipboard/ClipboardManager.js';
import { TextCursor } from '../services/rendering/TextCursor.js';

interface InputProps {
  onSubmit: (text: string) => void;
  disabled?: boolean;
  placeholder?: string;
  multiline?: boolean;
}

export const Input: FC<InputProps> = ({
  onSubmit,
  disabled = false,
  placeholder = 'Type your message...',
  multiline = true,
}) => {
  const { stdout } = useStdout();
  const columns = stdout?.columns || 80;

  const [textCursor, setTextCursor] = useState<TextCursor>(() =>
    TextCursor.fromText('', columns)
  );
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const pasteDetector = useRef(new PasteDetector());

  const value = textCursor.text;
  const cursor = textCursor.offset;

  // Update cursor when columns change
  useEffect(() => {
    setTextCursor(TextCursor.fromText(value, columns, cursor));
  }, [columns]);

  // Movement operations using TextCursor
  const startOfLine = () => setTextCursor(textCursor.startOfLine());
  const endOfLine = () => setTextCursor(textCursor.endOfLine());
  const left = () => setTextCursor(textCursor.left());
  const right = () => setTextCursor(textCursor.right());
  const up = () => setTextCursor(textCursor.up());
  const down = () => setTextCursor(textCursor.down());

  // Word movement using TextCursor
  const nextWord = () => setTextCursor(textCursor.nextWord());
  const prevWord = () => setTextCursor(textCursor.prevWord());

  // Deletion operations using TextCursor
  const backspace = () => setTextCursor(textCursor.backspace());
  const deleteChar = () => setTextCursor(textCursor.del());
  const deleteToLineEnd = () => setTextCursor(textCursor.deleteToLineEnd());
  const deleteToLineStart = () => setTextCursor(textCursor.deleteToLineStart());
  const deleteWordBefore = () => setTextCursor(textCursor.deleteWordBefore());
  const deleteWordAfter = () => setTextCursor(textCursor.deleteWordAfter());

  // History operations
  const previousInHistory = () => {
    if (history.length === 0) return;

    const newIndex = Math.min(historyIndex + 1, history.length - 1);
    if (newIndex >= 0 && newIndex < history.length) {
      setHistoryIndex(newIndex);
      const historyValue = history[history.length - 1 - newIndex]!;
      setTextCursor(TextCursor.fromText(historyValue, columns, historyValue.length));
    }
  };

  const nextInHistory = () => {
    if (historyIndex <= 0) {
      setHistoryIndex(-1);
      setTextCursor(TextCursor.fromText('', columns, 0));
      return;
    }

    const newIndex = historyIndex - 1;
    setHistoryIndex(newIndex);

    if (newIndex >= 0) {
      const historyValue = history[history.length - 1 - newIndex]!;
      setTextCursor(TextCursor.fromText(historyValue, columns, historyValue.length));
    } else {
      setTextCursor(TextCursor.fromText('', columns, 0));
    }
  };

  // Submit handler
  const handleSubmit = () => {
    if (value.trim()) {
      // Add to history
      setHistory([...history, value]);
      setHistoryIndex(-1);

      onSubmit(value.trim());
      setTextCursor(TextCursor.fromText('', columns, 0));
    }
  };

  // Clear line
  const clearLine = () => {
    setTextCursor(TextCursor.fromText('', columns, 0));
  };

  useInput(
    (input, key) => {
      if (disabled) return;

      // Process paste detection
      const pasteResult = pasteDetector.current.processInput(input);
      const cleanInput = pasteResult.cleanInput;

      // Handle paste start/end
      if (pasteResult.pasteStarted || pasteResult.pasteEnded) {
        // Just clean the escape sequences, continue processing
        return;
      }

      // Ctrl key combinations
      if (key.ctrl) {
        switch (input.toLowerCase()) {
          case 'a':
            startOfLine();
            return;
          case 'b':
            left();
            return;
          case 'c':
            process.exit(0);
            return;
          case 'd':
            if (value.length === 0) {
              process.exit(0);
            } else {
              deleteChar();
            }
            return;
          case 'e':
            endOfLine();
            return;
          case 'f':
            right();
            return;
          case 'h':
            backspace();
            return;
          case 'k':
            deleteToLineEnd();
            return;
          case 'l':
            clearLine();
            return;
          case 'n':
            nextInHistory();
            return;
          case 'p':
            previousInHistory();
            return;
          case 'u':
            deleteToLineStart();
            return;
          case 'w':
            deleteWordBefore();
            return;
        }
      }

      // Meta/Alt key combinations
      if (key.meta) {
        // Alt+Enter: add newline in multiline mode
        if (key.return && multiline) {
          setTextCursor(textCursor.insert('\n'));
          return;
        }

        switch (input.toLowerCase()) {
          case 'b':
            prevWord();
            return;
          case 'f':
            nextWord();
            return;
          case 'd':
            deleteWordAfter();
            return;
        }
      }

      // Return key handling
      if (key.return) {
        // Backslash + Enter: remove backslash and add newline
        if (multiline && cursor > 0 && value[cursor - 1] === '\\') {
          setTextCursor(textCursor.backspace().insert('\n'));
          return;
        }

        // Plain Enter: submit
        handleSubmit();
        return;
      }

      // Backspace/Delete
      if (key.backspace || key.delete) {
        backspace();
        return;
      }

      // Left/Right arrows
      if (key.leftArrow) {
        left();
        return;
      }

      if (key.rightArrow) {
        right();
        return;
      }

      // Up/Down arrows
      if (key.upArrow) {
        if (multiline) {
          const { line } = textCursor.getPosition();
          if (line > 0) {
            // Move cursor up one line
            up();
          } else {
            // At top line, use history
            previousInHistory();
          }
        } else {
          previousInHistory();
        }
        return;
      }

      if (key.downArrow) {
        if (multiline) {
          const { line } = textCursor.getPosition();
          const lineCount = textCursor.measuredText.lineCount;
          if (line < lineCount - 1) {
            // Move cursor down one line
            down();
          } else {
            // At bottom line, use history
            nextInHistory();
          }
        } else {
          nextInHistory();
        }
        return;
      }

      // Regular character input
      if (!key.escape && !key.ctrl && !key.meta && cleanInput) {
        // Convert \r (from Shift+Enter) to \n
        const processedInput = cleanInput.replace(/\r/g, '\n');

        // Insert at cursor position using TextCursor
        setTextCursor(textCursor.insert(processedInput));
      }
    },
    { isActive: !disabled }
  );

  // Render using TextCursor
  const invert = (char: string) => `\x1b[7m${char}\x1b[27m`;
  const renderedText = textCursor.render(' ', null, invert);
  const lines = value ? renderedText.split('\n') : [];

  return (
    <Box flexDirection="column" marginTop={1}>
      <Box flexDirection="column">
        {!value && (
          <Box>
            <Text bold color="blue">
              {'> '}
            </Text>
            <Text dimColor>{placeholder}</Text>
          </Box>
        )}
        {value &&
          lines.map((line, index) => (
            <Box key={index} flexDirection="row">
              {index === 0 && (
                <Text bold color="blue">
                  {'> '}
                </Text>
              )}
              {index > 0 && (
                <Text bold color="blue">
                  {'  '}
                </Text>
              )}
              <Text>{line}</Text>
            </Box>
          ))}
      </Box>
      <Box marginTop={1}>
        <Text dimColor>
          {multiline ? (
            <>
              <Text color="cyan">Enter</Text> to send •{' '}
              <Text color="magenta">Shift+Enter</Text> or{' '}
              <Text color="magenta">\+Enter</Text> for newline •{' '}
              <Text color="yellow">Ctrl-C</Text> to exit
            </>
          ) : (
            <>
              <Text color="cyan">Enter</Text> to send •{' '}
              <Text color="yellow">Ctrl-C</Text> to exit •{' '}
              <Text color="green">Ctrl-K</Text> to clear
            </>
          )}
        </Text>
      </Box>
    </Box>
  );
};
