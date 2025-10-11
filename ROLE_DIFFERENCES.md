# Role Differences: Anthropic vs Ollama

## Summary

**YES, they differ significantly in allowed roles and system prompt handling.**

---

## Anthropic API Roles

### Allowed Roles
- ✅ `user` - User messages
- ✅ `assistant` - AI responses

### System Prompts
- ❌ **NO** `system` role in messages array
- ✅ System prompts use separate `system` parameter at top level

### Message Structure
```typescript
{
  model: "claude-sonnet-4-5-20250929",
  system: "You are a helpful assistant",  // ← System prompt separate
  messages: [
    { role: "user", content: "Hello" },
    { role: "assistant", content: "Hi there!" },
    { role: "user", content: "How are you?" }
  ]
}
```

### Role Constraints
- Messages **must alternate** between `user` and `assistant`
- Consecutive messages with same role are automatically merged
- Cannot have `system` role in messages array
- Training expects alternating turns

---

## Ollama API Roles

### Allowed Roles
- ✅ `system` - System instructions
- ✅ `user` - User messages
- ✅ `assistant` - AI responses
- ✅ `tool` - Tool results (for function calling)

### System Prompts
- ✅ `system` role **IS** used in messages array
- ✅ Typically first message in array
- ✅ Can have multiple system messages

### Message Structure
```typescript
{
  model: "llama3.2",
  messages: [
    { role: "system", content: "You are a helpful assistant" },  // ← System in messages
    { role: "user", content: "Hello" },
    { role: "assistant", content: "Hi there!" },
    { role: "user", content: "How are you?" }
  ]
}
```

### Role Constraints
- More flexible role ordering
- Supports `system` messages anywhere (conventionally first)
- Supports `tool` role for function calling results
- No strict alternation requirement

---

## Key Differences Table

| Feature | Anthropic | Ollama |
|---------|-----------|--------|
| **System Role** | ❌ Separate parameter | ✅ In messages array |
| **User Role** | ✅ Required | ✅ Required |
| **Assistant Role** | ✅ Required | ✅ Required |
| **Tool Role** | ❌ No (uses content blocks) | ✅ Yes |
| **Role Alternation** | ✅ Required (user ↔ assistant) | ❌ Optional |
| **Multiple System** | ❌ One system parameter | ✅ Multiple system messages |
| **System Position** | N/A (separate param) | Conventionally first |

---

## Conversion Challenges

### Challenge 1: System Prompt Location

**Anthropic → Ollama:**
```typescript
// INPUT (Anthropic format)
{
  system: "You are a helpful assistant",
  messages: [
    { role: "user", content: "Hello" }
  ]
}

// OUTPUT (Ollama format)
{
  messages: [
    { role: "system", content: "You are a helpful assistant" },  // ← Moved
    { role: "user", content: "Hello" }
  ]
}
```

**Solution:** Prepend system prompt as first message with `role: "system"`

### Challenge 2: Tool Results

**Anthropic uses content blocks:**
```typescript
{
  role: "user",
  content: [
    {
      type: "tool_result",
      tool_use_id: "toolu_123",
      content: "File contents here"
    }
  ]
}
```

**Ollama uses tool role:**
```typescript
{
  role: "tool",
  content: "File contents here"
}
```

**Solution:** Convert `tool_result` content blocks to separate messages with `role: "tool"`

### Challenge 3: Role Alternation

**Anthropic enforces alternation:**
```typescript
// This is INVALID in Anthropic:
[
  { role: "user", content: "Message 1" },
  { role: "user", content: "Message 2" },  // ← Consecutive user messages
  { role: "assistant", content: "Response" }
]

// Anthropic auto-merges to:
[
  { role: "user", content: "Message 1\nMessage 2" },
  { role: "assistant", content: "Response" }
]
```

**Ollama allows it:**
```typescript
// This is VALID in Ollama:
[
  { role: "system", content: "System prompt" },
  { role: "user", content: "Message 1" },
  { role: "user", content: "Message 2" },  // ← Consecutive is OK
  { role: "assistant", content: "Response" }
]
```

