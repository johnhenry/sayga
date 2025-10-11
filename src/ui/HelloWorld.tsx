/**
 * Simple Goodbye World component
 */

import { Box, Text } from 'ink';
import type { FC } from 'react';

export const HelloWorld: FC = () => {
  return (
    <Box flexDirection="column" padding={1}>
      <Box marginBottom={1}>
        <Text bold color="cyan">
          Goodbye World!
        </Text>
      </Box>
      <Box>
        <Text>
          Welcome to Sayga - a clean reverse-engineered implementation of Claude Code CLI.
        </Text>
      </Box>
    </Box>
  );
};
