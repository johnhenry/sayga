# Apple Foundation Models Provider

This provider integrates Apple's on-device Foundation Models with Sayga, enabling privacy-first AI interactions on macOS.

## Requirements

- **macOS**: 15.0 (Sequoia) or later
- **Node.js**: 20.0.0+
- **Architecture**: ARM64 (Apple Silicon) or x64 (Intel)
- **Apple Intelligence**: Must be enabled in System Settings

## Installation

The `apple-foundation-models` package is installed as an optional dependency. On macOS, it will automatically build during installation:

```bash
npm install
```

On non-macOS platforms, the package will be skipped, and the provider will gracefully report unavailability.

## Usage

### Switching to Apple Provider

```bash
/provider apple
```

If Apple Foundation Models is not available, you'll see a helpful error message explaining why (wrong platform, Apple Intelligence not enabled, model not ready, etc.).

### Available Models

The Apple provider currently supports one model:
- `apple-foundation-model` - Apple's default on-device language model

### Example

```typescript
import { AppleProvider } from './src/services/ai/providers/apple/AppleProvider.js';

const provider = new AppleProvider();

// Check availability
const isAvailable = await provider.isAvailable();
console.log('Available:', isAvailable);

// Health check (detailed status)
const health = await provider.healthCheck();
console.log('Health:', health);

// List models
const models = await provider.listModels();
console.log('Models:', models);

// Send message
const response = await provider.sendMessage({
  model: 'apple-foundation-model',
  max_tokens: 1024,
  messages: [
    { role: 'user', content: 'Hello, how are you?' }
  ]
});
console.log('Response:', response);
```

## Features

✅ **Implemented:**
- Non-streaming message generation
- Streaming message generation (via Anthropic-compatible events)
- Platform detection (macOS only)
- Graceful degradation on non-macOS platforms
- Health checks and availability detection
- Unified API compatible with Anthropic and Ollama providers

❌ **Not Yet Supported:**
- Tool/function calling
- Vision/image inputs
- Multiple model variants

## Architecture

```
┌─────────────────┐
│  AppleProvider  │  Implements AIProvider interface
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  AppleAdapter   │  Converts Anthropic format ↔ Apple format
└────────┬────────┘
         │
         ▼
┌─────────────────────────┐
│ apple-foundation-models │  Node.js wrapper for Apple's Swift framework
└─────────────────────────┘
         │
         ▼
┌─────────────────────────┐
│   FoundationModels      │  Apple's native on-device AI framework
│      (macOS SDK)        │
└─────────────────────────┘
```

## Platform Detection

The provider uses multiple layers of platform detection:

1. **OS Check**: Verifies the platform is macOS (`darwin`)
2. **Package Check**: Attempts to import `apple-foundation-models`
3. **Availability Check**: Queries Apple's model availability status

On non-macOS platforms or when Apple Intelligence is not available, the provider will:
- Report `isAvailable() === false`
- Return an empty model list
- Provide detailed error messages in health checks

## Limitations

### Platform Limitations
- **macOS Only**: The provider only works on macOS 15.0 (Sequoia) or later
- **Apple Intelligence Required**: User must have Apple Intelligence enabled
- **Model Download**: The model must be downloaded and ready

### API Limitations
- **Simplified Message Format**: Apple's API uses a simpler prompt-based format compared to Anthropic's structured messages
- **No Tool Calling**: Apple Foundation Models doesn't support tool/function calling yet (in the adapter)
- **No Vision**: Image inputs are not yet supported (in the adapter)
- **Single Model**: Only one default model is currently available

## Error Handling

The provider provides clear error messages for common issues:

```typescript
{
  healthy: false,
  error: "Apple Foundation Models is only available on macOS",
  details: {
    platform: "linux",
    hint: "This provider requires macOS 15.0 (Sequoia) or later with Apple Silicon or Intel processor"
  }
}
```

## Privacy

All processing happens on-device using Apple's Foundation Models framework. No data is sent to external servers when using this provider.

## Related Documentation

- [Apple Foundation Models Package](https://www.npmjs.com/package/apple-foundation-models)
- [Apple FoundationModels Framework](https://developer.apple.com/documentation/FoundationModels)
- [Multi-Provider Implementation Plan](../../MULTI_PROVIDER_IMPLEMENTATION_PLAN.md)