**Solution:** When converting Ollama → Anthropic, merge consecutive messages of same role

---

## Implementation Impact

### Updated Converter Logic

```typescript
// src/services/ai/adapters/ollama/message-converter.ts

export function convertToOllamaRequest(params: MessageCreateParams): ChatRequest {
  const messages: OllamaMessage[] = [];

  // 1. Handle system prompt - MOVE to messages array
  if (params.system) {
    messages.push({
      role: 'system',        // ← System role (Ollama only)
      content: params.system,
    });
  }

  // 2. Convert messages
  for (const msg of params.messages) {
    // Handle tool_result blocks → tool role
    if (Array.isArray(msg.content)) {
      const toolResults = msg.content.filter(b => b.type === 'tool_result');

      if (toolResults.length > 0) {
        // Convert to tool role messages
        for (const result of toolResults) {
          messages.push({
            role: 'tool',      // ← Tool role (Ollama only)
            content: typeof result.content === 'string'
              ? result.content
              : JSON.stringify(result.content)
          });
        }
        continue;
      }
    }

    // Standard message conversion
    messages.push({
      role: msg.role,        // user or assistant
      content: /* extract text */,
      tool_calls: /* extract tool uses */
    });
  }

  return { model: params.model, messages, /* ... */ };
}

export function convertToAnthropicMessage(
  response: ChatResponse,
  model: string
): Message {
  // Ollama response → Anthropic message
  // No system extraction needed (Anthropic expects it separate)
  // No tool role conversion (Anthropic uses content blocks)

  return {
    id: generateId(),
    type: 'message',
    role: 'assistant',     // ← Always assistant (Anthropic constraint)
    content: [
      { type: 'text', text: response.message.content },
      // ... tool_use blocks
    ],
    model,
    stop_reason: /* map */,
    usage: /* map */
  };
}
```

### Role Validation

```typescript
// Anthropic provider should validate roles
export class AnthropicProvider {
  private validateMessages(messages: MessageParam[]): void {
    for (let i = 0; i < messages.length; i++) {
      const msg = messages[i];

      // Only user and assistant allowed
      if (msg.role !== 'user' && msg.role !== 'assistant') {
        throw new Error(
          `Invalid role '${msg.role}' for Anthropic. Only 'user' and 'assistant' are allowed.`
        );
      }

      // Check alternation (consecutive same roles are merged by API but warn user)
      if (i > 0 && messages[i-1].role === msg.role) {
        console.warn(
          `Consecutive '${msg.role}' messages will be merged by Anthropic API`
        );
      }
    }
  }
}

// Ollama provider is more permissive
export class OllamaProvider {
  private validateMessages(messages: MessageParam[]): void {
    // Ollama accepts: system, user, assistant, tool
    // No strict alternation required
    // Just ensure at least one message
    if (messages.length === 0) {
      throw new Error('At least one message required');
    }
  }
}
```

---

## Testing Implications

### Test Cases for Role Conversion

**Test 1: System Prompt Conversion**
```typescript
describe('System Prompt Conversion', () => {
  it('should move Anthropic system param to Ollama system message', () => {
    const anthropicParams = {
      system: "You are helpful",
      messages: [{ role: 'user', content: 'Hello' }]
    };

    const ollamaRequest = convertToOllamaRequest(anthropicParams);

    expect(ollamaRequest.messages[0]).toEqual({
      role: 'system',
      content: 'You are helpful'
    });
    expect(ollamaRequest.messages[1]).toEqual({
      role: 'user',
      content: 'Hello'
    });
  });
});
```

