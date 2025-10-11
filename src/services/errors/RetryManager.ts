/**
 * Retry Manager with exponential backoff
 * Handles transient errors, rate limiting, and API failures
 */

import { retryProgressTracker, type RetryProgress } from './RetryProgressTracker.js';

export interface RetryOptions {
  maxAttempts?: number;
  initialDelayMs?: number;
  maxDelayMs?: number;
  backoffMultiplier?: number;
  jitterMs?: number;
  retryableErrors?: string[];
  onRetry?: (attempt: number, error: Error, delayMs: number) => void;
  operationName?: string;
}

export interface RetryResult<T> {
  success: boolean;
  data?: T;
  error?: Error;
  attempts: number;
  totalDelayMs: number;
}

/**
 * Default retryable error patterns
 */
const DEFAULT_RETRYABLE_ERRORS = [
  'ECONNRESET',
  'ETIMEDOUT',
  'ENOTFOUND',
  'ENETUNREACH',
  'EAI_AGAIN',
  'rate_limit',
  'overloaded',
  'timeout',
  '429',
  '500',
  '502',
  '503',
  '504',
];

export class RetryManager {
  private defaultOptions: Required<RetryOptions>;

  constructor(options: RetryOptions = {}) {
    this.defaultOptions = {
      maxAttempts: options.maxAttempts ?? 3,
      initialDelayMs: options.initialDelayMs ?? 1000,
      maxDelayMs: options.maxDelayMs ?? 60000,
      backoffMultiplier: options.backoffMultiplier ?? 2,
      jitterMs: options.jitterMs ?? 1000,
      retryableErrors: options.retryableErrors ?? DEFAULT_RETRYABLE_ERRORS,
      onRetry: options.onRetry ?? (() => {}),
      operationName: options.operationName ?? 'operation',
    };
  }

  /**
   * Check if an error is retryable
   */
  isRetryableError(error: Error, retryableErrors: string[]): boolean {
    const errorString = error.toString().toLowerCase();
    const errorMessage = error.message.toLowerCase();

    for (const pattern of retryableErrors) {
      const lowerPattern = pattern.toLowerCase();
      if (errorString.includes(lowerPattern) || errorMessage.includes(lowerPattern)) {
        return true;
      }
    }

    // Check for specific API errors
    const apiError = error as any;
    if (apiError.status) {
      const status = apiError.status.toString();
      if (retryableErrors.includes(status)) {
        return true;
      }
    }

    return false;
  }

  /**
   * Calculate exponential backoff delay with jitter
   */
  calculateDelay(
    attempt: number,
    initialDelayMs: number,
    maxDelayMs: number,
    backoffMultiplier: number,
    jitterMs: number
  ): number {
    // Exponential backoff: initialDelay * (multiplier ^ (attempt - 1))
    const exponentialDelay = initialDelayMs * Math.pow(backoffMultiplier, attempt - 1);

    // Add random jitter to prevent thundering herd
    const jitter = Math.random() * jitterMs;

    // Cap at max delay
    const totalDelay = Math.min(exponentialDelay + jitter, maxDelayMs);

    return Math.round(totalDelay);
  }

