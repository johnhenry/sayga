/**
 * ErrorHandler - Comprehensive error handling with retry logic and circuit breaker
 */

import type {
  SaygaError,
  ErrorType,
  RetryConfig,
  RetryContext,
  CircuitBreakerConfig,
  CircuitBreakerState,
} from './types.js';
import { DEFAULT_RETRY_CONFIG, CircuitState } from './types.js';
import { retryProgressTracker } from './RetryProgressTracker.js';

export class ErrorHandler {
  private retryConfig: RetryConfig;
  private circuitBreakers: Map<string, CircuitBreakerState> = new Map();
  private circuitBreakerConfig: CircuitBreakerConfig;

  constructor(
    retryConfig: Partial<RetryConfig> = {},
    circuitBreakerConfig: Partial<CircuitBreakerConfig> = {}
  ) {
    this.retryConfig = { ...DEFAULT_RETRY_CONFIG, ...retryConfig };
    this.circuitBreakerConfig = {
      failureThreshold: 5,
      successThreshold: 2,
      timeout: 60000, // 1 minute
      ...circuitBreakerConfig,
    };
  }

  /**
   * Execute operation with retry logic and exponential backoff
   */
  async executeWithRetry<T>(
    operation: () => Promise<T>,
    context: string = 'operation'
  ): Promise<T> {
    const retryContext: RetryContext = {
      attempt: 0,
      maxAttempts: this.retryConfig.maxRetries + 1, // +1 for initial attempt
      delayMs: this.retryConfig.initialDelayMs,
    };

    // Start tracking retry progress
    retryProgressTracker.startRetry(context, retryContext.maxAttempts);

    try {
      // Check circuit breaker
      if (this.isCircuitOpen(context)) {
        const error = this.createError(
          'NETWORK_ERROR' as ErrorType,
          `Circuit breaker is open for ${context}. Too many recent failures.`,
          {}
        );
        retryProgressTracker.completeRetry(context);
        throw error;
      }

      while (retryContext.attempt < retryContext.maxAttempts) {
        try {
          retryContext.attempt++;

          // Report attempt progress
          retryProgressTracker.updateAttempt(
            context,
            retryContext.attempt,
            retryContext.delayMs
          );

          const result = await operation();

          // Success! Reset circuit breaker and complete tracking
          this.recordSuccess(context);
          retryProgressTracker.completeRetry(context);

          return result;
        } catch (error) {
          const saygaError = this.normalizeError(error);
          retryContext.lastError = saygaError;

          // Record failure for circuit breaker
          this.recordFailure(context);

          // Check if we should retry
          const shouldRetry = this.shouldRetry(saygaError, retryContext);

          if (!shouldRetry) {
            retryProgressTracker.completeRetry(context);
            throw saygaError;
          }

          // Wait before retry (exponential backoff)
          if (retryContext.attempt < retryContext.maxAttempts) {
            // Report retry attempt with error
            retryProgressTracker.updateAttempt(
              context,
              retryContext.attempt,
              retryContext.delayMs,
              saygaError.message
            );

            await this.sleep(retryContext.delayMs);

            // Calculate next delay (exponential backoff with jitter)
            const nextDelay = Math.min(
              retryContext.delayMs * this.retryConfig.backoffMultiplier,
              this.retryConfig.maxDelayMs
            );

            // Add jitter (±25%) to prevent thundering herd
            const jitter = nextDelay * 0.25 * (Math.random() - 0.5);
            retryContext.delayMs = Math.max(0, nextDelay + jitter);
          }
        }
      }

      // Max retries exceeded
      retryProgressTracker.completeRetry(context);
      throw retryContext.lastError || this.createError(
        'UNKNOWN_ERROR' as ErrorType,
        'Operation failed after maximum retries',
        { context, maxRetries: this.retryConfig.maxRetries }
      );
    } catch (error) {
      // Ensure we always complete tracking even if something goes wrong
      retryProgressTracker.completeRetry(context);
      throw error;
    }
  }

  /**
   * Normalize any error into SaygaError format
   */
  normalizeError(error: unknown): SaygaError {
    if (this.isSaygaError(error)) {
      return error;
    }

    if (error instanceof Error) {
      const errorType = this.classifyError(error);
      return this.createError(errorType, error.message, { originalError: error });
    }

    return this.createError(
      'UNKNOWN_ERROR' as ErrorType,
      String(error),
      { originalError: error }
    );
  }

  /**
   * Create a SaygaError
   */
  createError(
    type: ErrorType,
    message: string,
    context: Record<string, any> = {}
  ): SaygaError {
    return {
      type,
      message,
      context,
      retryable: this.isRetryableErrorType(type),
      timestamp: new Date(),
    };
  }

