/**
 * Status bar showing tokens, cost, model, context, and notifications
 *
 * Enhanced to support notifications and status messages from AppStateManager.
 * Based on claude-code-architecture.md section 9 (Notification Priority Queue).
 */

import { FC, useEffect, useState } from 'react';
import { Box, Text } from 'ink';
import type { Notification, NotificationState } from '../services/state/AppStateManager.js';

interface StatusBarProps {
  tokens: number;
  cost: number;
  model: string;
  contextFiles?: number;
  status: 'idle' | 'loading' | 'error';
  notifications?: NotificationState;
  statusLineText?: string;
}

export const StatusBar: FC<StatusBarProps> = ({
  tokens,
  cost,
  model,
  contextFiles = 0,
  status,
  notifications,
  statusLineText,
}) => {
  const [currentNotification, setCurrentNotification] = useState<Notification | null>(null);

  // Handle notification lifecycle
  useEffect(() => {
    if (!notifications?.current) {
      setCurrentNotification(null);
      return;
    }

    const notification = notifications.current;
    setCurrentNotification(notification);

    // Auto-dismiss after timeout (default 8 seconds)
    const timeoutMs = notification.timeoutMs ?? 8000;
    const timer = setTimeout(() => {
      setCurrentNotification(null);
    }, timeoutMs);

    return () => clearTimeout(timer);
  }, [notifications?.current]);

  // Get notification color based on priority
  const getNotificationColor = (priority: string): string => {
    switch (priority) {
      case 'immediate':
        return 'red';
      case 'high':
        return 'yellow';
      case 'medium':
        return 'blue';
      case 'low':
        return 'gray';
      default:
        return 'white';
    }
  };

  const statusIndicator = status === 'idle' ? '●' : status === 'loading' ? '◐' : '✗';
  const statusColor = status === 'error' ? 'red' : status === 'loading' ? 'yellow' : 'green';

  return (
    <Box flexDirection="column">
      {/* Notification bar (if present) */}
      {currentNotification && (
        <Box
          marginBottom={1}
          paddingX={2}
          borderStyle="round"
          borderColor={getNotificationColor(currentNotification.priority)}
        >
          <Text color={getNotificationColor(currentNotification.priority)} bold>
            {currentNotification.text}
          </Text>
        </Box>
      )}

      {/* Status line text (if present and no notification) */}
      {!currentNotification && statusLineText && (
        <Box marginBottom={1} paddingX={1}>
          <Text dimColor>{statusLineText}</Text>
        </Box>
      )}

      {/* Main status bar */}
      <Box borderStyle="single" borderColor="gray" paddingLeft={1} paddingRight={1}>
        <Box flexDirection="row" justifyContent="space-between" width="100%">
          {/* Left side - Model, tokens, cost */}
          <Box>
            <Text dimColor>Model: </Text>
            <Text color="cyan">{model}</Text>
            <Text dimColor> │ Tokens: </Text>
            <Text color="yellow">{tokens.toLocaleString()}</Text>
            <Text dimColor> │ Cost: $</Text>
            <Text color="green">{cost.toFixed(4)}</Text>
          </Box>

          {/* Right side - Context files, notification queue, and status */}
          <Box>
            {contextFiles > 0 && (
              <>
                <Text dimColor>Files: </Text>
                <Text color="blue">{contextFiles}</Text>
                <Text dimColor> │ </Text>
              </>
            )}
            {notifications && notifications.queue.length > 0 && (
              <>
                <Text dimColor>Queue: </Text>
                <Text color="magenta">{notifications.queue.length}</Text>
                <Text dimColor> │ </Text>
              </>
            )}
            <Text color={statusColor}>{statusIndicator}</Text>
          </Box>
        </Box>
      </Box>
    </Box>
  );
};