  /**
   * Sleep for specified milliseconds
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Execute operation with retry logic
   */
  async execute<T>(
    operation: () => Promise<T>,
    options: RetryOptions = {}
  ): Promise<RetryResult<T>> {
    const opts = { ...this.defaultOptions, ...options };
    const operationName = opts.operationName;

    let lastError: Error | undefined;
    let totalDelayMs = 0;

    // Track retry operation
    retryProgressTracker.startRetry(operationName, opts.maxAttempts);

    for (let attempt = 1; attempt <= opts.maxAttempts; attempt++) {
      try {
        // Update progress
        retryProgressTracker.updateAttempt(operationName, attempt, 0);

        // Execute operation
        const result = await operation();

        // Success!
        retryProgressTracker.completeRetry(operationName);

        return {
          success: true,
          data: result,
          attempts: attempt,
          totalDelayMs,
        };
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));

        // Check if this is the last attempt
        if (attempt === opts.maxAttempts) {
          break;
        }

        // Check if error is retryable
        if (!this.isRetryableError(lastError, opts.retryableErrors)) {
          // Non-retryable error - fail immediately
          retryProgressTracker.completeRetry(operationName);

          return {
            success: false,
            error: lastError,
            attempts: attempt,
            totalDelayMs,
          };
        }

        // Calculate delay for next attempt
        const delayMs = this.calculateDelay(
          attempt,
          opts.initialDelayMs,
          opts.maxDelayMs,
          opts.backoffMultiplier,
          opts.jitterMs
        );

        // Update progress with retry info
        retryProgressTracker.updateAttempt(
          operationName,
          attempt,
          delayMs,
          lastError.message
        );

        // Call retry callback
        opts.onRetry(attempt, lastError, delayMs);

        // Wait before retrying
        await this.sleep(delayMs);
        totalDelayMs += delayMs;
      }
    }

    // All attempts failed
    retryProgressTracker.completeRetry(operationName);

    return {
      success: false,
      error: lastError,
      attempts: opts.maxAttempts,
      totalDelayMs,
    };
  }

  /**
   * Execute operation with rate limit handling
   * Specifically handles 429 (rate limit) errors with appropriate delays
   */
  async executeWithRateLimit<T>(
    operation: () => Promise<T>,
    options: RetryOptions = {}
  ): Promise<RetryResult<T>> {
    return this.execute(operation, {
      ...options,
      maxAttempts: options.maxAttempts ?? 5,
      initialDelayMs: options.initialDelayMs ?? 2000,
      maxDelayMs: options.maxDelayMs ?? 120000, // 2 minutes max
      retryableErrors: [
        ...(options.retryableErrors ?? []),
        '429',
        'rate_limit',
        'overloaded_error',
      ],
      onRetry: (attempt, error, delayMs) => {
        console.error(
          `[RetryManager] Rate limit hit, waiting ${Math.round(delayMs / 1000)}s before retry ${attempt}:`,
          error.message
        );
        options.onRetry?.(attempt, error, delayMs);
      },
    });
  }

  /**
   * Execute operation with timeout
   */
  async executeWithTimeout<T>(
    operation: () => Promise<T>,
    timeoutMs: number,
    options: RetryOptions = {}
  ): Promise<RetryResult<T>> {
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error(`Operation timed out after ${timeoutMs}ms`)), timeoutMs);
    });

    return this.execute(
      () => Promise.race([operation(), timeoutPromise]),
      options
    );
  }

  /**
   * Batch execute operations with retry
   * Executes operations in sequence with retry logic
   */
  async executeBatch<T>(
    operations: Array<() => Promise<T>>,
    options: RetryOptions = {}
  ): Promise<Array<RetryResult<T>>> {
    const results: Array<RetryResult<T>> = [];

    for (const operation of operations) {
      const result = await this.execute(operation, options);
      results.push(result);

      // Stop batch if a non-retryable error occurs
      if (!result.success && result.error && !this.isRetryableError(result.error, options.retryableErrors ?? DEFAULT_RETRYABLE_ERRORS)) {
        break;
      }
    }

    return results;
  }

  /**
   * Create a retry-wrapped function
   * Returns a function that automatically retries on failure
   */
  wrap<T extends (...args: any[]) => Promise<any>>(
    fn: T,
    options: RetryOptions = {}
  ): (...args: Parameters<T>) => Promise<RetryResult<Awaited<ReturnType<T>>>> {
    return async (...args: Parameters<T>) => {
      return this.execute(() => fn(...args), options);
    };
  }
}

/**
 * Create a default retry manager instance
 */
export const defaultRetryManager = new RetryManager();

/**
 * Convenience function for quick retry execution
 */
export async function withRetry<T>(
  operation: () => Promise<T>,
  options?: RetryOptions
): Promise<RetryResult<T>> {
  return defaultRetryManager.execute(operation, options);
}

/**
 * Convenience function for rate limit handling
 */
export async function withRateLimit<T>(
  operation: () => Promise<T>,
  options?: RetryOptions
): Promise<RetryResult<T>> {
  return defaultRetryManager.executeWithRateLimit(operation, options);
}
