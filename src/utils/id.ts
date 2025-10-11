/**
 * ID generation utilities for Anthropic-compatible IDs
 *
 * Anthropic IDs follow the pattern: ^[a-zA-Z0-9_-]+$
 * Examples:
 * - toolu_01A2B3C4D5E6F7G8H9
 * - msg_01D5E6F7G8H9I0J1K2
 */

/**
 * Characters allowed in Anthropic IDs (base-62 + underscore + hyphen)
 */
const ID_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

/**
 * Generate a random string using allowed ID characters
 * @param length Length of the random string to generate
 * @returns Random string of specified length
 */
function generateRandomString(length: number): string {
  let result = '';
  const charsLength = ID_CHARS.length;

  // Use crypto.randomBytes for better randomness
  const randomBytes = new Uint8Array(length);
  crypto.getRandomValues(randomBytes);

  for (let i = 0; i < length; i++) {
    result += ID_CHARS[randomBytes[i] % charsLength];
  }

  return result;
}

/**
 * Generate an Anthropic-style ID
 *
 * @param prefix Optional prefix (e.g., 'tool_', 'msg_', 'toolu_')
 * @param length Length of the random part (default: 20)
 * @returns Anthropic-compatible ID
 *
 * @example
 * ```ts
 * generateAnthropicId('tool_')  // 'tool_A1b2C3d4E5f6G7h8I9j0'
 * generateAnthropicId()         // 'A1b2C3d4E5f6G7h8I9j0'
 * generateAnthropicId('msg_', 24) // 'msg_A1b2C3d4E5f6G7h8I9j0K1l2'
 * ```
 */
export function generateAnthropicId(prefix: string = '', length: number = 20): string {
  return prefix + generateRandomString(length);
}

/**
 * Generate a tool use ID (Anthropic format)
 * @param length Length of the random part (default: 20)
 * @returns Tool use ID like 'toolu_...'
 */
export function generateToolId(length: number = 20): string {
  return generateAnthropicId('toolu_', length);
}

/**
 * Generate a message ID (Anthropic format)
 * @param length Length of the random part (default: 20)
 * @returns Message ID like 'msg_...'
 */
export function generateMessageId(length: number = 20): string {
  return generateAnthropicId('msg_', length);
}

/**
 * Validate if a string matches Anthropic ID pattern
 * @param id String to validate
 * @returns true if valid Anthropic ID format
 */
export function isValidAnthropicId(id: string): boolean {
  return /^[a-zA-Z0-9_-]+$/.test(id);
}

/**
 * Generate a timestamp-based ID with random suffix
 * Similar to our current implementation but Anthropic-compatible
 *
 * @param prefix Optional prefix
 * @param randomLength Length of random suffix (default: 12)
 * @returns ID with timestamp and random suffix
 *
 * @example
 * ```ts
 * generateTimestampId('tool_')  // 'tool_1736621234567_h8k3l2m9n4p5'
 * ```
 */
export function generateTimestampId(prefix: string = '', randomLength: number = 12): string {
  const timestamp = Date.now().toString();
  const randomSuffix = generateRandomString(randomLength);
  return `${prefix}${timestamp}_${randomSuffix}`;
}
