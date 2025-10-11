/**
 * Message component for rendering chat messages
 */

import type { FC } from 'react';
import { Box, Text } from 'ink';
import type { Message as MessageType } from './types.js';

import { APP_NAME } from '../package.js';

interface MessageProps {
  message: MessageType;
}

export const Message: FC<MessageProps> = ({ message }) => {
  const isUser = message.role === 'user';

  return (
    <Box flexDirection="column" marginY={1}>
      <Box>
        <Text bold color={isUser ? 'cyan' : 'green'}>
          {isUser ? 'You' : APP_NAME}:
        </Text>
      </Box>
      <Box marginLeft={2} flexDirection="column">
        <Text>{message.content}</Text>
        {message.streaming && (
          <Text color="gray" dimColor>
            ...
          </Text>
        )}
      </Box>
    </Box>
  );
};
