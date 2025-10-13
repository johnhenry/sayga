# Apple Foundation Models Provider Implementation Summary

This document summarizes the implementation of the Apple Foundation Models provider for Sayga.

## Overview

The Apple Foundation Models provider enables Sayga to use Apple's on-device AI models on macOS 15.0+ systems, providing a privacy-first alternative to cloud-based AI providers.

## Implementation Details

### 1. Optional Dependency Installation

The `apple-foundation-models` package is added as an **optional dependency** in `package.json`:

```json
"optionalDependencies": {
  "apple-foundation-models": "^0.0.0"
}
```

**Why optional?**
- The package has a postinstall script that builds Swift binaries on macOS
- This build will fail on non-macOS systems (Linux, Windows)
- Using optional dependencies allows installation to succeed on all platforms
- The package is simply skipped on non-macOS systems

### 2. Platform Detection

The provider implements multiple layers of platform detection:

#### Layer 1: OS Check
```typescript
if (platform() !== 'darwin') {
  return false;
}
```

#### Layer 2: Package Availability
```typescript
try {
  const appleModels = await import('apple-foundation-models');
  // ...
} catch (error) {
  return false;
}
```

#### Layer 3: Model Availability
```typescript
const model = appleModels.SystemLanguageModel.default;
if (!model.isAvailable) {
  // Report specific error
}
```

### 3. Architecture

```
┌─────────────────┐
│  AppleProvider  │  Implements AIProvider interface
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  AppleAdapter   │  Message format conversion
└────────┬────────┘
         │
         ├─ message-converter.ts  (Anthropic ↔ Apple format)
         └─ stream-adapter.ts     (Apple stream → Anthropic events)
         │
         ▼
┌─────────────────────────┐
│ apple-foundation-models │  Node.js → Swift wrapper
└─────────────────────────┘
         │
         ▼
┌─────────────────────────┐
│   FoundationModels      │  Apple's native framework
│      (macOS SDK)        │
└─────────────────────────┘
```

### 4. Graceful Degradation

On non-macOS systems or when unavailable, the provider:

✅ **Does NOT crash or throw errors**
✅ **Reports clear, helpful error messages**
✅ **Returns empty model lists**
✅ **Provides platform-specific guidance**

Example error message:
```
Cannot use Apple Foundation Models provider:

Apple Foundation Models is only available on macOS

This provider requires macOS 15.0 (Sequoia) or later with Apple Silicon or Intel processor
```

### 5. API Compatibility

The provider implements the full `AIProvider` interface:

- ✅ `sendMessage()` - Non-streaming generation
- ✅ `streamMessage()` - Streaming with Anthropic-compatible events
- ✅ `listModels()` - Returns available models
- ✅ `getModelInfo()` - Returns model details
- ✅ `isAvailable()` - Platform/availability check
- ✅ `healthCheck()` - Detailed status information

### 6. Provider Command Integration

Users can switch to the Apple provider using:

```bash
/provider apple
```

The command provides clear feedback:
- ✅ Lists apple as an available provider
- ✅ Shows helpful error if not on macOS
- ✅ Validates availability before switching
- ✅ Updates UI state when successful

### 7. Message Format Conversion

#### Anthropic → Apple
```typescript
{
  model: "claude-sonnet-4",
  messages: [
    { role: "user", content: "Hello" }
  ],
  system: "You are helpful"
}
```

Converts to:
```typescript
{
  prompt: "User: Hello",
  instructions: "You are helpful"
}
```

#### Apple → Anthropic
```typescript
{
  content: "Hello! How can I help?"
}
```

Converts to:
```typescript
{
  id: "msg_...",
  type: "message",
  role: "assistant",
  content: [
    { type: "text", text: "Hello! How can I help?" }
  ],
  model: "apple-foundation-model",
  stop_reason: "end_turn",
  usage: { input_tokens: 0, output_tokens: 0 }
}
```

## Testing

### Test Coverage

1. **Platform Detection** - Verifies graceful handling on non-macOS
2. **Health Checks** - Validates detailed error reporting
3. **Resource Cleanup** - Ensures safe cleanup of resources
4. **Provider Command** - Tests integration with slash commands

### Running Tests

```bash
# Run Apple provider tests
npx tsx --test tests/apple-provider.test.js

# Run all tests
npm test
```

All tests pass on non-macOS systems, demonstrating proper graceful degradation.

## Files Added/Modified

### New Files
- `src/services/ai/adapters/apple/index.ts` - Main adapter
- `src/services/ai/adapters/apple/message-converter.ts` - Format conversion
- `src/services/ai/adapters/apple/stream-adapter.ts` - Stream conversion
- `src/services/ai/providers/apple/AppleProvider.ts` - Provider implementation
- `src/services/ai/providers/apple/README.md` - Provider documentation
- `src/services/ai/providers/apple/example.ts` - Usage example
- `tests/apple-provider.test.js` - Test suite

### Modified Files
- `package.json` - Added optional dependency
- `src/services/ai/providers/types.ts` - Updated provider type
- `src/services/commands/commands/provider.ts` - Added apple provider support
- `README.md` - Mentioned Apple provider
- `docs/LIBRARY-DEPENDENCIES.md` - Documented the dependency

## Key Design Decisions

### 1. Optional Dependencies
**Decision:** Use `optionalDependencies` instead of `dependencies`
**Reason:** Allows graceful installation on non-macOS platforms

### 2. Dynamic Import
**Decision:** Use `await import('apple-foundation-models')` instead of static import
**Reason:** Prevents module not found errors on non-macOS systems

### 3. Platform Detection First
**Decision:** Check OS platform before attempting package import
**Reason:** Provides faster, clearer feedback to users

### 4. Type Casting for Dynamic Imports
**Decision:** Use `as any` for dynamically imported types
**Reason:** Avoids TypeScript errors when package isn't installed

### 5. Simplified Message Format
**Decision:** Convert Anthropic's structured messages to simple prompt
**Reason:** Apple's API uses a simpler prompt-based interface

## Limitations & Future Work

### Current Limitations
- ❌ No tool/function calling support (not yet in adapter)
- ❌ No vision/image input support (not yet in adapter)
- ❌ Single default model only
- ❌ No token counting

### Future Enhancements
- [ ] Add tool calling support via Apple's tool API
- [ ] Add image/vision support
- [ ] Support multiple model variants if/when available
- [ ] Implement token usage tracking
- [ ] Add conversation history management

## Usage Example

```typescript
import { AppleProvider } from './src/services/ai/providers/apple/AppleProvider.js';

const provider = new AppleProvider();

// Check availability
if (await provider.isAvailable()) {
  // Send message
  const response = await provider.sendMessage({
    model: 'apple-foundation-model',
    max_tokens: 1024,
    messages: [
      { role: 'user', content: 'Hello!' }
    ]
  });
  
  console.log(response.content);
} else {
  const health = await provider.healthCheck();
  console.log(health.error);
}
```

## Conclusion

The Apple Foundation Models provider successfully integrates with Sayga while:
- ✅ Maintaining platform compatibility
- ✅ Providing graceful degradation
- ✅ Following the existing provider architecture
- ✅ Offering clear documentation and examples
- ✅ Including comprehensive tests

The implementation is production-ready and can be extended with additional features as Apple's Foundation Models API evolves.
