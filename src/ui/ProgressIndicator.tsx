/**
 * Progress Indicator Component
 * Shows progress for long-running operations
 */

import { useState, useEffect } from 'react';
import type { FC } from 'react';
import { Box, Text } from 'ink';

export interface ProgressState {
  operation: string;
  current: number;
  total?: number;
  status?: string;
  spinner?: boolean;
}

interface ProgressIndicatorProps {
  progress: ProgressState | null;
}

const SPINNER_FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];

export const ProgressIndicator: FC<ProgressIndicatorProps> = ({ progress }) => {
  const [spinnerFrame, setSpinnerFrame] = useState(0);

  useEffect(() => {
    if (!progress || !progress.spinner) return;

    const interval = setInterval(() => {
      setSpinnerFrame((prev) => (prev + 1) % SPINNER_FRAMES.length);
    }, 80);

    return () => clearInterval(interval);
  }, [progress]);

  if (!progress) return null;

  const spinner = progress.spinner ? SPINNER_FRAMES[spinnerFrame] : '';
  const hasTotal = progress.total !== undefined && progress.total > 0;

  return (
    <Box flexDirection="column" marginTop={1}>
      <Box>
        {spinner && (
          <Text color="cyan" bold>
            {spinner}{' '}
          </Text>
        )}
        <Text>{progress.operation}</Text>
      </Box>

      {hasTotal && (
        <Box marginLeft={2}>
          <Text>
            Progress: {progress.current}/{progress.total} (
            {Math.round((progress.current / progress.total!) * 100)}%)
          </Text>
          <Box marginLeft={2}>
            <Text color="cyan">{renderProgressBar(progress.current, progress.total!, 20)}</Text>
          </Box>
        </Box>
      )}

      {!hasTotal && progress.current > 0 && (
        <Box marginLeft={2}>
          <Text dimColor>Processed: {progress.current} items</Text>
        </Box>
      )}

      {progress.status && (
        <Box marginLeft={2}>
          <Text dimColor>{progress.status}</Text>
        </Box>
      )}
    </Box>
  );
};

/**
 * Render a text-based progress bar
 */
function renderProgressBar(current: number, total: number, width: number): string {
  const percentage = Math.min(1, Math.max(0, current / total));
  const filled = Math.round(percentage * width);
  const empty = width - filled;

  return '█'.repeat(filled) + '░'.repeat(empty);
}

/**
 * Progress Manager for tracking multiple operations
 */
export class ProgressManager {
  private operations: Map<string, ProgressState> = new Map();
  private listeners: Set<(operations: Map<string, ProgressState>) => void> = new Set();

  start(
    id: string,
    operation: string,
    options?: { total?: number; spinner?: boolean; status?: string }
  ): void {
    this.operations.set(id, {
      operation,
      current: 0,
      total: options?.total,
      spinner: options?.spinner ?? true,
      status: options?.status,
    });

    this.notify();
  }

  update(id: string, current: number, status?: string): void {
    const op = this.operations.get(id);
    if (!op) return;

    op.current = current;
    if (status !== undefined) {
      op.status = status;
    }

    this.notify();
  }

  complete(id: string): void {
    this.operations.delete(id);
    this.notify();
  }

  get(id: string): ProgressState | undefined {
    return this.operations.get(id);
  }

  getAll(): ProgressState[] {
    return Array.from(this.operations.values());
  }

  getCurrent(): ProgressState | null {
    // Return most recent operation
    const ops = this.getAll();
    return ops.length > 0 ? ops[ops.length - 1] : null;
  }

  subscribe(listener: (operations: Map<string, ProgressState>) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    this.listeners.forEach((listener) => listener(new Map(this.operations)));
  }
}
