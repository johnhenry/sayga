/**
 * Permission Prompt Component
 * Interactive UI for requesting tool execution permissions
 */

import { useState } from 'react';
import type { FC } from 'react';
import { Box, Text, useInput } from 'ink';
import type { PermissionContext } from '../services/permissions/types.js';

export interface PermissionPromptProps {
  context: PermissionContext;
  onChoice: (choice: 'allow' | 'deny', remember: boolean, permanent: boolean) => void;
}

export const PermissionPrompt: FC<PermissionPromptProps> = ({ context, onChoice }) => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [rememberChoice, setRememberChoice] = useState(false);

  const options = [
    { key: 'y', label: 'Allow once', value: 'allow' as const, remember: false, permanent: false },
    { key: 'a', label: 'Allow and remember for session', value: 'allow' as const, remember: true, permanent: false },
    { key: 'A', label: 'Always allow (permanent rule)', value: 'allow' as const, remember: false, permanent: true },
    { key: 'n', label: 'Deny once', value: 'deny' as const, remember: false, permanent: false },
    { key: 'd', label: 'Deny and remember for session', value: 'deny' as const, remember: true, permanent: false },
    { key: 'D', label: 'Always deny (permanent rule)', value: 'deny' as const, remember: false, permanent: true },
  ];

  useInput((input, key) => {
    // Arrow navigation
    if (key.upArrow) {
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : options.length - 1));
      return;
    }
    if (key.downArrow) {
      setSelectedIndex((prev) => (prev < options.length - 1 ? prev + 1 : 0));
      return;
    }

    // Enter to select current option
    if (key.return) {
      const selected = options[selectedIndex];
      onChoice(selected.value, selected.remember, selected.permanent);
      return;
    }

    // Direct key selection
    const option = options.find((opt) => opt.key === input);
    if (option) {
      onChoice(option.value, option.remember, option.permanent);
    }
  });

  // Format tool input for display
  const formatInput = (input: Record<string, any>): string => {
    const parts: string[] = [];

    if (input.file_path) {
      parts.push(`File: ${input.file_path}`);
    }
    if (input.command) {
      parts.push(`Command: ${input.command}`);
    }
    if (input.pattern) {
      parts.push(`Pattern: ${input.pattern}`);
    }
    if (input.old_string && input.new_string) {
      parts.push(`Replace: "${input.old_string}" → "${input.new_string}"`);
    }

    return parts.length > 0 ? parts.join(', ') : JSON.stringify(input);
  };

  return (
    <Box flexDirection="column" borderStyle="round" borderColor="yellow" padding={1}>
      <Box marginBottom={1}>
        <Text bold color="yellow">
          ⚠️  Permission Required
        </Text>
      </Box>

      <Box flexDirection="column" marginBottom={1}>
        <Text>
          <Text bold>Tool:</Text> {context.tool}
        </Text>
        <Text>
          <Text bold>Action:</Text> {formatInput(context.input)}
        </Text>
        <Text dimColor>
          <Text bold>Directory:</Text> {context.cwd}
        </Text>
      </Box>

      <Box flexDirection="column" marginBottom={1}>
        <Text bold>Choose an option:</Text>
        {options.map((option, index) => (
          <Box key={option.key} marginLeft={2}>
            <Text color={index === selectedIndex ? 'cyan' : undefined}>
              {index === selectedIndex ? '❯ ' : '  '}
              <Text bold>[{option.key}]</Text> {option.label}
            </Text>
          </Box>
        ))}
      </Box>

      <Box>
        <Text dimColor>
          Use ↑↓ arrows to navigate, Enter to confirm, or press the key directly
        </Text>
      </Box>
    </Box>
  );
};
