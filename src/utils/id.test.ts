/**
 * Example usage and tests for ID generation utilities
 */

import {
  generateAnthropicId,
  generateToolId,
  generateMessageId,
  isValidAnthropicId,
  generateTimestampId,
} from './id.js';

// Example usage
console.log('=== Anthropic ID Generation Examples ===\n');

// Generate basic Anthropic IDs
console.log('Basic IDs (no prefix):');
console.log('  ', generateAnthropicId());
console.log('  ', generateAnthropicId());
console.log('  ', generateAnthropicId());
console.log();

// Generate tool IDs
console.log('Tool IDs (toolu_ prefix):');
console.log('  ', generateToolId());
console.log('  ', generateToolId());
console.log('  ', generateToolId());
console.log();

// Generate message IDs
console.log('Message IDs (msg_ prefix):');
console.log('  ', generateMessageId());
console.log('  ', generateMessageId());
console.log();

// Custom prefixes
console.log('Custom prefixes:');
console.log('   tool_:', generateAnthropicId('tool_'));
console.log('   user_:', generateAnthropicId('user_'));
console.log('  block_:', generateAnthropicId('block_'));
console.log();

// Custom lengths
console.log('Custom lengths:');
console.log('  Short (10):', generateAnthropicId('id_', 10));
console.log(' Medium (20):', generateAnthropicId('id_', 20));
console.log('   Long (30):', generateAnthropicId('id_', 30));
console.log();

// Timestamp-based IDs (our current approach)
console.log('Timestamp-based IDs:');
console.log('  ', generateTimestampId('tool_'));
console.log('  ', generateTimestampId('tool_'));
console.log('  ', generateTimestampId('msg_'));
console.log();

// Validation
console.log('=== ID Validation ===\n');
const validIds = [
  generateToolId(),
  'toolu_01A2B3C4D5E6F7G8H9',
  'msg_abc123XYZ',
  'tool-with-hyphens',
  'under_scores_ok',
];

const invalidIds = [
  'has.period',
  'has space',
  'has@symbol',
  'has!exclamation',
  '',
];

console.log('Valid IDs:');
validIds.forEach(id => {
  console.log(`  ${isValidAnthropicId(id) ? '✓' : '✗'} ${id}`);
});

console.log('\nInvalid IDs:');
invalidIds.forEach(id => {
  console.log(`  ${isValidAnthropicId(id) ? '✓' : '✗'} "${id}"`);
});
console.log();

// Collision test (optional - uncomment to run)
console.log('=== Collision Test (generating 10,000 IDs) ===');
const ids = new Set<string>();
for (let i = 0; i < 10_000; i++) {
  ids.add(generateToolId());
}
console.log(`Generated: 10,000`);
console.log(`Unique:    ${ids.size}`);
console.log(`Collisions: ${10_000 - ids.size}`);
console.log();
