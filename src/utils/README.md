# Utilities

Shared utility functions for Sayga.

## ID Generation (`id.ts`)

Utilities for generating Anthropic-compatible IDs that match the pattern `^[a-zA-Z0-9_-]+$`.

### Functions

#### `generateAnthropicId(prefix?, length?)`

Generate a basic Anthropic-style ID with optional prefix.

```typescript
import { generateAnthropicId } from './utils/id.js';

generateAnthropicId()              // 'A1b2C3d4E5f6G7h8I9j0'
generateAnthropicId('tool_')       // 'tool_A1b2C3d4E5f6G7h8I9j0'
generateAnthropicId('msg_', 24)    // 'msg_A1b2C3d4E5f6G7h8I9j0K1l2'
```

#### `generateToolId(length?)`

Generate a tool use ID with `toolu_` prefix (Anthropic format).

```typescript
import { generateToolId } from './utils/id.js';

generateToolId()    // 'toolu_F93LYETvJN0lfSKANL1u'
```

#### `generateMessageId(length?)`

Generate a message ID with `msg_` prefix (Anthropic format).

```typescript
import { generateMessageId } from './utils/id.js';

generateMessageId()    // 'msg_HtNsRw9NMLtV0bWWTZpB'
```

#### `generateTimestampId(prefix?, randomLength?)`

Generate a timestamp-based ID with random suffix (backwards compatible).

```typescript
import { generateTimestampId } from './utils/id.js';

generateTimestampId('tool_')    // 'tool_1736621234567_h8k3l2m9n4p5'
```

#### `isValidAnthropicId(id)`

Validate if a string matches Anthropic ID pattern.

```typescript
import { isValidAnthropicId } from './utils/id.js';

isValidAnthropicId('toolu_abc123')      // true
isValidAnthropicId('has.period')        // false
isValidAnthropicId('has space')         // false
```

### Why Use These Utilities?

1. **Anthropic API Compliance**: IDs must match `^[a-zA-Z0-9_-]+$` pattern
2. **Collision Resistance**: Uses cryptographically strong randomness
3. **Consistent Format**: Matches Anthropic's ID style
4. **Type Safety**: TypeScript types included

### Common Patterns

```typescript
// Tool use IDs for API calls
const toolId = generateToolId();

// Custom prefixes for internal use
const blockId = generateAnthropicId('block_');
const userId = generateAnthropicId('user_');

// Timestamp-based for debugging/traceability
const traceId = generateTimestampId('trace_');
```

### Testing

Run the test examples:

```bash
npx tsx src/utils/id.test.ts
```

This will generate sample IDs and run collision tests.
