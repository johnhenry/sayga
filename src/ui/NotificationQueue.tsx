/**
 * Notification Queue Component
 * Shows transient notifications for background operations
 */

import { useState, useEffect } from 'react';
import type { FC } from 'react';
import { Box, Text } from 'ink';

export interface Notification {
  id: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  duration?: number; // ms, undefined = permanent
}

interface NotificationQueueProps {
  notifications: Notification[];
  onDismiss?: (id: string) => void;
}

export const NotificationQueue: FC<NotificationQueueProps> = ({ notifications, onDismiss }) => {
  const [displayedNotifications, setDisplayedNotifications] = useState<Notification[]>([]);

  useEffect(() => {
    setDisplayedNotifications(notifications);

    // Auto-dismiss notifications with durations
    const timers: NodeJS.Timeout[] = [];

    for (const notif of notifications) {
      if (notif.duration && onDismiss) {
        const timer = setTimeout(() => {
          onDismiss(notif.id);
        }, notif.duration);

        timers.push(timer);
      }
    }

    return () => {
      timers.forEach((t) => clearTimeout(t));
    };
  }, [notifications, onDismiss]);

  if (displayedNotifications.length === 0) {
    return null;
  }

  // Take up to 3 most recent notifications
  const recent = displayedNotifications.slice(-3);

  return (
    <Box flexDirection="column" marginTop={1} marginBottom={1}>
      {recent.map((notif) => (
        <Box key={notif.id} marginBottom={0}>
          {notif.type === 'info' && (
            <Text color="blue">ℹ️  {notif.message}</Text>
          )}
          {notif.type === 'success' && (
            <Text color="green">✅ {notif.message}</Text>
          )}
          {notif.type === 'warning' && (
            <Text color="yellow">⚠️  {notif.message}</Text>
          )}
          {notif.type === 'error' && (
            <Text color="red">❌ {notif.message}</Text>
          )}
        </Box>
      ))}
    </Box>
  );
};

/**
 * Notification Manager Hook
 */
export class NotificationManager {
  private notifications: Notification[] = [];
  private listeners: Set<(notifications: Notification[]) => void> = new Set();
  private nextId = 0;

  add(message: string, type: Notification['type'] = 'info', duration?: number): string {
    const id = `notif-${this.nextId++}`;
    const notification: Notification = { id, message, type, duration };

    this.notifications.push(notification);
    this.notify();

    // Auto-remove after duration
    if (duration) {
      setTimeout(() => {
        this.dismiss(id);
      }, duration);
    }

    return id;
  }

  dismiss(id: string): void {
    this.notifications = this.notifications.filter((n) => n.id !== id);
    this.notify();
  }

  clear(): void {
    this.notifications = [];
    this.notify();
  }

  subscribe(listener: (notifications: Notification[]) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    this.listeners.forEach((listener) => listener([...this.notifications]));
  }

  // Convenience methods
  info(message: string, duration = 3000): string {
    return this.add(message, 'info', duration);
  }

  success(message: string, duration = 3000): string {
    return this.add(message, 'success', duration);
  }

  warning(message: string, duration = 5000): string {
    return this.add(message, 'warning', duration);
  }

  error(message: string, duration = 0): string {
    return this.add(message, 'error', duration);
  }
}
