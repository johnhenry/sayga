# Apple Provider Quick Reference

## Installation

The Apple Foundation Models provider is automatically installed as an optional dependency. No special installation steps are required.

## Platform Requirements

- **Operating System**: macOS 15.0 (Sequoia) or later
- **Architecture**: Apple Silicon (ARM64) or Intel (x64)
- **Apple Intelligence**: Must be enabled in System Settings
- **Model**: Must be downloaded and ready

## Usage

### Switch to Apple Provider

```bash
sayga
/provider apple
```

### Expected Responses

#### On macOS 15.0+ with Apple Intelligence:
```
✓ Switched to Apple Foundation Models provider

Available models:
  • apple-foundation-model

Use /model <name> to select a model.
```

#### On non-macOS systems:
```
✗ Cannot use Apple Foundation Models provider:

Apple Foundation Models is only available on macOS

This provider requires macOS 15.0 (Sequoia) or later with Apple Silicon or Intel processor
```

## Available Commands

| Command | Description |
|---------|-------------|
| `/provider` | Show current provider and available options |
| `/provider apple` | Switch to Apple Foundation Models |
| `/provider anthropic` | Switch back to Anthropic |
| `/provider ollama` | Switch to Ollama |

## Features

✅ **Available:**
- Text generation (non-streaming)
- Text generation (streaming)
- Conversation context
- System instructions
- On-device processing (privacy-first)

❌ **Not Yet Available:**
- Tool/function calling
- Image/vision inputs
- Token usage tracking
- Multiple model variants

## Troubleshooting

### "Apple Foundation Models is only available on macOS"
**Cause**: You're not running on macOS
**Solution**: This is expected. The provider gracefully reports unavailability on other platforms.

### "Apple Foundation Models not available: ModelNotReady"
**Cause**: The Apple Intelligence model hasn't finished downloading
**Solution**: 
1. Open System Settings
2. Go to Apple Intelligence & Siri
3. Wait for the model to finish downloading

### "Apple Foundation Models not available: AppleIntelligenceNotEnabled"
**Cause**: Apple Intelligence is disabled
**Solution**:
1. Open System Settings
2. Go to Apple Intelligence & Siri
3. Enable Apple Intelligence

### "Apple Foundation Models not available: DeviceNotEligible"
**Cause**: Your Mac doesn't support Apple Intelligence
**Solution**: Upgrade to a compatible Mac or use the Anthropic/Ollama providers

## Architecture

```
Sayga CLI
    │
    ├─ /provider apple
    │
    ▼
AppleProvider (AIProvider interface)
    │
    ├─ isAvailable() → Platform check
    ├─ healthCheck() → Detailed status
    ├─ sendMessage() → Generate response
    └─ streamMessage() → Stream response
    │
    ▼
AppleAdapter
    │
    ├─ Convert Anthropic format → Apple format
    ├─ Convert Apple response → Anthropic format
    └─ Convert Apple stream → Anthropic events
    │
    ▼
apple-foundation-models package
    │
    └─ Node.js → Swift wrapper
    │
    ▼
FoundationModels (macOS SDK)
    │
    └─ On-device AI processing
```

## Example Code

```typescript
import { AppleProvider } from './src/services/ai/providers/apple/AppleProvider.js';

// Create provider
const provider = new AppleProvider();

// Check availability
if (!(await provider.isAvailable())) {
  const health = await provider.healthCheck();
  console.log(health.error);
  process.exit(1);
}

// Send message
const response = await provider.sendMessage({
  model: 'apple-foundation-model',
  max_tokens: 1024,
  messages: [
    { role: 'user', content: 'Write a haiku about privacy' }
  ]
});

console.log(response.content);

// Stream message
for await (const event of provider.streamMessage({
  model: 'apple-foundation-model',
  max_tokens: 1024,
  messages: [
    { role: 'user', content: 'Tell me a story' }
  ],
  stream: true
})) {
  if (event.type === 'content_block_delta') {
    process.stdout.write(event.delta.text);
  }
}

// Cleanup
await provider.cleanup();
```

## Privacy Benefits

When using the Apple Foundation Models provider:

- ✅ All processing happens on your device
- ✅ No data is sent to external servers
- ✅ No internet connection required (after model download)
- ✅ No API keys needed
- ✅ Compliant with privacy regulations (GDPR, etc.)

## Performance

- **Cold Start**: ~1-2 seconds (first request)
- **Warm Requests**: ~100-500ms typical
- **Streaming**: Real-time token generation
- **Resource Usage**: Minimal (on-device Neural Engine)

## Comparison with Other Providers

| Feature | Anthropic | Ollama | Apple |
|---------|-----------|--------|-------|
| Platform | All | All | macOS only |
| Privacy | Cloud | Local | On-device |
| Internet | Required | Not required | Not required |
| Cost | Pay per token | Free | Free |
| Models | Claude 3-4 | Many | One default |
| Setup | API key | Install Ollama | Enable Apple Intelligence |

## Support

For issues specific to the Apple provider:
1. Check the [README](./src/services/ai/providers/apple/README.md)
2. Run health check: `/provider apple` in Sayga
3. Check Apple's system requirements
4. Report issues on GitHub

For issues with Apple Foundation Models itself:
- [Apple Foundation Models Package](https://www.npmjs.com/package/apple-foundation-models)
- [Apple Developer Documentation](https://developer.apple.com/documentation/FoundationModels)
