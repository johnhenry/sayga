/**
 * Retry Progress Tracker
 * Tracks retry attempts and provides progress updates
 */

export interface RetryProgress {
  attempt: number;
  maxAttempts: number;
  operation: string;
  delayMs: number;
  error?: string;
}

export type RetryProgressCallback = (progress: RetryProgress) => void;

export class RetryProgressTracker {
  private callbacks: Set<RetryProgressCallback> = new Set();
  private currentRetries: Map<string, RetryProgress> = new Map();

  /**
   * Subscribe to retry progress updates
   */
  subscribe(callback: RetryProgressCallback): () => void {
    this.callbacks.add(callback);

    // Return unsubscribe function
    return () => {
      this.callbacks.delete(callback);
    };
  }

  /**
   * Start tracking a retry operation
   */
  startRetry(operation: string, maxAttempts: number): void {
    const progress: RetryProgress = {
      attempt: 0,
      maxAttempts,
      operation,
      delayMs: 0,
    };

    this.currentRetries.set(operation, progress);
  }

  /**
   * Update retry attempt
   */
  updateAttempt(operation: string, attempt: number, delayMs: number, error?: string): void {
    const progress = this.currentRetries.get(operation);
    if (!progress) {
      return;
    }

    progress.attempt = attempt;
    progress.delayMs = delayMs;
    progress.error = error;

    this.currentRetries.set(operation, progress);

    // Notify subscribers
    this.notifySubscribers(progress);
  }

  /**
   * Complete retry operation (success or failure)
   */
  completeRetry(operation: string): void {
    this.currentRetries.delete(operation);
  }

  /**
   * Get current retry progress for an operation
   */
  getProgress(operation: string): RetryProgress | null {
    return this.currentRetries.get(operation) || null;
  }

  /**
   * Get all active retries
   */
  getAllProgress(): RetryProgress[] {
    return Array.from(this.currentRetries.values());
  }

  /**
   * Notify all subscribers of progress update
   */
  private notifySubscribers(progress: RetryProgress): void {
    for (const callback of this.callbacks) {
      try {
        callback(progress);
      } catch (error) {
        console.error('Retry progress callback error:', error);
      }
    }
  }

  /**
   * Format progress message for display
   */
  formatProgress(progress: RetryProgress): string {
    const { attempt, maxAttempts, operation, delayMs } = progress;

    if (attempt === 0) {
      return `Starting ${operation}...`;
    }

    const delaySeconds = Math.round(delayMs / 1000);

    return `Retrying ${operation}... (attempt ${attempt}/${maxAttempts}, waiting ${delaySeconds}s)`;
  }
}

// Export singleton instance
export const retryProgressTracker = new RetryProgressTracker();