**Test 2: Tool Result Conversion**
```typescript
describe('Tool Result Conversion', () => {
  it('should convert tool_result blocks to tool role', () => {
    const anthropicParams = {
      messages: [{
        role: 'user',
        content: [{
          type: 'tool_result',
          tool_use_id: 'tool_123',
          content: 'File contents'
        }]
      }]
    };

    const ollamaRequest = convertToOllamaRequest(anthropicParams);

    expect(ollamaRequest.messages[0]).toEqual({
      role: 'tool',
      content: 'File contents'
    });
  });
});
```

**Test 3: Consecutive Message Merging**
```typescript
describe('Consecutive Message Handling', () => {
  it('should merge consecutive user messages for Anthropic', () => {
    const ollamaMessages = [
      { role: 'user', content: 'Message 1' },
      { role: 'user', content: 'Message 2' }
    ];

    const anthropicMessages = mergeConsecutiveMessages(ollamaMessages);

    expect(anthropicMessages).toEqual([
      { role: 'user', content: 'Message 1\nMessage 2' }
    ]);
  });
});
```

---

## Updated Implementation Plan Sections

### Section 2.4: System Prompt Handling (REVISED)

**Challenge:** System prompts are handled differently

**Anthropic:**
- Separate `system` parameter at top level
- Not part of messages array
- Single system prompt only

**Ollama:**
- `system` role in messages array
- Usually first message
- Can have multiple system messages

**Solution:**
```typescript
// Anthropic → Ollama
if (params.system) {
  messages.unshift({
    role: 'system',
    content: params.system
  });
}

// Ollama → Anthropic
const systemMessages = messages.filter(m => m.role === 'system');
const nonSystemMessages = messages.filter(m => m.role !== 'system');

return {
  system: systemMessages.map(m => m.content).join('\n\n'),  // Merge all system messages
  messages: convertMessages(nonSystemMessages)
};
```

### NEW Section 2.6: Tool Role Handling

**Challenge:** Tool results use different role mechanisms

**Anthropic:**
- Tool results are `tool_result` content blocks
- Part of user message
- Includes `tool_use_id` reference

**Ollama:**
- Tool results use `tool` role
- Separate message
- No explicit ID linking

**Solution:**
```typescript
// Anthropic → Ollama (tool results)
for (const block of msg.content) {
  if (block.type === 'tool_result') {
    messages.push({
      role: 'tool',
      content: block.content
    });
  }
}

// Ollama → Anthropic (tool results)
// Tool role messages become tool_result blocks
if (msg.role === 'tool') {
  content.push({
    type: 'tool_result',
    tool_use_id: generateToolId(),  // Generate synthetic ID
    content: msg.content
  });
}
```

---

## Recommendations

### 1. **Strict Mode for Anthropic**
Add validation to catch role issues early:
```typescript
const ANTHROPIC_ALLOWED_ROLES = ['user', 'assistant'] as const;
const OLLAMA_ALLOWED_ROLES = ['system', 'user', 'assistant', 'tool'] as const;
```

### 2. **Role Normalization Helper**
Create utility to normalize messages for each provider:
```typescript
function normalizeForAnthropic(messages: Message[]): MessageParam[] {
  // 1. Remove system messages (extract to system param)
  // 2. Convert tool roles to tool_result blocks
  // 3. Merge consecutive same-role messages
  // 4. Ensure alternation
}

function normalizeForOllama(messages: Message[]): OllamaMessage[] {
  // 1. Convert system param to system message
  // 2. Convert tool_result blocks to tool role
  // 3. Preserve message order (no merging needed)
}
```

### 3. **Documentation**
Clearly document role differences in:
- User-facing docs (what to expect)
- Developer docs (how conversion works)
- Error messages (helpful hints)

---

## Conclusion

**Role differences are significant but manageable:**

✅ **System prompts** - Move between parameter and message
✅ **Tool results** - Convert between content blocks and role
✅ **Message merging** - Handle Anthropic's alternation requirement
✅ **Role validation** - Provider-specific checks

The adapter layer handles all conversions transparently, presenting a unified Anthropic-compatible interface regardless of provider.

**Impact on implementation:** Medium complexity addition to message converter, but well-defined and testable.