  /**
   * Classify an Error into ErrorType
   */
  private classifyError(error: Error): ErrorType {
    const message = error.message.toLowerCase();
    const errorName = error.name.toLowerCase();

    // Rate limiting
    if (
      message.includes('rate limit') ||
      message.includes('429') ||
      message.includes('too many requests')
    ) {
      return 'RATE_LIMIT_ERROR' as ErrorType;
    }

    // Authentication
    if (
      message.includes('unauthorized') ||
      message.includes('401') ||
      message.includes('authentication') ||
      message.includes('invalid api key')
    ) {
      return 'AUTHENTICATION_ERROR' as ErrorType;
    }

    // Network errors
    if (
      message.includes('econnrefused') ||
      message.includes('enotfound') ||
      message.includes('enetunreach') ||
      message.includes('network') ||
      errorName.includes('fetch')
    ) {
      return 'NETWORK_ERROR' as ErrorType;
    }

    // Timeout
    if (
      message.includes('timeout') ||
      message.includes('timed out') ||
      message.includes('etimedout')
    ) {
      return 'TIMEOUT_ERROR' as ErrorType;
    }

    // File errors
    if (message.includes('enoent') || message.includes('no such file')) {
      return 'FILE_NOT_FOUND' as ErrorType;
    }

    if (message.includes('eacces') || message.includes('permission denied')) {
      return 'FILE_ACCESS_ERROR' as ErrorType;
    }

    // API errors
    if (message.includes('api') || message.includes('anthropic')) {
      return 'API_ERROR' as ErrorType;
    }

    return 'UNKNOWN_ERROR' as ErrorType;
  }

  /**
   * Check if error should be retried
   */
  private shouldRetry(error: SaygaError, context: RetryContext): boolean {
    // Don't retry if we've exceeded max attempts
    if (context.attempt >= context.maxAttempts) {
      return false;
    }

    // Check if error type is retryable
    if (!this.retryConfig.retryableErrors.includes(error.type)) {
      return false;
    }

    // Check if error is marked as retryable
    return error.retryable;
  }

  /**
   * Check if error type is retryable
   */
  private isRetryableErrorType(type: ErrorType): boolean {
    return this.retryConfig.retryableErrors.includes(type);
  }

  /**
   * Type guard for SaygaError
   */
  private isSaygaError(error: unknown): error is SaygaError {
    return (
      typeof error === 'object' &&
      error !== null &&
      'type' in error &&
      'message' in error &&
      'retryable' in error
    );
  }

  /**
   * Sleep for specified milliseconds
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Circuit Breaker: Check if circuit is open
   */
  private isCircuitOpen(context: string): boolean {
    const state = this.circuitBreakers.get(context);
    if (!state) {
      return false;
    }

    if (state.state === CircuitState.CLOSED) {
      return false;
    }

    if (state.state === CircuitState.OPEN) {
      // Check if timeout has passed
      if (state.nextAttemptTime && new Date() > state.nextAttemptTime) {
        // Move to half-open state
        state.state = CircuitState.HALF_OPEN;
        state.successes = 0;
        this.circuitBreakers.set(context, state);
        return false;
      }
      return true;
    }

    // HALF_OPEN state allows limited requests
    return false;
  }

  /**
   * Circuit Breaker: Record a failure
   */
  private recordFailure(context: string): void {
    let state = this.circuitBreakers.get(context);
    if (!state) {
      state = {
        state: CircuitState.CLOSED,
        failures: 0,
        successes: 0,
      };
    }

    state.failures++;
    state.lastFailureTime = new Date();
    state.successes = 0; // Reset success counter

    // Check if we should open the circuit
    if (state.failures >= this.circuitBreakerConfig.failureThreshold) {
      state.state = CircuitState.OPEN;
      state.nextAttemptTime = new Date(
        Date.now() + this.circuitBreakerConfig.timeout
      );
    }

    this.circuitBreakers.set(context, state);
  }

  /**
   * Circuit Breaker: Record a success
   */
  private recordSuccess(context: string): void {
    let state = this.circuitBreakers.get(context);
    if (!state) {
      state = {
        state: CircuitState.CLOSED,
        failures: 0,
        successes: 0,
      };
    }

    state.successes++;

    // If in half-open state and enough successes, close the circuit
    if (
      state.state === CircuitState.HALF_OPEN &&
      state.successes >= this.circuitBreakerConfig.successThreshold
    ) {
      state.state = CircuitState.CLOSED;
      state.failures = 0;
      state.successes = 0;
    } else if (state.state === CircuitState.CLOSED) {
      // In closed state, reset failure counter on success
      state.failures = 0;
    }

    this.circuitBreakers.set(context, state);
  }

  /**
   * Get circuit breaker state for monitoring
   */
  getCircuitState(context: string): CircuitBreakerState | null {
    return this.circuitBreakers.get(context) || null;
  }

  /**
   * Manually reset circuit breaker
   */
  resetCircuit(context: string): void {
    this.circuitBreakers.set(context, {
      state: CircuitState.CLOSED,
      failures: 0,
      successes: 0,
    });
  }

  /**
   * Format error for display to user
   */
  formatError(error: SaygaError): string {
    let message = `Error: ${error.message}`;

    if (error.type === ('RATE_LIMIT_ERROR' as ErrorType)) {
      message += '\n\nYou have exceeded the API rate limit. Please wait a moment and try again.';
    } else if (error.type === ('AUTHENTICATION_ERROR' as ErrorType)) {
      message += '\n\nAuthentication failed. Please check your API key with: sayga setup-token';
    } else if (error.type === ('NETWORK_ERROR' as ErrorType)) {
      message += '\n\nNetwork connection failed. Please check your internet connection.';
    }

    return message;
  }
}

// Export singleton instance
export const errorHandler = new ErrorHandler();
